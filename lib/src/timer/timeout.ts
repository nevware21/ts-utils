/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnApply, fnCall } from "../funcs/funcs";
import { isArray, isFunction } from "../helpers/base";
import { ClearTimeoutOverrideFn, TimeoutOverrideFn, TimeoutOverrideFuncs } from "../helpers/types";
import { ArrSlice, LENGTH, UNDEF_VALUE } from "../internal/constants";
import { _getGlobalConfig } from "../internal/global";
import { ITimerHandler, _createTimerHandler, _TimerHandler } from "./handler";

// Package instance timeout override functions
let _setTimeoutFn: TimeoutOverrideFn | undefined;
let _clearTimeoutFn: ClearTimeoutOverrideFn | undefined;
let _microtaskCallback: (() => void) | undefined;

/**
 * Returns the [setTimeout, clearTimeout] overrides of an override, which is either the setTimeout function alone or the
 * pair, with defValue for any that isn't given
 */
function _getOverrides(overrideFn: TimeoutOverrideFn | TimeoutOverrideFuncs | undefined, defValue: null | undefined): [any, any] {
    let isArr = isArray(overrideFn);
    let len = isArr ? (overrideFn as TimeoutOverrideFuncs)[LENGTH] : 0;

    return [
        len > 0 ? (overrideFn as TimeoutOverrideFuncs)[0] : (!isArr ? overrideFn : defValue),
        len > 1 ? (overrideFn as TimeoutOverrideFuncs)[1] : defValue
    ];
}

/**
 * @internal
 * @ignore
 * The overrides of a timer which has none, with own elements (like _getOverrides()), so an index added to
 * Array.prototype isn't used as an override
 */
export const _noOverrides: [any, any] = [UNDEF_VALUE, UNDEF_VALUE];

/**
 * @internal
 * Returns the setTimeout (idx 0) or the clearTimeout (idx 1) which a timer started now uses: the given override, else
 * the package instance override, else the global override (at idx of the global [setTimeout, clearTimeout] pair), else
 * the native function, which is only read when there is no override, as a runtime may not define it (and only supply
 * the overrides)
 * @param idx - 0 for the setTimeout, 1 for the clearTimeout
 * @param theFn - The timer's own override, if any
 */
export function _getTimeoutFn(idx: number, theFn?: TimeoutOverrideFn | ClearTimeoutOverrideFn): any {
    let result = isFunction(theFn) ? theFn : (idx ? _clearTimeoutFn : _setTimeoutFn);
    if (!result) {
        // Get global timeout overrides if available
        let globalOverrides = _getGlobalConfig().tmOut;
        if (isArray(globalOverrides) && isFunction(globalOverrides[idx])) {
            result = globalOverrides[idx] as any;
        }
    }

    return result || (idx ? clearTimeout : setTimeout);
}

/**
 * @internal
 * @ignore
 * Creates the timer handler, the callers MUST pass a copy of their arguments (not the arguments object itself)
 * as the callback (`theArgs[0]`) is replaced with a wrapper and the arguments are kept and reused by `refresh()`
 * after the callers have returned.
 * The timer isn't started, the callers which start it call refresh() (which returns the handler).
 * @param overrides - The [setTimeout, clearTimeout] overrides of the timer (from _getOverrides(), or _noOverrides), only
 * the ...With() functions can be passed an override, so the others don't include _getOverrides()
 * @param internal - The timer of the fallback microtask queues, whose start isn't a call (see _refreshingHandler)
 */
