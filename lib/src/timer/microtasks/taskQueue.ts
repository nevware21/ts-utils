/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isStrictUndefined } from "../../helpers/base";
import { throwRangeError } from "../../helpers/throw";
import { ScheduleMicrotaskFn } from "../../helpers/types";
import { LENGTH, UNDEF_VALUE } from "../../internal/constants";
import { _objCreateNull } from "../../internal/own_props";
import { ITimerHandler, _refreshingHandler } from "../handler";
import { _runMicroTask } from "./runMicrotask";
import { _createTimeoutWith, _getTimeoutFn, _noOverrides, _setMicrotaskCallback } from "../timeout";

export const enum _eTaskQueueType {
    microtask = 0,
    nextTick = 1
}

/**
 * @internal
 * The state of a scheduler which flushes the task queues using an implementation (eg. queueMicrotask() or the
 * Promise class), so that only a single flush is pending at a time for each scheduler.
 */
export interface _IQueueRunner<K> {
    /**
     * Requests the flush (the callback) using the implementation
     */
    r: (impl: K, flushFn: () => void) => void;

    /**
     * The implementation used by the pending flush, which identifies that a flush is pending. It is cleared when the
     * flush runs, and when the implementation throws (also when the error of a flush which it ran is then thrown, else
     * the shared timer runs the flush), so the next callback which is added tries the implementation again
     */
    k?: K;

    /**
     * The implementation which the schedule functions (f) use
     */
    i?: K;

    /**
     * The (cached) schedule functions for each queue type, which are only returned while i is the current implementation
     */
    f?: { [key in _eTaskQueueType]?: ScheduleMicrotaskFn };
}

// The queues and their run counts are created together when the first callback is added, they have no prototype so that
// an inherited Object.prototype[0] or [1] isn't used as a queue or its count
let _taskQueues: { [key in _eTaskQueueType]?: (() => void)[] } | undefined;

/**
 * The number of tasks which have been run from each queue while it is being flushed, the entries of the tasks which
 * have run stay in the queue (cleared, so the tasks aren't kept) until the flush completes, so only the remaining
 * (pending) tasks are counted against the maximum, and a flush which was stopped by an error which escaped a task
 * resumes after it
 */
let _runCount: { [key in _eTaskQueueType]?: number };

// Identifies that the queues are being flushed
let _isFlushingQueues: boolean;

// The number of flushes which were stopped by an error which escaped a task, so an error thrown while a flush is
// requested can be identified as the error of a flush which it ran (eg. a microtask's error, which a synchronous
// setTimeout reports by throwing)
let _failedFlushes = 0;

export function _flushQueues(): void {
    // Like native microtasks, which never run inside another task, a flush which is started while the queues are being
    // flushed (eg. by a ts-utils timer callback which a fake clock runs synchronously inside a nextTick or a microtask)
    // is ignored, so the tasks don't run before the running one finishes (or run again), and the outer flush runs the
    // remaining tasks of both queues. The microtask flush still runs the nextTicks between its tasks
    if (_taskQueues && !_isFlushingQueues) {
        _isFlushingQueues = true;
        _failedFlushes++;
        try {
            _taskQueues[_eTaskQueueType.nextTick] && _flushTaskQueue(_eTaskQueueType.nextTick);
            _taskQueues[_eTaskQueueType.microtask] && _flushTaskQueue(_eTaskQueueType.microtask);

            // The flush completed, so it isn't counted
            _failedFlushes--;
        } finally {
            _isFlushingQueues = false;
        }
    }
}

function _flushTaskQueue(queueType: _eTaskQueueType): void {
    let queues = _taskQueues;
    let queue = queues[queueType];

    // A flush which was stopped by an error which escaped a task (its error is reported, so this is when that fails,
    // eg. when setTimeout throws) resumes after that task, so no task runs twice
    let queueIdx = _runCount[queueType] || 0;
    while (queue[LENGTH] > queueIdx) {
        // Counted before the task runs, so a task which it schedules only counts the tasks which are still pending
        _runCount[queueType] = queueIdx + 1;
        let task: any = queue[queueIdx];

        // A task which has run isn't read again (only the pending ones are, see _addToQueue()), so it isn't kept (a long
        // chain of microtasks, each queued by the one before it, would otherwise keep every task until the flush ends)
        queue[queueIdx++] = UNDEF_VALUE;

        // A task which a call of other code runs synchronously (the innermost refresh() of a handler which isn't
        // internal, eg. the scheduleMicrotask() of another callback or a scheduleTimeout(), whose setTimeout runs the
        // queue at once) doesn't throw its error into that call, only its own task (h, see _createCancellableTask())
        // does
        _runMicroTask(task, _refreshingHandler && _refreshingHandler !== task.h);

        // Special case for microtask queue to ensure nextTick queue is flushed between each microtask callback
        if (queueType === _eTaskQueueType.microtask && queues[_eTaskQueueType.nextTick]) {
            _flushTaskQueue(_eTaskQueueType.nextTick);
        }
    }

    queues[queueType] = UNDEF_VALUE;
    _runCount[queueType] = 0;
}


