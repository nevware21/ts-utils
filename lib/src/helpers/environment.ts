/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { NULL_VALUE, UNDEF_VALUE } from "../internal/constants";
import { _getGlobalValue } from "../internal/global";
import { createCachedValue } from "./cache";
import { _globalLazyTestHooks, getLazy } from "./lazy";
import { safe } from "./safe";
import { ICachedValue, ILazyValue, ScheduleMicrotaskFn } from "./types";

const WINDOW = "window";

declare let WorkerGlobalScope: any;
declare let self: any;

/**
 * @internal
 * @ignore
 * Returns a function which will return the named global object if available, will return `null` if the object is not available.
 * @param getFn - The function to use to get the global object
 * @param instName - The name of the global object to get, may be any valid PropertyKey (string, number or symbol)
 * @returns A function which will return the named global object if available, the funcion will return `null` if the object is not available.
 * It has an optional useCached parameter, when `false` the value is looked up again and replaces the cached one.
 */
export function _getGlobalInstFn<T>(getFn: (...args: unknown[]) => T, theArgs?: unknown[]): (useCached?: boolean) => T | null | undefined {
    let cachedValue: ICachedValue<T | null | undefined>;
    return function(useCached?: boolean) {
        if (!_globalLazyTestHooks.v.lzy) {
            if (cachedValue && useCached !== false) {
                return cachedValue.v;
            }

            // Create and cache the value since it hasn't been cached yet
            return (cachedValue = createCachedValue(safe(getFn, theArgs).v)).v;
        }

        // Lazy bypass is on, just return the value without caching
        return safe(getFn, theArgs).v;
    };
}

/**
 * Create and return an readonly {@link ILazyValue} instance which will cache and return the named global
 * value if available, will return `null` if the named global object is not available or if the runtime
 * throws an exception when attempting to access the global object.
 * Unlike {@link getInst} the value is cached after the first access, so if the global value changes after
 * the initial fetch the original cached value is still returned.
 * @since 0.9.5
 * @group Environment
 * @group Lazy
 * @group Safe
 * @param name - The name of the global object to get, may be any valid PropertyKey (string, number or symbol)
 * @returns A new readonly {@link ILazyValue} instance which will lazily attempt to return the globally
 * available named instance.
 * @example
 * ```ts
 * // This does not cause the evaluation to occur
 * window.myGlobal = "Hello";
 * let cachedValue = lazySafeGetInst("myGlobal");
 * // cachedValue.v === "Hello"
 *
 * window.myGlobal = "Darkness";
 * // cachedValue.v === "Hello"
 *
 * let promiseCls = lazySafeGetInst("Promise");
 * // null if Promise is not supported in the runtime
 * // otherwise the Promise class.
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function lazySafeGetInst<T>(name: string | number | symbol) : ILazyValue<T> {
    return getLazy(() => safe(getInst<T>, [name]).v || UNDEF_VALUE);
}

/**
 * Returns the current global scope object, for a normal web page this will be the current
 * window, for a Web Worker this will be current worker global scope via "self". The internal
 * implementation returns the first available instance object in the following order
 * - globalThis (New standard)
 * - self (Will return the current window instance for supported browsers)
 * - window (fallback for older browser implementations)
 * - global (NodeJS standard)
 * - <null> (When all else fails)
 * While the return type is a Window for the normal case, not all environments will support all
 * of the properties or functions. And this caches the lookup of the global as in some environments
 * this can be an expensive operation.
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the global is looked up again and replaces the cached one, defaults to
 * returning the cached global.
 */
export const getGlobal = (/*#__PURE__*/_getGlobalInstFn<Window>(() => _getGlobalValue() || NULL_VALUE));

/**
 * Return the named global object if available, will return null if the object is not available.
 * @group Environment
 * @param name - The globally named object, may be any valid property key (string, number or symbol)
 * @param useCached - [Optional] When `false` the global scope object (see {@link getGlobal}) is looked up again and
 * replaces the cached one, defaults to using the cached one. The named object itself is never cached.
 * @example
 * ```ts
 * // This does not cause the evaluation to occur
 * window.myGlobal = "Hello";
 * let cachedValue = getInst("myGlobal");
 * // cachedValue === "Hello"
 *
 * window.myGlobal = "Darkness";
 * // getInst("myGlobal") === "Darkness"
 *
 * let promiseCls = getInst("Promise");
 * // null if Promise is not supported by the runtime
 * // otherwise the Promise class.
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function getInst<T>(name: string | number | symbol, useCached?: boolean): T | null {
    let gbl: any = getGlobal(useCached);

    if (gbl && gbl[name]) {
        return gbl[name] as T;
    }

    // Test workaround, for environments where <global>.window (when global == window) doesn't return the base window
    if (name === WINDOW) {
        // tslint:disable-next-line: no-angle-bracket-type-assertion
        try {
            return window as T;
        } catch (e) {
            // Ignore
        }
    }

    return NULL_VALUE;
}

/**
 * Identify whether the runtime contains a `document` object
 * @group Environment
 * @returns - True if a `document` exists
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasDocument(): boolean {
    return !!getDocument();
}

/**
 * Return the global `document` instance.
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the `document` is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4)
 * @returns
 */