export function _createTimeoutWith(overrides: [any, any], theArgs: any[], internal?: any): ITimerHandler {
    // Use package instance override functions if provided and no specific override was given
    // If no package overrides, try global overrides before falling back to native functions
    let setFn = _getTimeoutFn(0, overrides[0]);
    let clearFn = _getTimeoutFn(1, overrides[1]);

    let timerFn = theArgs[0];
    theArgs[0] = function () {
        // Pass this callbacks arguments directly (apply accepts any array-like), this function has no named
        // parameters and the arguments are not modified, so there is no need to slice them into a new array
        _timerCallback(handler, true, timerFn, UNDEF_VALUE, arguments);
    };

    // The timer is started (by the caller's refresh()) after the handler is assigned (rather than by
    // _createTimerHandler()), as a setTimeout override may call the callback synchronously, which uses the handler.
    // When the callback is run synchronously (handler.dn()) the handler ignores the returned id, so it isn't enabled
    // unless the callback (or a microtask run before it) started the timer again
    let handler = _createTimerHandler((timerId?: any) => {
        if (timerId && timerId.refresh) {
            timerId.refresh();
        } else {
            timerId && clearFn(timerId);
            timerId = fnApply(setFn, UNDEF_VALUE, theArgs);
        }

        return timerId;
    }, clearFn, internal);

    return handler.h;
}

/**
 * @internal
 * @ignore
 * Runs the callback of a timeout or an interval after the pending fallback microtasks (when a fallback queue has set
 * the microtask callback, the timer-backed queue or a Promise / queueMicrotask runner whose implementation threw, see
 * _ensureSharedTimer()), so (like native microtasks) they run before a timer which was started before them. Like a
 * native microtask which runs before the timer, a microtask which cancels or refreshes the timer stops this call (a
 * refreshed timer calls the callback when it is next due). Like a native microtask's error, which doesn't stop the
 * timer, an error thrown by running them (when a microtask's error couldn't be reported) doesn't stop the callback,
 * the error is thrown after it (unless the callback throws too, whose error then replaces it). A microtask which runs
 * inside a call of other code doesn't throw it (eg. when a setTimeout override runs the timer at once while
 * scheduleTimeout() starts it, see _runMicroTask()).
 * @param handler - The timer's handler
 * @param done - The timer is done once it has run (a timeout), a timer started by a microtask is then kept
 * @param timerFn - The callback
 * @param thisArg - The this of the callback
 * @param args - The arguments of the callback
 */
export function _timerCallback(handler: _TimerHandler, done: boolean, timerFn: any, thisArg: any, args: IArguments): void {
    let microTasksFn = _microtaskCallback;
    let ops = handler.c();
    let changed: boolean;

    try {
        if (microTasksFn) {
            _microtaskCallback = UNDEF_VALUE;
            microTasksFn();
        }
    } finally {
        changed = ops !== handler.c();
        done && handler.dn(changed);
        !changed && fnApply(timerFn, thisArg, args);
    }
}

/**
 * @internal
 * Internal function to set the microtask callback used by the microtask scheduling functions, this is used as
 * a hook to allow the timeout implementation to run any pending microtasks before running a timeout callback. It is
 * only set by the fallback queues' shared timer (with the function which flushes the queues), so it is set without a
 * check
 * @since 0.15.0
 * @param queueFn - The function to be called to flush the microtask queue, this will be set by the microtask
 * scheduling functions when they need to schedule a flush of the microtask queue
 */
export function _setMicrotaskCallback(queueFn: () => void): void {
    _microtaskCallback = queueFn;
}

