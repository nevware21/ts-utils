/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isUndefined } from "../helpers/base";
import { _getGlobalInstFn, getInst } from "../helpers/environment";
import { elapsedTime, perfNow } from "../helpers/perf";
import { ITimerHandler, _createTimerHandler } from "./handler";
import { scheduleTimeout } from "./timeout";

let _defaultIdleTimeout = 100;
let _maxExecutionTime = 50;

/**
 * The deadline passed to an idle callback, it describes how long the callback can run for. It has the same shape
 * as the [IdleDeadline](https://developer.mozilla.org/en-US/docs/Web/API/IdleDeadline) provided by the DOM types
 * of newer TypeScript versions, it is defined here so that the exported types can be used with earlier versions.
 * @since 0.20.0
 * @group Timer
 */
export interface IIdleDeadline {
    /**
     * True if the callback is being called because the timeout specified when it was scheduled expired.
     */
    readonly didTimeout: boolean;

    /**
     * Returns the estimated number of milliseconds remaining in the current idle period.
     */
    timeRemaining(): number;
}

/**
 * The signature of the callback passed to `requestIdleCallback` and {@link scheduleIdleCallback}.
 * @since 0.20.0
 * @group Timer
 * @param deadline - The deadline which describes how long the callback can run for.
 */
export type IdleCallbackFn = (deadline: IIdleDeadline) => void;

/**
 * The options for requesting an idle callback, it has the same shape as the `IdleRequestOptions` provided by the
 * DOM types of newer TypeScript versions.
 * @since 0.20.0
 * @group Timer
 */
export interface IIdleRequestOptions {
    /**
     * If the callback has not been called within this number of milliseconds it is scheduled to be called anyway.
     */
    timeout?: number;
}

/**
 * Type alias for the global `requestIdleCallback` function, which schedules a callback to
 * be invoked during the browser's idle periods. Using a type alias makes it easier to
 * reference and annotate the function, and supports older TypeScript versions that may not
 * include the global declaration.
 *
 * Prefer using {@link scheduleIdleCallback} over calling `requestIdleCallback` directly,
 * as it provides a cross-environment fallback and returns a cancellable {@link ITimerHandler}.
 * Use this type (via {@link getIdleCallback}) only when you need the raw browser API.
 * @since 0.11.2
 * @group Timer
 * @group Idle
 * @group Environment
 * @param callback - A callback function that should be called in the near future, when
 * the event loop is idle. The callback function is passed an [IdleDeadline](https://developer.mozilla.org/en-US/docs/Web/API/IdleDeadline)
 * object describing the amount of time available and whether or not the callback has
 * been run because the timeout period expired.
 * @param options - Contains optional configuration parameters. Currently only one property is defined:
 * - `timeout` If the number of milliseconds represented by this parameter has elapsed and the callback
 * has not already been called, then a task to execute the callback is queued in the event loop (even
 * if doing so risks causing a negative performance impact). timeout must be a positive value or it
 * is ignored.
 * @returns A handle which can be used to cancel the callback by passing it into the `cancelIdleCallback()` method.
 * @example
 * ```ts
 * // Obtain the native function via the helper (returns null when unavailable)
 * const reqIdle: RequestIdleCallback | null = getIdleCallback();
 *
 * if (reqIdle) {
 *     const handle = reqIdle((deadline) => {
 *         while (deadline.timeRemaining() > 0) {
 *             // perform low-priority background work
 *         }
 *     }, { timeout: 2000 });
 *
 *     // cancel later if needed
 *     const cancelIdle = getCancelIdleCallback();
 *     cancelIdle && cancelIdle(handle);
 * }
 * ```
 * @example
 * ```ts
 * // Annotate a helper that wraps requestIdleCallback with a typed variable
 * let _reqIdle: RequestIdleCallback | null = null;
 *
 * function getReqIdle(): RequestIdleCallback | null {
 *     return _reqIdle || (_reqIdle = getIdleCallback());
 * }
 * ```
 */
export type RequestIdleCallback = (callback: IdleCallbackFn, options?: IIdleRequestOptions) => number;