export const getDocument = (/*#__PURE__*/_getGlobalInstFn<Document>(getInst, ["document"]));

/**
 * Identify whether the runtime contains a `window` object
 * @group Environment
 * @returns
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasWindow(): boolean {
    return !!getWindow();
}

/**
 * Return the global `window` instance.
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the `window` is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4)
 * @returns
 */
export const getWindow = (/*#__PURE__*/_getGlobalInstFn<Window>(getInst, [WINDOW]));

/**
 * Identify whether the runtimne contains a `navigator` object
 * @group Environment
 * @returns
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasNavigator(): boolean {
    return !!getNavigator();
}

/**
 * Returns the global `navigator` instance
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the `navigator` is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4)
 * @returns
 */
export const getNavigator = (/*#__PURE__*/_getGlobalInstFn<Navigator>(getInst, ["navigator"]));

/**
 * Identifies whether the runtime contains a `history` object
 * @group Environment
 * @returns
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasHistory(): boolean {
    return !!getHistory();
}

/**
 * Returns the global `history` instance
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the `history` is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4)
 * @returns
 */
export const getHistory = (/*#__PURE__*/_getGlobalInstFn<History>(getInst, ["history"]));

/**
 * Returns the global `process` object if available, otherwise `null` (eg. in a browser).
 *
 * The lookup is cached, so when the global `process` is replaced after the first call pass `false` to use the new one.
 * This cached value is also used by {@link isNode} and {@link getProcessNextTick}, which each cache their own result.
 * Refresh them after it in the same way, `isNode` before `getProcessNextTick` (which uses its result).
 * @function
 * @since 0.21.4
 * @group Environment
 * @param useCached - [Optional] When `false` the global `process` is looked up again and replaces the cached one,
 * defaults to returning the cached `process`.
 * @returns The global `process` object, or `null` when it is not available (`undefined` when reading it throws an error)
 * @example
 * ```ts
 * let theProcess = getProcess();
 * if (theProcess) {
 *     console.log(theProcess.platform);
 * }
 *
 * // After the global process has been replaced
 * getProcess(false);           // Returns (and caches) the new process
 * isNode(false);               // Checks the new process
 * getProcessNextTick(false);   // Returns the nextTick of the new process
 * ```
 */
export const getProcess = (/*#__PURE__*/_getGlobalInstFn<any>(getInst, ["process"]));

/**
 * Simple method to determine if we are running in a node environment
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the cached result is replaced by checking the `process` which
 * {@link getProcess} has cached again, defaults to returning the cached result (since 0.21.4). When the global
 * `process` was replaced call `getProcess(false)` first.
 * @returns True if you are
 */
export const isNode = (/*#__PURE__*/_getGlobalInstFn<boolean>(() => {
    return !!safe(() => {
        let processInst = getProcess();
        return processInst && (processInst.versions || {}).node;
    }).v;
}));

/**
 * Helper to identify if you are running as a Dedicated, Shared or Service worker
 * @function
 * @group Environment
 * @param useCached - [Optional] When `false` the runtime is checked again and replaces the cached result, defaults to
 * returning the cached result (since 0.21.4)
 * @returns True if the environment you are in looks like a Web Worker
 */
export const isWebWorker = (/*#__PURE__*/_getGlobalInstFn<boolean>(() => {
    return !!safe(() => self && self instanceof WorkerGlobalScope).v;
}));


/**
 * Returns the global `queueMicrotask` function if available, or `null` when unavailable.
 *
 * @function
 * @since 0.15.0
 * @group Timer
 * @group Environment
 * @param useCached - [Optional] When `false` the function is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4)
 * @example
 * ```ts
 * const queueFn = getQueueMicrotask();
 * if (queueFn) {
 *     queueFn(() => {
 *         console.log("microtask");
 *     });
 * }
 * ```
 */
export const getQueueMicrotask = (/*#__PURE__*/_getGlobalInstFn<ScheduleMicrotaskFn>(getInst as any, ["queueMicrotask"]));

/**
 * Identifies if the runtime supports the `queueMicrotask` API.
 *
 * @since 0.15.0
 * @group Timer
 * @group Environment
 * @returns True if the runtime supports `queueMicrotask` otherwise false.
 * @example
 * ```ts
 * if (hasQueueMicrotask()) {
 *     console.log("Native queueMicrotask support is available");
 * }
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasQueueMicrotask(): boolean {
    return !!( /*#__PURE__*/getQueueMicrotask());
}
