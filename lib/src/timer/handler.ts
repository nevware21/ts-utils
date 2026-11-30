/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { NULL_VALUE } from "../internal/constants";
import { objDefineProp } from "../object/define";

const REF = "ref";
const UNREF = "unref";
const HAS_REF = "hasRef";
const ENABLED = "enabled";

/**
 * A Timer handler which is returned from {@link scheduleTimeout} which contains functions to
 * cancel or restart (refresh) the timeout function.
 *
 * @since 0.4.4
 * @group Timer
 */
export interface ITimerHandler {
    /**
     * Cancels a timeout that was previously scheduled, after calling this function any previously
     * scheduled timer will not execute.
     * @example
     * ```ts
     * let theTimer = scheduleTimeout(...);
     * theTimer.cancel();
     * ```
     */
    cancel(): void;

    /**
     * Reschedules the timer to call its callback at the previously specified duration
     * adjusted to the current time. This is useful for refreshing a timer without allocating
     * a new JavaScript object.
     *
     * Using this on a timer that has already called its callback will reactivate the timer.
     * Calling on a timer that has not yet executed will just reschedule the current timer.
     * @example
     * ```ts
     * let theTimer = scheduleTimeout(...);
     * // The timer will be restarted (if already executed) or rescheduled (if it has not yet executed)
     * theTimer.refresh();
     * ```
     */
    refresh(): ITimerHandler;

    /**
     * When called, requests that the event loop not exit so long when the ITimerHandler is active.
     * Calling timer.ref() multiple times will have no effect. By default, all ITimerHandler objects
     * will create "ref'ed" instances, making it normally unnecessary to call timer.ref() unless
     * timer.unref() had been called previously.
     * @since 0.7.0
     * @returns the ITimerHandler instance
     * @example
     * ```ts
     * let theTimer = createTimeout(...);
     *
     * // Make sure the timer is referenced (the default) so that the runtime (Node) does not terminate
     * // if there is a waiting referenced timer.
     * theTimer.ref();
     * ```
     */
    ref(): this;

    /**
     * When called, the any active ITimerHandler instance will not require the event loop to remain
     * active (Node.js). If there is no other activity keeping the event loop running, the process may
     * exit before the ITimerHandler instance callback is invoked. Calling timer.unref() multiple times
     * will have no effect.
     * @since 0.7.0
     * @returns the ITimerHandler instance
     * @example
     * ```ts
     * let theTimer = createTimeout(...);
     *
     * // Unreference the timer so that the runtime (Node) may terminate if nothing else is running.
     * theTimer.unref();
     * ```
     */
    unref(): this;

    /**
     * If true, any running referenced `ITimerHandler` instance will keep the Node.js event loop active.
     * @since 0.7.0
     * @example
     * ```ts
     * let theTimer = createTimeout(...);
     *
     * // Unreference the timer so that the runtime (Node) may terminate if nothing else is running.
     * theTimer.unref();
     * let hasRef = theTimer.hasRef(); // false
     *
     * theTimer.ref();
     * hasRef = theTimer.hasRef(); // true
     * ```
     */
    hasRef(): boolean;

    /**
     * Gets or Sets a flag indicating if the underlying timer is currently enabled and running.
     * Setting the enabled flag to the same as it's current value has no effect, setting to `true`
     * when already `true` will not {@link ITimerHandler.refresh | refresh}() the timer.
     * And setting to `false` will {@link ITimerHandler.cancel | cancel}() the timer.
     * @since 0.8.1
     * @example
     * ```ts
     * let theTimer = createTimeout(...);
     *
     * // Check if enabled
     * theTimer.enabled; // false
     *
     * // Start the timer
     * theTimer.enabled = true;     // Same as calling refresh()
     * theTimer.enabled; //true
     *
     * // Has no effect as it's already running
     * theTimer.enabled = true;
     *
     * // Will refresh / restart the time
     * theTimer.refresh()
     *
     * let theTimer = scheduleTimeout(...);
     *
     * // Check if enabled
     * theTimer.enabled; // true
     * ```
     */
    enabled: boolean;
}

/**
 * @ignore
 * @internal
 */
export interface _TimerHandler {
    /**
     * The public handler to return to the caller
     */
    h: ITimerHandler,

    /**
     * Called when the timer has fired and won't be rescheduled (a timeout, an idle callback or a scheduleMicrotask /
     * scheduleNextTick task), before its callback is called (so a timer which the callback starts is kept), or with
     * keep when a callback run synchronously while the timer is being started changed the timer (see scheduleInterval),
     * so the refresh() in progress doesn't replace the current timer with the one it is starting
     * @param keep - Keep the current timer, as it was started (eg. by a refresh() from a microtask run before the
     * callback) after the timer which has completed, otherwise there is no pending timer
     */
    dn: (keep?: boolean) => void,