/**
 * @internal
 * Adds the callback to the queue and then calls the addedFn to request a flush, except while the queues are being
 * flushed (as that flush runs it, unless an error which escapes a task stops it, then the next callback which is
 * added requests the flush). An error thrown by the addedFn is ignored, as the callback is queued and the next
 * callback which is added requests the flush again, unless it is the error of a flush which the addedFn ran and which
 * an error stopped, which is the callback's own error (eg. a synchronous setTimeout, which reports it by throwing), as
 * the error of another microtask doesn't stop a flush which runs inside this call (see _flushTaskQueue()), so it isn't
 * thrown. So the error of another callback which the addedFn runs (eg. a due timer's callback, which a setTimeout
 * override runs when the shared timer is started) is also ignored.
 * When the maxQueuedTasks limit is reached the tasks which were cancelled or replaced (see _createCancellableTask())
 * aren't counted, and a RangeError is thrown (before the queue is changed) when it is still full, otherwise they are
 * removed and the callback is added. The addedFn is passed the number of flushes which an error stopped (see
 * _failedFlushes) before it is called, so it can identify the error of a flush which it runs.
 */
export function _addToQueue(queueType: _eTaskQueueType, callback: () => void, maxQueuedTasks: number | undefined, addedFn: (failed: number) => void): void {
    if (!_taskQueues) {
        _taskQueues = _objCreateNull();
        _runCount = _objCreateNull();
    }

    let queue = _taskQueues[queueType] || (_taskQueues[queueType] = []);
    let runCount = _runCount[queueType] || 0;
    let pending = queue[LENGTH] - runCount;

    // The limit is checked with "<", so (as before) a limit which isn't a number (eg. NaN) throws for every callback
    if (!isStrictUndefined(maxQueuedTasks) && maxQueuedTasks !== 0 && !(pending < maxQueuedTasks)) {
        // Only the pending tasks are counted, so the tasks which were cancelled or replaced by a refresh() (a task
        // which is called with _addToQueue returns whether it is, see _createCancellableTask()) are counted out until
        // the callback fits. They are only removed once it fits, as a refresh() which throws restores the task it
        // replaced, which must still be queued (only the pending tasks after the running one are removed, so the index
        // of the running flush is unchanged)
        let idx = queue[LENGTH];
        while (!(pending < maxQueuedTasks)) {
            // Only scheduleNextTick() passes a maxQueuedTasks (scheduleMicrotask() has no limit)
            idx-- > runCount || throwRangeError("scheduleNextTick() queue depth exceeded [" + maxQueuedTasks + "]");
            (queue[idx] as any)(_addToQueue) && pending--;
        }

        for (idx = queue[LENGTH]; idx-- > runCount;) {
            (queue[idx] as any)(_addToQueue) && queue.splice(idx, 1);
        }
    }

    queue.push(callback);

    // A callback which is added while the queues are being flushed is run by that flush (see _flushQueues()), so no
    // other flush is requested. Once the callback is queued, a failure to request the flush (eg. when setTimeout
    // throws) isn't thrown, the callback stays queued and the next callback which is added requests the flush again
    if (!_isFlushingQueues) {
        let failed = _failedFlushes;
        try {
            addedFn(failed);
        } catch (e) {
            // The error of a flush which the addedFn ran and which an error stopped is thrown, which is the error of
            // the callback (it has run, eg. a synchronous setTimeout which reports it by throwing), as the error of
            // another callback which that flush runs doesn't stop it (see _flushTaskQueue())
            if (failed !== _failedFlushes) {
                throw e;
            }
        }
    }
}

/**
 * @internal
 * The shared timer of a setTimeout
 */
interface _ISharedTimer {
    /**
     * The setTimeout which starts the timer
     */
    s: any;

    /**
     * The timer's handler, once it has been started
     */
    h?: ITimerHandler;

    /**
     * Set when the timer's callback runs (it is reset before each start as the current timer) or by
     * _resetSharedTimer(), so a start which ran it at once (or which was reset) is identified
     */
    r?: number;
}