/**
 * Sets the setTimeout and clearTimeout override functions for this package/closure instance to be used by all timeout operations
 * when no specific override functions are provided. If called with no parameters or undefined,
 * it will reset both overrides to undefined, reverting to native implementations.
 *
 * @since 0.12.3
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will reset both setTimeout and clearTimeout to their native implementations.
 * May also be an array with both the setTimeout and clearTimeout override functions, if either is not provided the
 * default native functions will be used
 * @remarks
 * These override functions apply only to this package instance and do not affect the global setTimeout/clearTimeout functions
 * used elsewhere in your application.
 * @example
 * ```ts
 * // Override with a single function for setTimeout
 * // The native clearTimeout will still be used
 * function customSetTimeout<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     console.log(`Setting timeout for ${ms}ms`);
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * // Set the timeout override function
 * setTimeoutOverrides(customSetTimeout);
 *
 * // Now all timeout operations will use the custom setTimeout
 * let timer = scheduleTimeout(() => {
 *     console.log("Timer triggered");
 * }, 100);
 *
 * // Reset to native implementations
 * setTimeoutOverrides(undefined);
 * ```
 * @example
 * ```ts
 * // Override both setTimeout and clearTimeout with custom implementations
 * function customSetTimeout<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     console.log(`Setting timeout for ${ms}ms`);
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * function customClearTimeout(timeoutId: number) {
 *     console.log(`Clearing timeout ${timeoutId}`);
 *     return clearTimeout(timeoutId);
 * }
 *
 * // Set both override functions
 * setTimeoutOverrides([customSetTimeout, customClearTimeout]);
 *
 * // Now all timeout operations will use the custom implementations
 * let timer = scheduleTimeout(() => {
 *     console.log("Timer triggered");
 * }, 100);
 *
 * // This will use the custom clearTimeout
 * timer.cancel();
 *
 * // Reset to native implementations
 * setTimeoutOverrides();
 * ```
 */
export function setTimeoutOverrides(overrideFn?: TimeoutOverrideFn | TimeoutOverrideFuncs): void {
    let overrides = _getOverrides(overrideFn, UNDEF_VALUE);

    _setTimeoutFn = overrides[0];
    _clearTimeoutFn = overrides[1];
}

/**
 * Sets global timeout override functions that will be used as fallback by all timeout operations
 * when no specific or default package override functions are provided. If called with no parameters or
 * undefined, it will reset the global overrides to undefined.
 *
 * @since 0.12.3
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will reset the global overrides to undefined.
 * May also be an array with both the setTimeout and clearTimeout override functions, if either is not provided the
 * default native functions will be used
 * @remarks
 * The global timeout overrides serve as a fallback when no specific or package level overrides are provided.
 * The priority order for timeout functions is:
 * 1. Specific override provided to the individual function call for {@link scheduleTimeoutWith} or {@link createTimeoutWith}
 * 2. Package instance overrides set via {@link setTimeoutOverrides}
 * 3. Global overrides set via this function
 * 4. Native setTimeout/clearTimeout functions
 * @example
 * ```ts
 * // Override with global custom setTimeout and clearTimeout implementations
 * function customSetTimeout<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     console.log(`Global: Setting timeout for ${ms}ms`);
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * function customClearTimeout(timeoutId: number) {
 *     console.log(`Global: Clearing timeout ${timeoutId}`);
 *     return clearTimeout(timeoutId);
 * }
 *
 * // Set global override functions
 * setGlobalTimeoutOverrides([customSetTimeout, customClearTimeout]);
 *
 * // Now all timeout operations will use these global implementations when no other overrides are provided
 * let timer = scheduleTimeout(() => {
 *     console.log("Timer triggered");
 * }, 100);
 *
 * // Reset global overrides
 * setGlobalTimeoutOverrides();
 * ```
 */
export function setGlobalTimeoutOverrides(overrideFn?: TimeoutOverrideFn | TimeoutOverrideFuncs): void {
    // Set the global timeout overrides, or reset them when no override is provided
    _getGlobalConfig().tmOut = overrideFn ? _getOverrides(overrideFn, null) : UNDEF_VALUE;
}

/**
 * Creates and starts a timer which executes a function or specified piece of code once the timer expires, this is simular
 * to using `setTimeout` but provides a return object for cancelling and restarting (refresh) the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let theTimeout = scheduleTimeout(() => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
 * ```
 */
export function scheduleTimeout<A extends any[]>(callback: (...args: A) => void, timeout?: number, ...args: A): ITimerHandler;

