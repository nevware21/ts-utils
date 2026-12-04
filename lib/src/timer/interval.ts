/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnApply, fnCall } from "../funcs/funcs";
import { ArrSlice, UNDEF_VALUE } from "../internal/constants";
import { ITimerHandler, _createTimerHandler } from "./handler";
import { _timerCallback } from "./timeout";

/**
 * Repeatedly calls a function or executes a code snippet, with a fixed time delay between each call.
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel or refresh the interval.
 * @example
 * ```ts
 * let intervalCalled = 0;
 * let theIntervalTimer = scheduleInterval(() => {
 *     // This callback will be called every 100ms as this uses setInterval()
 *     intervalCalled++;
 * }, 100);
 *
 * // Instead of calling clearInterval() with the returned value from setInterval() the returned
 * // handler instance can be used instead to cancel the timer
 * theIntervalTimer.cancel();
 * theIntervalTimer.enabled;    // false
 *
 * // You can start the timer via enabled
 * theIntervalTimer.enabled = true;
 *
 * // Or you can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theIntervalTimer.refresh();
 * ```
 */
export function scheduleInterval<A extends any[]>(callback: (...args: A) => void, timeout?: number, ...args: A): ITimerHandler;

/**
 * Repeatedly calls a function or executes a code snippet, with a fixed time delay between each call.
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel or refresh the interval.
 * @example
 * ```ts
 * let intervalCalled = 0;
 * let theIntervalTimer = scheduleInterval(() => {
 *     // This callback will be called every 100ms as this uses setInterval()
 *     intervalCalled++;
 * }, 100);
 *
 * // Instead of calling clearInterval() with the returned value from setInterval() the returned
 * // handler instance can be used instead to cancel the timer
 * theIntervalTimer.cancel();
 * theIntervalTimer.enabled;    // false
 *
 * // You can start the timer via enabled
 * theIntervalTimer.enabled = true;
 *
 * // Or you can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theIntervalTimer.refresh();
 * ```
 */
export function scheduleInterval<A extends any[]>(callback: (...args: A) => void, timeout?: number): ITimerHandler {
    // Copy the arguments as they are kept and reused by refresh() after this call has returned
    let theArguments = fnCall(ArrSlice, arguments);
    let intervalFn = theArguments[0];

    // Counts the setInterval calls which are running, so a callback which setInterval runs synchronously (eg. a test
    // shim which replaces the global setInterval) is identified
    let starting = 0;

    // Identifies that the callback which setInterval ran synchronously cancelled or refreshed the interval
    let changed: boolean;

    theArguments[0] = function (this: any) {
        // The callback is called with the `this` which setInterval passes (eg. Node's Timeout, so `clearInterval(this)`
        // or `this.unref()` work as they did when the callback was passed to setInterval directly)
        if (starting) {
            // While setInterval runs the callback synchronously the handler doesn't have the new interval yet (so a
            // cancel() would be lost when it is stored), so the pending microtasks are left to run before a later
            // timer's callback (or by the fallback timer)
            let ops = handler.c();
            try {
                fnApply(intervalFn, this, arguments);
            } finally {
                // The callback cancelled or refreshed the interval (also when it then throws, eg. to a shim which
                // reports its error), which is kept (rather than the interval which is being started, which is cleared
                // once setInterval returns it)
                if (ops !== handler.c()) {
                    changed = true;
                    handler.dn(true);
                }
            }
        } else {
            // Like a timeout, any pending fallback microtasks are run first
            _timerCallback(handler, false, intervalFn, this, arguments);
        }
    };

    let handler = _createTimerHandler((intervalId: any) => {
        intervalId && clearInterval(intervalId);
        changed = false;
        starting++;
        try {
            intervalId = fnApply(setInterval, UNDEF_VALUE, theArguments);
        } finally {
            starting--;
        }

        changed && clearInterval(intervalId);
        return intervalId;
    }, (intervalId: any) => {
        clearInterval(intervalId);
    });

    return handler.h.refresh();
}
