/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { ScheduleMicrotaskFn } from "../../helpers/types";
import { ITimerHandler, _TimerHandler, _createTimerHandler } from "../handler";
import { _addToQueue } from "./taskQueue";

/**
 * @internal
 * @since 0.15.0
 */
export function _createCancellableTask(callback: () => void, queueFn: ScheduleMicrotaskFn, maxQueuedTasks?: number): ITimerHandler {
    let handler: _TimerHandler;
    let currentTask = 0;
    let pendingTask = 0;
    let lastTask = 0;

    handler = _createTimerHandler(() => {
        // The task and the pending task to restore when queueing this task throws (a nested start by the queueFn which
        // also throws restores them, so this start's checks see its own task)
        let prevTask = currentTask;
        let prevPending = pendingTask;

        // The handler's count of its cancel() and refresh() calls, so a cancel() made by the queueFn is identified when
        // the handler has no pending task (eg. its callback has run), as it then doesn't call the cancel function
        let ops = handler.c();

        // Each task has its own id (from lastTask, so when queueing throws and the previous task is restored, the id
        // isn't reused by the next task, which would also run the queued one)
        let taskId = pendingTask = currentTask = ++lastTask;
        let queued: any;

        // Set while the queueFn runs, so a task which it runs after it cancelled the handler (see ops) doesn't run
        let queuing = 1;

        // Called with _addToQueue (by the fallback queues, which don't count it when the maxQueuedTasks limit is
        // reached, and remove it once the new task fits) it returns whether this task has been cancelled or replaced
        // (by a refresh()), so it won't run, rather than running it
        let task: any = (isStale?: any) => {
            if (isStale === _addToQueue) {
                return taskId !== currentTask;
            }

            if (taskId === currentTask && !(queuing && ops !== handler.c())) {
                pendingTask = 0;
                handler.dn();
                callback();
            }
        };

        // The handler of the task, so a fallback queue which this start (its refresh()) runs synchronously throws its
        // error (when it can't be reported), but not the error of another callback (see _flushTaskQueue())
        task.h = handler.h;
        try {
            queued = queueFn(task, maxQueuedTasks);
            queuing = 0;
        } catch (e) {
            queuing = 0;

            // A task which can't be queued (the queueFn throws, eg. a custom scheduleFn or a full queue) doesn't
            // replace the pending one (a refresh() of a pending task leaves it to run), unless the queueFn ran it
            // (which clears pendingTask, eg. _addToQueue() then throws its error) or changed the current task (eg. a
            // callback which it ran cancelled or refreshed it). So a task which a custom scheduleFn queues before it
            // throws doesn't run: the pending task runs instead, else the handler isn't enabled (on the first start the
            // caller gets no handler), so its cancel() couldn't stop it
            if (taskId === currentTask && taskId === pendingTask) {
                currentTask = prevTask;
                pendingTask = prevPending;
            }

            throw e;
        }

        // A task which the queueFn rejected (returns false) or which it cancelled (see ops) doesn't run
        if ((queued === false || ops !== handler.c()) && taskId === currentTask) {
            currentTask = 0;
        }

        // Only a task which is still waiting to run is active (it may have been rejected, cancelled by the queueFn or
        // have already run)
        return currentTask && pendingTask;
    }, () => {
        // No task is current, so the cancelled one won't run (ids start from 1). The handler passes its stored task,
        // which is the current one, or the previous one when a refresh() threw after its task was queued (or while
        // the queueFn runs), so whichever task is current is cancelled
        currentTask = 0;
    });

    // Start after handler assignment in case queueFn executes synchronously.
    handler.h.refresh();

    return handler.h;
}