/**
 * Creates and starts a timer which executes a function or specified piece of code once the timer expires, this is simular
 * to using `setTimeout` but provides a return object for cancelling and restarting (refresh) the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let theTimeout = scheduleTimeout(() => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
 * ```
 */
export function scheduleTimeout<A extends any[]>(callback: (...args: A) => void, timeout?: number): ITimerHandler {
    return _createTimeoutWith(_noOverrides, fnCall(ArrSlice, arguments)).refresh();
}

/**
 * Creates and starts a timer which executes a function or specified piece of code once the timer expires. The overrideFn will be
 * used to create the timer, this is simular to using `setTimeout` but provides a return object for cancelling and restarting
 * (refresh) the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will revert back to the native `setTimeout`. May also be an array with contains
 * both the setTimeout and clearTimeout override functions, if either is not provided the default native functions will be used
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * let theTimeout = scheduleTimeoutWith(newSetTimeoutFn, () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
 * ```
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * // Your own "clearTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newClearTimeoutFn(timeoutId: number) {
 *     overrideCalled ++;
 *     clearTimeout(timeoutId);
 * }
 *
 * let theTimeout = scheduleTimeoutWith([newSetTimeoutFn, newClearTimeoutFn], () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer, internally this will call the newClearTimeoutFn
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
 * ```
 */
export function scheduleTimeoutWith<A extends any[]>(overrideFn: TimeoutOverrideFn | TimeoutOverrideFuncs, callback: (...args: A) => void, timeout?: number, ...args: A): ITimerHandler;

/**
 * Creates and starts a timer which executes a function or specified piece of code once the timer expires. The overrideFn will be
 * used to create the timer, this is simular to using `setTimeout` but provides a return object for cancelling and restarting
 * (refresh) the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will revert back to the native `setTimeout`. May also be an array with contains
 * both the setTimeout and clearTimeout override functions, if either is not provided the default native functions will be used
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * let theTimeout = scheduleTimeoutWith(newSetTimeoutFn, () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
 * ```
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * // Your own "clearTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newClearTimeoutFn(timeoutId: number) {
 *     overrideCalled ++;
 *     clearTimeout(timeoutId);
 * }
 *
 * let theTimeout = scheduleTimeoutWith([newSetTimeoutFn, newClearTimeoutFn], () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // Instead of calling clearTimeout() with the returned value from setTimeout() the returned
 * // handler instance can be used instead to cancel the timer, internally this will call the newClearTimeoutFn
 * theTimeout.cancel();
 * theTimeout.enabled;    // false
 *
 * // You can start the timer via enabled
 * theTimeout.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theTimeout.refresh();
  * ```
 */
export function scheduleTimeoutWith<A extends any[]>(overrideFn: TimeoutOverrideFn | TimeoutOverrideFuncs, callback: (...args: A) => void, timeout?: number): ITimerHandler {
    return _createTimeoutWith(_getOverrides(overrideFn, UNDEF_VALUE), fnCall(ArrSlice, arguments, 1)).refresh();
}

/**
 * Creates a non-running (paused) timer which will execute a function or specified piece of code when enabled and the timer expires,
 * this is simular to using `scheduleTimeout` but the timer is not enabled (running) and you MUST call `refresh` to start the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.7.0
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let theTimeout = createTimeout(() => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
* ```
 */
export function createTimeout<A extends any[]>(callback: (...args: A) => void, timeout?: number, ...args: A): ITimerHandler;

/**
 * Creates a non-running (paused) timer which will execute a function or specified piece of code when enabled and the timer expires,
 * this is simular to using `scheduleTimeout` but the timer is not enabled (running) and you MUST call `refresh` to start the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.7.0
 * @group Timer
 *
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let theTimeout = createTimeout(() => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
 * ```
 */
export function createTimeout<A extends any[]>(callback: (...args: A) => void, timeout?: number): ITimerHandler {
    return _createTimeoutWith(_noOverrides, fnCall(ArrSlice, arguments));
}

