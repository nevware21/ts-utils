/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { getQueueMicrotask } from "../helpers/environment";
import { ITimerHandler } from "./handler";
import { _createCancellableTask } from "./microtasks/cancellableTask";
import { isArray } from "../helpers/base";
import { _resolveScheduleFn } from "./microtasks/resolveScheduleFn";
import { _eTaskQueueType } from "./microtasks/taskQueue";
import { _addMicrotaskQueue } from "./microtasks/timerQueue";
import { fnBindArgs } from "../funcs/fnBindArgs";
import { UNDEF_VALUE } from "../internal/constants";
import { MicrotaskFn, ScheduleMicrotaskFn } from "../helpers/types";

let _defaultOptions: MicroTaskOptions | undefined;

/**
 * Controls how `scheduleMicrotask` chooses fallback behavior when native
 * `queueMicrotask` is not available.
 *
 * @since 0.15.0
 * @group Timer
 */
export interface MicroTaskOptions {
    /**
     * Provide a custom scheduling function to use when native `queueMicrotask` is unavailable.
     * When specified, this takes precedence over both the Promise fallback and the timer-backed
     * queue fallback, regardless of whether Promise support is available.
     */
    scheduleFn?: ScheduleMicrotaskFn;

    /**
     * When `true`, skips the Promise fallback and uses `scheduleTimeout(..., 0)` instead. When
     * `scheduleFn` is not provided, this option controls whether to use `scheduleTimeout(..., 0)`
     * as the fallback instead of `Promise.resolve().then(...)`.
     * A per-call value of `false` explicitly opts back in to the Promise fallback even when the global
     * default set via {@link setMicroTaskFallbackOptions} has `useTimeout: true`.
     */
    useTimeout?: boolean;
}

/**
 * Sets the default fallback behavior for `scheduleMicrotask()` when
 * `queueMicrotask` is not available.
 *
 * @since 0.15.0
 * @group Timer
 *
 * @param options - The fallback options to apply. Passing `undefined` resets
 * options to defaults.
 * @example
 * ```ts
 * setMicroTaskFallbackOptions({
 *     useTimeout: true
 * });
 *
 * scheduleMicrotask(() => {
 *     console.log("timer-backed microtask fallback");
 * });
 *
 * setMicroTaskFallbackOptions();
 * ```
 */
export function setMicroTaskFallbackOptions(options?: MicroTaskOptions): void {
    _defaultOptions = options;
}

/**
 * Schedules a callback to run in the microtask queue.
 *
 * It uses the native `queueMicrotask` when available, otherwise falls back to
 * `Promise.resolve().then(...)`, and if `Promise` is unavailable (or `Promise.resolve()` throws) it falls back to
 * `scheduleTimeout(..., 0)`. With the `scheduleTimeout` fallback the pending callbacks are also run just before the
 * callback of any timeout or interval created by this library (eg. {@link scheduleTimeout}, {@link createTimeout} or
 * {@link scheduleInterval}), so like native microtasks they run before a timer which was started before them (and one
 * which cancels or refreshes that timer stops that call of its callback, a refreshed timer calls it when it is next
 * due), but not before a native `setTimeout()` / `setInterval()` callback.
 * Unlike standard microtasks, this helper returns a cancellable `ITimerHandler`
 * so scheduled callbacks can be canceled before execution.
 * This provides consistent microtask scheduling behavior across all supported runtimes,
 * including Node.js, browsers, and web workers.
 *
 * @since 0.15.0
 * @group Timer
 *
 * @param callback - The callback to execute.
 * @param options - Optional per-call fallback options when `queueMicrotask` is unavailable.
 * @returns A handler that can be used to cancel or refresh the scheduled callback.
 * @example
 * ```ts
 * let order: string[] = [];
 * order.push("sync");
 *
 * const handler = scheduleMicrotask(() => {
 *     order.push("microtask");
 * });
 *
 * scheduleTimeout(() => {
 *     order.push("timeout");
 * }, 0);
 *
 * // order becomes ["sync", "microtask", "timeout"]
 * handler.enabled; // true until the microtask executes
 * ```
 * @example
 * ```ts
 * scheduleMicrotask(() => {
 *     console.log("custom fallback scheduler");
 * }, {
 *     scheduleFn: (cb) => {
 *         setTimeout(cb, 0);
 *     }
 * });
 * ```
 */
export function scheduleMicrotask(callback: () => void, options?: MicroTaskOptions): ITimerHandler;

/**
 * Schedules a callback to run in the microtask queue, passing the provided `args` to the
 * callback when it executes.
 *
 * It uses the native `queueMicrotask` when available, otherwise falls back to
 * `Promise.resolve().then(...)`, and if `Promise` is unavailable (or `Promise.resolve()` throws) it falls back to
 * `scheduleTimeout(..., 0)`. With the `scheduleTimeout` fallback the pending callbacks are also run just before the
 * callback of any timeout or interval created by this library (eg. {@link scheduleTimeout}, {@link createTimeout} or
 * {@link scheduleInterval}), so like native microtasks they run before a timer which was started before them (and one
 * which cancels or refreshes that timer stops that call of its callback, a refreshed timer calls it when it is next
 * due), but not before a native `setTimeout()` / `setInterval()` callback.
 * Unlike standard microtasks, this helper returns a cancellable `ITimerHandler`
 * so scheduled callbacks can be canceled before execution.
 * This provides consistent microtask scheduling behavior across all supported runtimes,
 * including Node.js, browsers, and web workers.
 *
 * @since 0.15.0
 * @group Timer
 *
 * @param callback - The callback to execute.
 * @param args - The callback arguments to pass when the callback executes.
 * @param options - Optional per-call fallback options when `queueMicrotask` is unavailable.
 * @returns A handler that can be used to cancel or refresh the scheduled callback.
 * @example
 * ```ts
 * // Args only
 * scheduleMicrotask((name: string, count: number) => {
 *     console.log(name, count);
 * }, ["task", 1]);
 *
 * // Args + options
 * scheduleMicrotask((name: string, count: number) => {
 *     console.log(name, count);
 * }, ["task", 2], {
 *     useTimeout: true
 * });
 * ```
 */
export function scheduleMicrotask<TArgs extends any[]>(callback: (...args: TArgs) => void, args: TArgs, options?: MicroTaskOptions): ITimerHandler;
export function scheduleMicrotask<TArgs extends any[]>(callback: (...args: TArgs) => void, argsOrOptions?: TArgs | MicroTaskOptions, options?: MicroTaskOptions): ITimerHandler {
    let callbackArgs: TArgs | undefined;
    let theOptions: MicroTaskOptions | undefined;

    // The args are the second argument, so an array identifies them (no other check is needed)
    if (isArray(argsOrOptions)) {
        callbackArgs = argsOrOptions as TArgs;
        theOptions = options;
    } else {
        theOptions = argsOrOptions as MicroTaskOptions;
    }

    let taskCallback = callbackArgs ? fnBindArgs(callback, UNDEF_VALUE, callbackArgs) : (callback as MicrotaskFn);
    let queueMicrotaskFn = getQueueMicrotask();

    if (!queueMicrotaskFn) {
        queueMicrotaskFn = _resolveScheduleFn(theOptions, _defaultOptions, _eTaskQueueType.microtask);
    }

    return _createCancellableTask(taskCallback, queueMicrotaskFn || _addMicrotaskQueue);
}