// The queue's first shared timer (as before, its setTimeout is the first one which started a timer which is pending,
// rather than running it at once or throwing), and the shared timer of the current setTimeout (the first one while it
// is the same setTimeout)
let _homeTimer: _ISharedTimer | undefined;
let _sharedTimer: _ISharedTimer | undefined;

/**
 * @internal
 * Ensures that the shared timer, which flushes the queues (with the microtask callback which this sets, see
 * _setMicrotaskCallback()), is pending. It is used by the timer-backed queue, and by a runner whose implementation
 * throws. The timer of the setTimeout which a timer would now use (eg. a fake clock, or a setTimeoutOverrides() set
 * after the last flush) is restarted when its handler isn't enabled (it isn't pending, or its setTimeout returned no
 * id), a new one is only started when the setTimeout changes (or its first start threw), and the queue's first timer
 * is used again once its setTimeout is the current one. While another setTimeout is used the first timer is also
 * restarted (as before, when it was the only one), also when the current setTimeout can't be resolved or started (it
 * throws), and whichever runs first runs the queues, so a timer which never runs (eg. a fake clock which is removed
 * without being ticked, or an override which doesn't call back) doesn't keep them waiting. It isn't restarted when the
 * current setTimeout ran the queues at once, as they were completed or an error stopped them (that error is thrown,
 * unless that setTimeout caught it, and the next callback which is added requests the flush). A first timer which its
 * restart runs at once is kept, as it may be the only timer which runs the queues (eg. while the current setTimeout
 * throws, or is a fake clock which is removed without being ticked). So without such a change there is one timer. A
 * replaced timer which is still pending isn't cancelled (it runs the queues if it runs first). It isn't called while
 * the queues are being flushed (see _addToQueue()), as that flush runs the new queue items.
 * @param failed - The number of flushes which an error stopped (_failedFlushes) before the flush was requested
 */
export function _ensureSharedTimer(failed: number): void {
    // The microtask callback is set first, as resolving the setTimeout can throw (eg. a runtime without a global
    // setTimeout, whose timers pass their own), then a ts-utils timer which runs still runs the queues
    _setMicrotaskCallback(_flushQueues);
    let setFn: any;
    let timer: _ISharedTimer | undefined;
    let handler: ITimerHandler | undefined;

    try {
        setFn = _getTimeoutFn(0);
        timer = (_sharedTimer && _sharedTimer.s === setFn) ? _sharedTimer : _homeTimer;
        if (!timer || timer.s !== setFn) {
            // Has no prototype, so that an inherited h isn't used as its handler and a read only s, h or r doesn't cause
            // an error when it is set
            timer = _objCreateNull();
            timer.s = setFn;
        }
        _sharedTimer = timer;

        // The timer's callback sets r of its record (timer isn't changed once the record is selected)
        handler = timer.h;
        timer.r = 0;
        if (!handler) {
            // A new timer (when its setTimeout throws it is started by the next callback), which is internal, so its
            // starts (inside a task's start) don't change the call which a run inside them is isolated from
            handler = timer.h = _createTimeoutWith(_noOverrides, [() => {
                timer.r = 1;
            }, 0], 1).refresh();
        } else if (!handler.enabled) {
            handler.refresh();
        }

        // The first timer is the first one which is pending once started: its callback (which sets r) didn't run
        // during the start, or its handler is still enabled (a reset made during the start, by a run of the timer which
        // a nested start re-armed, sets r, see _resetSharedTimer()).
        // The handler's enabled alone can't tell, as a pending timer whose setTimeout returns no id (eg. an override
        // which returns nothing, or 0) isn't enabled either, nor can the queues, as a setTimeout which ran it at once
        // may have caught the error which stopped its run (which leaves them unrun)
        _homeTimer || (timer.r && !handler.enabled) || (_homeTimer = timer);
    } finally {
        // The first timer, while another setTimeout is used (not the current one, which its setTimeout may have run at
        // once), unless the current setTimeout ran the queues at once and an error stopped them (that error is thrown,
        // unless that setTimeout caught it, and as that run took the microtask callback the next callback requests the
        // flush), or it completed them (the timer's callback, which sets r, runs after the flush, also when the flush
        // throws). The first timer has a handler, as it is only set once started
        if (failed === _failedFlushes && _homeTimer && _homeTimer !== timer && !(timer && timer.r) && !(handler = _homeTimer.h).enabled) {
            handler.refresh();
        }
    }
}