/**
 * Creates a non-running (paused) timer which will execute a function or specified piece of code when enabled once the timer expires.
 * The overrideFn will be used to create the timer, this is simular to using `scheduleTimeoutWith` but the timer is not enabled (running)
 * and you MUST call `refresh` to start the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.7.0
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will revert back to the native `setTimeout`. May also be an array with contains
 * both the setTimeout and clearTimeout override functions, if either is not provided the default native functions will be used
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * let theTimeout = createTimeoutWith(newSetTimeoutFn, () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
 * ```
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * // Your own "clearTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newClearTimeoutFn(timeoutId: number) {
 *     overrideCalled ++;
 *     clearTimeout(timeoutId);
 * }
 *
 * let theTimeout = createTimeoutWith([newSetTimeoutFn, newClearTimeoutFn], () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
 * ```
 */
export function createTimeoutWith<A extends any[]>(overrideFn: TimeoutOverrideFn | TimeoutOverrideFuncs, callback: (...args: A) => void, timeout?: number, ...args: A): ITimerHandler;

/**
 * Creates a non-running (paused) timer which will execute a function or specified piece of code when enabled once the timer expires.
 * The overrideFn will be used to create the timer, this is simular to using `scheduleTimeoutWith` but the timer is not enabled (running)
 * and you MUST call `refresh` to start the timer.
 *
 * The timer may be cancelled (cleared) by calling the `cancel()` function on the returned {@link ITimerHandler}, or
 * you can "reschedule" and/or "restart" the timer by calling the `refresh()` function on the returned {@link ITimerHandler}
 * instance
 *
 * @since 0.7.0
 * @group Timer
 *
 * @param overrideFn - setTimeout override function this will be called instead of the `setTimeout`, if the value
 * of `overrideFn` is null or undefined it will revert back to the native `setTimeout`. May also be an array with contains
 * both the setTimeout and clearTimeout override functions, if either is not provided the default native functions will be used
 * @param callback - The function to be executed after the timer expires.
 * @param timeout - The time, in milliseconds that the timer should wait before the specified
 * function or code is executed. If this parameter is omitted, a value of 0 is used, meaning
 * execute "immediately", or more accurately, the next event cycle.
 * @param args - Additional arguments which are passed through to the function specified by `callback`.
 * @returns A {@link ITimerHandler} instance which can be used to cancel the timeout.
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * let theTimeout = createTimeoutWith(newSetTimeoutFn, () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
 * ```
 * @example
 * ```ts
 * let timeoutCalled = false;
 * let overrideCalled = 0;
 * // Your own "setTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newSetTimeoutFn<TArgs extends any[]>(callback: (...args: TArgs) => void, ms?: number, ...args: TArgs) {
 *     overrideCalled ++;
 *     return setTimeout(callback, ms, ...args);
 * }
 *
 * // Your own "clearTimeout" implementation to allow you to perform additional operations or possible wrap
 * // the callback to add timings.
 * function newClearTimeoutFn(timeoutId: number) {
 *     overrideCalled ++;
 *     clearTimeout(timeoutId);
 * }
 *
 * let theTimeout = createTimeoutWith([newSetTimeoutFn, newClearTimeoutFn], () => {
 *     // This callback will be called after 100ms as this uses setTimeout()
 *     timeoutCalled = true;
 * }, 100);
 *
 * // As the timer is not started you will need to call "refresh" to start the timer
 * theTimeout.refresh();
 *
 * // or set enabled to true
 * theTimeout.enabled = true;
 * ```
 */
export function createTimeoutWith<A extends any[]>(overrideFn: TimeoutOverrideFn | TimeoutOverrideFuncs, callback: (...args: A) => void, timeout?: number): ITimerHandler {
    return _createTimeoutWith(_getOverrides(overrideFn, UNDEF_VALUE), fnCall(ArrSlice, arguments, 1));
}
