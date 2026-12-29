/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnApply } from "../funcs/funcs";
import { _GlobalTestHooks, _getGlobalConfig } from "../internal/global";
import { _defineProp, _ePropFlags } from "../object/define";
import { getDeferred } from "./cache";
import { ICachedValue, ILazyValue } from "./types";

/**
 * @internal
 * Internal flag which is set by the public {@link setBypassLazyCache}, should not be externally exported
 */
export let _globalLazyTestHooks: ICachedValue<_GlobalTestHooks> = (/*#__PURE__*/getDeferred(_getGlobalConfig));

/**
 * Create and return an readonly {@link ILazyValue} instance which will cache and return the value returned
 * by the callback function. The callback function will only be called once, multiple access of the value
 * does not cause re-execution of the callback as the result from the first call is cached internally.
 * @since 0.4.5
 * @group Lazy
 * @param cb - The callback function to fetch the value to be lazily evaluated and cached
 * @param argArray - Optional array of arguments to be passed to the callback function (since 0.12.3)
 * @returns A new readonly {@link ILazyValue} instance which wraps the callback and will be used to cache
 * the result of the callback
 * @example
 * ```ts
 * // This does not cause the evaluation to occur
 * let cachedValue = getLazy(() =&gt; callSomeExpensiveFunction());
 * let theValue;
 *
 * // With arguments - the argument types are inferred from the callback
 * let cachedValueWithArgs = getLazy(
 *   (id: number, name: string) =&gt; callSomeExpensiveFunction(id, name),
 *   [123, "test"]
 * );
 *
 * // Just checking if there is an object still does not cause the evaluation
 * if (cachedValue) {
 *     // This will cause the evaluation to occur and the result will be cached
 *     theValue = cachedValue.v;
 * }
 *
 * // Accessing the value again will not cause the re-evaluation to occur, it will just return the same
 * // result value again.
 * theValue === cachedValue.v;  // true
 *
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function getLazy<T, F extends (...args: any[]) => T = (...args: any[]) => T>(cb: F | ((...args: Parameters<F>) => T), argArray?: Parameters<F>): ILazyValue<T> {
    let lazyValue = { } as ILazyValue<T>;
    lazyValue.b = _globalLazyTestHooks.v.lzy;

    return _defineProp(lazyValue, "v", () => {
        let result = fnApply(cb, null, argArray);
        if (!_globalLazyTestHooks.v.lzy) {
            // Just replace the value
            _defineProp(lazyValue, "v", result);
        }

        lazyValue.b = _globalLazyTestHooks.v.lzy;

        return result;
    }, _ePropFlags.Getter | _ePropFlags.Configurable);
}

/**
 * Test Hook function used to cause the internal caching of objects to be bypassed, it is **only for testing** (eg. while
 * a test replaces a global or uses fake timers) and should **never** be used in production. It also affects
 * the other copies of this library on the same page (or in the same process), and each cached global is looked up again
 * every time it is used, which has an additional performance impact.
 *
 * In production, when a global was replaced refresh its cached value by passing `false` as the `useCached` argument of
 * the function which returns it, eg. {@link getProcess | getProcess(false)} or {@link getNavigator | getNavigator(false)}.
 *
 * A value (eg. of {@link getNavigator} or a lazy value) which is read while the bypass is enabled isn't cached, so once it
 * is disabled the value which was cached before it is used again, or it is read again (and then cached) without one.
 * This is also the case when `false` is passed as the `useCached` argument, so to replace a cached global call its
 * function with `false` while the bypass is disabled.
 * @group Lazy
 * @since 0.5.0
 * @param newValue - When `true` will cause all new lazy implementations and the cached globals to bypass the cached
 * lookup (a lazy value which was already evaluated keeps its value), tests should always set it back to `false` once they
 * are finished.
 */
export function setBypassLazyCache(newValue: boolean) {
    _globalLazyTestHooks.v.lzy = newValue;
}

/**
 * Create and return a writable {@link ILazyValue} instance which will cache and return the value returned
 * by the callback function. The callback function will only be called once, multiple access of the value
 * does not cause re-execution of the callback as the result from the first call is cached internally. The
 * value may be set as many times as required, if the callback has not been called when you set the value
 * it will never get called.
 * @since 0.11.7
 * @group Lazy
 * @param cb - The callback function to fetch the value to be lazily evaluated and cached
 * @param argArray - Optional array of arguments to be passed to the callback function (since 0.12.3)
 * @returns A new writable {@link ILazyValue} instance which wraps the callback and will be used to cache
 * the result of the callback
 * @example
 * ```ts
 * // This does not cause the evaluation to occur
 * let cachedValue = getWritableLazy(() =&gt; callSomeExpensiveFunction());
 * let theValue;
 *
 * // With arguments - the argument types are inferred from the callback
 * let cachedValueWithArgs = getWritableLazy(
 *   (id: number, name: string) =&gt; callSomeExpensiveFunction(id, name),
 *   [123, "test"]
 * );
 *
 * // Just checking if there is an object still does not cause the evaluation
 * if (cachedValue) {
 *     // This will cause the evaluation to occur and the result will be cached
 *     theValue = cachedValue.v;
 * }
 *
 * // Accessing the value again will not cause the re-evaluation to occur, it will just return the same
 * // result value again.
 * theValue === cachedValue.v;  // true
 *
 * // Setting the value
 * let cachedValue = getWritableLazy(() =&gt; callSomeExpensiveFunction());
 * let theValue = "new Value";
 *
 * // Just checking if there is an object still does not cause the evaluation
 * if (cachedValue) {
 *     // This will set the value to be set explicitly and the callback
 *     // will now never occur and the result will be cached
 *     cachedValue.v = theValue;
 * }
 *
 * // Accessing the value again will cause the previously set value to be returned.
 * theValue === cachedValue.v;  // true
 * ```
 */
export function getWritableLazy<T, F extends (...args: any[]) => T = () => T>(cb: F | ((...args: Parameters<F>) => T), argArray?: Parameters<F>): ILazyValue<T> {
    let lazyValue = { } as ILazyValue<T>;
    lazyValue.b = _globalLazyTestHooks.v.lzy;

    let _setValue = (newValue: T) => {
        // Just replace the value
        _defineProp(lazyValue, "v", newValue, _ePropFlags.Writable);

        if (lazyValue.b) {
            delete lazyValue.b;
        }
    };

    return _defineProp(lazyValue, "v", () => {
        let result = fnApply(cb, null, argArray);
        if (!_globalLazyTestHooks.v.lzy) {
            // Just replace the value
            _setValue(result);
        }

        if (_globalLazyTestHooks.v.lzy && lazyValue.b !== _globalLazyTestHooks.v.lzy) {
            lazyValue.b = _globalLazyTestHooks.v.lzy;
        }

        return result;
    }, _ePropFlags.Getter | _ePropFlags.Configurable, _setValue);
}