/**
 * Type alias for the global `cancelIdleCallback` function, which cancels a previously
 * scheduled idle callback. Using a type alias makes it easier to reference and annotate
 * the function, and supports older TypeScript versions that may not include the global
 * declaration.
 *
 * When using {@link scheduleIdleCallback} you can cancel the scheduled work through the
 * returned {@link ITimerHandler} instead of calling `cancelIdleCallback` directly.
 * Use this type (via {@link getCancelIdleCallback}) only when you need the raw browser API.
 * @since 0.11.2
 * @group Timer
 * @group Idle
 * @group Environment
 * @param handle - The handle returned by `requestIdleCallback` that identifies the idle
 * callback to cancel. Passing an invalid or already-consumed handle is a no-op.
 * @example
 * ```ts
 * // Schedule then immediately cancel an idle callback
 * const reqIdle  = getIdleCallback();
 * const cancelIdle: CancelIdleCallback | null = getCancelIdleCallback();
 *
 * if (reqIdle && cancelIdle) {
 *     const handle = reqIdle((deadline) => {
 *         // background work
 *     });
 *
 *     // cancel before the callback fires
 *     cancelIdle(handle);
 * }
 * ```
 * @example
 * ```ts
 * // Store a typed reference for later use
 * let _cancelIdle: CancelIdleCallback | null = null;
 *
 * function ensureCancelIdle(): CancelIdleCallback | null {
 *     return _cancelIdle || (_cancelIdle = getCancelIdleCallback());
 * }
 * ```
 */
export type CancelIdleCallback = (handle: number) => void;

/**
 * Identifies if the runtime supports the `requestIdleCallback` API.
 *
 * @since 0.4.4
 * @group Timer
 * @group Idle
 * @group Environment
 *
 * @returns True if the runtime supports `requestIdleCallback` otherwise false.
 * @example
 * ```ts
 * let nativeIdleTimeouts = hasIdleCallback();
 * // true === idle timeouts are supported by the runtime otherwise false and the {@link scheduleIdleCallback}
 * will use `setTimeout` instead.
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasIdleCallback(): boolean {
    return !!getIdleCallback();
}

/**
 * Returns the global `requestIdleCallback` function if available, which can be used to
 * schedule work when there is free time in the event loop, or if the runtime does not
 * support the `requestIdleCallback` it will return `null`.
 *
 * @function
 * @since 0.11.2
 * @group Idle
 * @group Environment
 * @param useCached - [Optional] When `false` the function is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4). Always refresh it together with {@link getCancelIdleCallback}, an idle
 * callback which was scheduled before that can't be cancelled after it.
 */
export const getIdleCallback = (/*#__PURE__*/_getGlobalInstFn<RequestIdleCallback>(getInst, ["requestIdleCallback"]));

/**
 * Returns the global `cancelIdleCallback` function if available, which can be used to
 * cancel a previously scheduled idle callback, or if the runtime does not support the
 * `cancelIdleCallback` it will return `null`.
 *
 * @function
 * @since 0.11.2
 * @group Idle
 * @group Environment
 * @param useCached - [Optional] When `false` the function is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4). Always refresh it together with {@link getIdleCallback}, an idle
 * callback which was scheduled before that can't be cancelled after it.
 */
export const getCancelIdleCallback = (/*#__PURE__*/_getGlobalInstFn<CancelIdleCallback>(getInst, ["cancelIdleCallback"]));

/**
 * Set the idle timeout fallback timeout which is used when the runtime does not support `requestIdleCallback`
 * the default idle timeout will be used for the scheduled timer. Defaults to 100ms
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param timeout - The time in milliseconds that the timer should wait before calling the idle function.
 */
export function setDefaultIdleTimeout(timeout: number) {
    _defaultIdleTimeout = timeout;
}

/**
 * Set the idle timeout fallback simulated maximum execution time, used when the runtime doesn't
 * support `requestIdleTimeout` to simulate the [IdleDeadline](https://w3c.github.io/requestidlecallback/#dom-idledeadline)
 * `timeRemaining` value.
 * This value is used as the base time of the [IdleDeadline.timeRemaining](https://developer.mozilla.org/en-US/docs/Web/API/IdleDeadline/timeRemaining)
 * less the start time the callback was called. Defaults to 50ms.
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param maxTime - The maximum execution time in milliseconds.
 */
export function setDefaultMaxExecutionTime(maxTime: number) {
    _maxExecutionTime = maxTime;
}