/**
 * @internal
 * Resets the internal shared timer. This is primarily intended for testing purposes to ensure a clean state between
 * tests. It cancels the first and the current timers which are pending (a timer which is being started isn't, so its
 * start completes, and when it is then pending it is the first timer, unless a start made after the reset, eg. by
 * another callback which that start runs, set one). A replaced timer which is still pending (see _ensureSharedTimer())
 * isn't cancelled, so it still runs the queues if it runs first.
 * @since 0.15.0
 */
export function _resetSharedTimer(): void {
    // A timer which is being started (or restarted) isn't enabled, so it isn't cancelled and its run which the
    // setTimeout makes at once still calls its callback (which sets r); a pending timer is cancelled and marked, as
    // its run may be the one which is running (eg. a microtask of a run which a nested start made at once resets it)
    if (_homeTimer && _homeTimer.h && _homeTimer.h.enabled) {
        _homeTimer.r = 1;
        _homeTimer.h.cancel();
    }

    if (_sharedTimer && _sharedTimer.h && _sharedTimer.h.enabled) {
        _sharedTimer.r = 1;
        _sharedTimer.h.cancel();
    }

    _homeTimer = _sharedTimer = UNDEF_VALUE;
}

/**
 * @internal
 * Creates the state of a scheduler, which has no prototype as assigning one of its properties would otherwise throw when
 * Object.prototype has a read only property with the same name. Each scheduler creates its state when it is first used.
 * @param requestFn - Requests the flush using the implementation
 */
export function _createRunner<K>(requestFn: (impl: K, flushFn: () => void) => void): _IQueueRunner<K> {
    let runner: _IQueueRunner<K> = _objCreateNull();
    runner.r = requestFn;

    return runner;
}

/**
 * @internal
 * Returns the (cached) function which adds the callback to the queue and ensures that a flush is requested using
 * the runner's implementation (or the shared timer when the implementation throws, see _ensureSharedTimer()), the
 * function is cached for each queue type until the implementation changes (eg. the queueMicrotask of a fake clock while
 * the lazy cache is bypassed, and the runtime's one after it).
 */
export function _getRunnerQueueFn<K>(runner: _IQueueRunner<K>, impl: K, queueType: _eTaskQueueType): ScheduleMicrotaskFn {
    if (runner.i !== impl) {
        runner.i = impl;
        runner.f = _objCreateNull();
    }

    let queueFns = runner.f;
    let result = queueFns[queueType];
    if (!result) {
        let addedFn = (failed: number) => {
            // A flush is pending while the runner has the implementation which requested it. If the implementation
            // has changed (e.g. lazy bypass tests), the stale pending state is ignored so a fresh batch can be
            // scheduled with the current implementation.
            if (runner.k !== impl) {
                runner.k = impl;
                try {
                    runner.r(impl, () => {
                        runner.k = UNDEF_VALUE;
                        _flushQueues();
                    });
                } catch (e) {
                    // No flush is pending for the runner (also when the error is thrown, eg. the implementation ran
                    // the queues by another route, which an error stopped), so the next callback which is added tries
                    // the implementation again
                    runner.k = UNDEF_VALUE;

                    // The error of a flush which the implementation ran synchronously and which an error stopped is
                    // thrown (failed is the number of stopped flushes which _addToQueue() passes)
                    if (failed !== _failedFlushes) {
                        throw e;
                    }

                    // Like a native microtask the tasks run after the current code (rather than inside the call which
                    // scheduled them), so when the implementation fails (eg. Promise.resolve() throws) they are
                    // flushed by the shared timer, which (as with the timer-backed queue) also runs them just before
                    // the callback of a ts-utils timer which runs first. As no flush is pending for the runner, the
                    // next callback which is added tries the implementation again (eg. once Promise works again). When
                    // the timer can't be started either (eg. setTimeout also throws, which _addToQueue() doesn't
                    // throw) the tasks stay queued for the queue's first timer when it has another setTimeout (see
                    // _ensureSharedTimer()), else for the next callback which is added (or a ts-utils timer which
                    // runs)
                    _ensureSharedTimer(failed);
                }
            }
        };

        result = queueFns[queueType] = function(callback: () => void, maxQueuedTasks?: number): void {
            _addToQueue(queueType, callback, maxQueuedTasks, addedFn);
        };
    }

    return result;
}

/**
 * @internal
 * Reset helper for tests.
 * @since 0.15.0
 */
export function _clearTaskQueues(): void {
    if (_taskQueues) {
        _taskQueues[_eTaskQueueType.nextTick] = UNDEF_VALUE;
        _taskQueues[_eTaskQueueType.microtask] = UNDEF_VALUE;
        _taskQueues = UNDEF_VALUE;
    }
}