/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { MicrotaskFn } from "../../helpers/types";
import { scheduleTimeout } from "../timeout";

/**
 * @internal
 * Runs a microtask callback and ensures that any exceptions thrown are re-thrown in a new task to avoid swallowing errors.
 * This is necessary because when using the fallback for microtasks, any exceptions thrown in the callback will be caught
 * and not re-thrown, which can lead to silent failures. By catching exceptions and re-throwing them in a new task
 * (using `scheduleTimeout`), we ensure that errors are properly surfaced even when using the Promise or timeout fallback.
 * When that timeout can't be started (eg. the setTimeout throws, or it runs the timeout at once and throws its error)
 * the callback's error is thrown (rather than the setTimeout's error), which stops the run of the queue, and it is only
 * reported once (a timeout which the setTimeout started before it threw doesn't throw it again). Unless the run is
 * inside a call of other code (isolated, eg. the scheduleMicrotask() of another callback, which a synchronous
 * setTimeout ran it in), as each callback's error is its own: then it isn't thrown and the run continues (a timeout
 * which the setTimeout ran or started still reports it, otherwise the error is lost, an edge case which the usage
 * guide documents).
 * @since 0.15.0
 * @param callback - The callback to execute.
 * @param isolated - The run is inside a call which didn't queue the callback, so the error isn't thrown into it
 */
export function _runMicroTask(callback: MicrotaskFn, isolated?: any): void {
    try {
        if (callback) {
            callback();
        }
    } catch (e) {
        let thrown: any;
        try {
            scheduleTimeout(() => {
                if (!thrown) {
                    throw e;
                }
            }, 0);
        } catch (ex) {
            // A setTimeout which runs the timeout at once throws the same error (unless it catches it)
            if (!isolated) {
                thrown = 1;
                throw e;
            }
        }
    }
}