    /**
     * Returns the number of cancel() and refresh() calls (a refresh() is counted once it has started the timer), so the
     * timer's callback can identify that the fallback microtasks which ran before it (or the callback itself, when
     * setInterval runs it synchronously while the interval is being started) cancelled or refreshed the timer, and a
     * scheduleMicrotask / scheduleNextTick task can identify that the queueFn which queued it cancelled the handler
     */
    c: () => number
}

/**
 * @ignore
 * @internal
 * The handler whose refresh() is running, the innermost one (eg. the handler which a scheduleMicrotask() or a
 * scheduleTimeout() call starts, also when a setTimeout override makes that call while it starts another timer),
 * other than an internal handler (the timer of the fallback microtask queues, which a task's start starts), so a
 * fallback microtask which that call runs synchronously (eg. when a setTimeout override runs its callback at once)
 * and which isn't its own callback doesn't throw its error into that call (see _runMicroTask())
 */
export let _refreshingHandler: ITimerHandler | undefined;

/**
 * @ignore
 * @internal
 * Internal function to create and manage an ITimerHandler implementation, the object returned from this function
 * it directly used / returned by the pulic functions used to create timers (idle, interval and timeout). The timer is
 * not started, call refresh() once the handler has been assigned (as a callback which is run synchronously may use the
 * handler)
 * @param refreshFn - The function used to create/start or refresh the timer
 * @param cancelFn - The function used to cancel the timer.
 * @param internal - The handler's refresh() doesn't change the _refreshingHandler (the fallback microtask queues' timer)
 * @returns The new ITimerHandler instance
 */
/*#__NO_SIDE_EFFECTS__*/
export function _createTimerHandler<T>(refreshFn: (timerId: T) => T, cancelFn: (timerId: T) => void, internal?: any): _TimerHandler {
    let ref = true;
    let timerId: T = NULL_VALUE;
    let theTimerHandler: ITimerHandler;

    // Incremented each time the timer's callback runs (dn()), so a refresh whose callback was run synchronously while
    // the timer was being started (eg. by a setTimeout override) doesn't keep the id of that (already run) timer, and
    // keeps the timer of a refresh() (or the cancel()) made by that callback. Only the callback is counted, so a
    // cancel() or refresh() made by another callback (eg. one run by the override while starting this timer) doesn't
    // stop the new timer from being kept
    let changes = 0;

    // The number of cancel() and refresh() calls (see _TimerHandler.c)
    let ops = 0;

    function _unref() {
        ref = false;
        timerId && (timerId as any)[UNREF] && (timerId as any)[UNREF]();
        return theTimerHandler;
    }

    function _cancel() {
        ops++;
        timerId && cancelFn(timerId);
        timerId = NULL_VALUE;
    }

    function _refresh() {
        let change = changes;
        let outer = _refreshingHandler;
        let newTimerId: T;

        // The innermost handler whose refresh() is running, unless this one is internal (see _refreshingHandler)
        _refreshingHandler = internal ? outer : theTimerHandler;
        try {
            newTimerId = refreshFn(timerId);
        } finally {
            _refreshingHandler = outer;
        }

        // Counted once the timer has been started (so not when refreshFn throws, eg. a setTimeout override which
        // throws, which then doesn't change the timer)
        ops++;
        if (change === changes) {
            timerId = newTimerId;
        }

        if (!ref) {
            _unref();
        }

        return theTimerHandler;
    }

    theTimerHandler = {
        cancel: _cancel,
        refresh: _refresh
    } as any;

    theTimerHandler[HAS_REF] = () => {
        if (timerId && (timerId as any)[HAS_REF]) {
            return (timerId as any)[HAS_REF]();
        }

        return ref;
    };

    theTimerHandler[REF] = () => {
        ref = true;
        timerId && (timerId as any)[REF] && (timerId as any)[REF]();
        return theTimerHandler;
    };

    theTimerHandler[UNREF] = _unref;

    theTimerHandler = objDefineProp(theTimerHandler, ENABLED, {
        get: () => !!timerId,
        set: (value: boolean) => {
            !value && timerId && _cancel();
            value && !timerId && _refresh();
        }
    });

    return {
        h: theTimerHandler,
        dn: (keep?: boolean) => {
            !keep && (timerId = NULL_VALUE);
            changes++;
        },
        c: () => ops
    };
}