/**
 * Queues a function to be called during a browser's idle periods. This enables developers to
 * perform background and low priority work on the main event loop, without impacting latency-critical
 * events such as animation and input response. Functions are generally called in first-in-first-out
 * order; however, callbacks which have a timeout specified may be called out-of-order if necessary
 * in order to run them before the timeout elapses.
 *
 * You can call scheduledleCallback() within an idle callback function to schedule another callback to
 * take place no sooner than the next pass through the event loop.
 *
 * If the runtime does not support the [requestIdleCallback](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestIdleCallback)
 * it will fallback to use `setTimeout` with either the provided timeout or the current default idle
 * timeout, which can be set via {@link setDefaultIdleTimeout}. It will always supply a deadline which
 * indicates that the request timed out.
 *
 * @since 0.4.4
 * @group Timer
 *
 * @param callback - A reference to a function that should be called in the near future, when the
 * event loop is idle. The callback function is passed an [IdleDeadline](https://w3c.github.io/requestidlecallback/#dom-idledeadline)
 * object describing the amount of time available and whether or not the callback has been run because
 * the timeout period expired.
 * @param options - Contains optional configuration parameters. Currently only one property is defined:
 * `timeout` If the number of milliseconds represented by this parameter has elapsed and the callback
 * has not already been called, then a task to execute the callback is queued in the event loop (even
 * if doing so risks causing a negative performance impact). timeout must be a positive value or it
 * is ignored.
 * @returns A handle which can be used to cancel the callback by passing it into the `cancelIdleCallback()`
 * method.
 * @example
 * ```ts
 * let idleCalled = false;
 * let idleTimedOut = false;
 * let theIdleTimer = scheduleIdleCallback((idleDeadline: IIdleDeadline) => {
 *     // This callback will be called when the system is idle (via requestIdleCallback) or after the provided timeout 100ms
 *     idleCalled = true;
 *     idleTimedOut = idleDeadline.didTimeout;
 *     while (idleDeadline.timeRemaining() > 0) {
 *         // Do some background operations while there is time remaining
 *         // Unlike interval timers this callback will NOT be called again unless you call "refresh"
 *         // to restart it or create a new idle timer
 *     }
 * }, { timeout: 100 });
 *
 * // Instead of calling cancelIdleCallback() with the returned value from requestIdleCallback() the returned
 * // handler instance can be used instead to cancel the idle timer
 * theIdleTimer.cancel();
 * theIdleTimer.enabled;    // false
 *
 * // You can start the timer via enabled
 * theIdleTimer.enabled = true;
 *
 * // You can also "restart" the timer, whether it has previously triggered not not via the `refresh()`
 * theIdleTimer.refresh();
 * ```
 */
export function scheduleIdleCallback(callback: IdleCallbackFn, options?: IIdleRequestOptions): ITimerHandler {
    function _createDeadline(timedOut: boolean) {
        let startTime = perfNow();
        return {
            didTimeout: timedOut,
            timeRemaining: () => {
                // Like the native deadline it is never negative (once the time is used up it is 0)
                let remaining = _maxExecutionTime - elapsedTime(startTime);
                return remaining > 0 ? remaining : 0;
            }
        };
    }

    // The functions may no longer be available when the handler is used later (eg. once a test which added them has
    // finished), then nothing is cancelled or requested and the handler isn't enabled
    function _cancelIdle(idleId: number) {
        let cancelFn = getCancelIdleCallback();
        cancelFn && cancelFn(idleId);
    }

    if (hasIdleCallback()) {
        // The idle callback is requested after the handler is assigned (rather than by _createTimerHandler()), as a
        // requestIdleCallback (eg. a test shim) may call the callback synchronously, which uses the handler
        let handler = _createTimerHandler((idleId: number) => {
            idleId && _cancelIdle(idleId);

            let requestFn = getIdleCallback();
            return requestFn && requestFn((deadline: IIdleDeadline) => {
                handler.dn();
                callback(deadline || _createDeadline(false));
            }, options);
        }, _cancelIdle);

        return handler.h.refresh();
    }

    let timeout = (options || {}).timeout;
    if (isUndefined(timeout)) {
        timeout = _defaultIdleTimeout;
    }
    
    return scheduleTimeout(() => {
        callback(_createDeadline(true));
    }, timeout);
}
