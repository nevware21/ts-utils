/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { arrForEach } from "../array/forEach";
import { isStrictNullOrUndefined } from "../helpers/base";
import { _objForEachKey } from "./for_each_key";
import { _objGetOwnPropertySymbols } from "../internal/own_props";
import { isUnsafePropKey } from "./isUnsafePropKey";
import { _objPropertyIsEnumerable } from "./property_is_enumerable";
import { fnCall } from "../funcs/funcs";
import { STOP_ITERATION } from "../helpers/stop_iteration";

/**
 * Calls the provided `callbackFn` once for each own enumerable key (string and symbol) in the
 * supplied value. The callback can stop iteration early by returning {@link STOP_ITERATION} (-1), any other returned value
 * is ignored.
 *
 * This helper works with plain objects, arrays, and functions while safely ignoring
 * `null` and `undefined` values.
 *
 * **Note:** Unlike {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey}, this helper also iterates enumerable symbol keys via
 * `Object.getOwnPropertySymbols`. Use {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html | forEachOwnKeySafe} when iterating untrusted input
 * to filter out unsafe keys like `__proto__`, `constructor`, and `prototype`.
 *
 * If reading a property value throws (for example a getter that throws an exception), the exception is caught and
 * the key is skipped (the `callbackFn` is not called for it), so a single throwing getter does not stop the iteration of
 * the remaining keys, and a helper which copies the values (eg. {@link objExtend} or {@link objDeepCopy}) doesn't copy
 * `undefined` for it (replacing an existing value). Since 0.20.0, previously the exception stopped the iteration.
 * @since 0.14.0
 * @group Object
 * @typeParam T - The source type.
 * @param theObject - The object-like value to iterate.
 * @param callbackfn - Invoked for each own enumerable key.
 * @param thisArg - [Optional] The `this` context for the callback. If omitted, `null`, or
 * `undefined`, the iterated object is used as `this`.
 * @example
 * ```ts
 * // Iterates both string and symbol keys
 * const sym = Symbol("id");
 * const obj = { name: "Alice", [sym]: 42 };
 *
 * forEachOwnKey(obj, (key, value) => {
 *     console.log(String(key), value);
 *     // "name" "Alice"
 *     // "Symbol(id)" 42
 * });
 * ```
 * @example
 * ```ts
 * // Stop iteration early by returning STOP_ITERATION (or -1)
 * const obj = { a: 1, b: 2, c: 3 };
 * forEachOwnKey(obj, (key) => {
 *     console.log(key);    // "a", "b"
 *     if (key === "b") {
 *         return STOP_ITERATION;  // stops here
 *     }
 * });
 * ```
 * @example
 * ```ts
 * // Custom this context
 * const obj = { value: 10 };
 * const ctx = { multiplier: 3 };
 * forEachOwnKey(obj, function(key, val) {
 *     console.log((val as number) * this.multiplier); // 30
 * }, ctx);
 * ```
 */
export function forEachOwnKey<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void | typeof STOP_ITERATION, thisArg?: any): void;

/**
 * Calls the provided `callbackFn` once for each own enumerable key (string and symbol) in the supplied value, this signature
 * is for a callback which returns another value, which is ignored unless it is {@link STOP_ITERATION} (-1).
 * @since 0.14.0
 * @group Object
 * @typeParam T - The source type.
 * @param theObject - The object-like value to iterate.
 * @param callbackfn - Invoked for each own enumerable key, its returned value is ignored unless it is {@link STOP_ITERATION} (-1),
 * which stops the iteration.
 * @param thisArg - [Optional] The `this` context for the callback. If omitted, `null`, or
 * `undefined`, the iterated object is used as `this`.
 * @example
 * ```ts
 * const values = new Map<PropertyKey, number>();
 * forEachOwnKey({ a: 1, b: 2 }, (key, value) => values.set(key, value));
 * ```
 */
export function forEachOwnKey<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void, thisArg?: any): void;
export function forEachOwnKey<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void | number, thisArg?: any): void {
    if (!isStrictNullOrUndefined(theObject)) {
        // Resolve the `this` value once, reusing the thisArg variable to keep the minified output small
        thisArg = isStrictNullOrUndefined(thisArg) ? theObject : thisArg;
        if (_objForEachKey(theObject, callbackfn, thisArg) !== STOP_ITERATION) {
            arrForEach(_objGetOwnPropertySymbols(theObject), (key) => {
                if (_objPropertyIsEnumerable(theObject, key)) {
                    let value: any;
                    try {
                        value = theObject[key as keyof T];
                    } catch (e) {
                        // A throwing getter, so the key is skipped
                        return;
                    }

                    // arrForEach stops when STOP_ITERATION (-1) is returned
                    return fnCall(callbackfn, thisArg, key, value);
                }
            });
        }
    }
}

/**
 * Calls the provided `callbackFn` once for each own enumerable key (string and symbol) in the
 * supplied value, skipping keys that are considered unsafe (`__proto__`, `constructor`,
 * `prototype`). The callback can stop iteration early by returning {@link STOP_ITERATION} (-1), any other returned value is
 * ignored.
 *
 * This helper wraps {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey} with extra key filtering for safer assignment flows.
 * Use this instead of {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey} whenever keys come from untrusted input (e.g.
 * user-supplied objects, parsed JSON).
 *
 * As with {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey}, if reading a property value throws (for example a throwing getter)
 * the key is skipped and the iteration continues.
 * @since 0.14.0
 * @group Object
 * @typeParam T - The source type.
 * @param theObject - The object-like value to iterate.
 * @param callbackfn - Invoked for each safe own enumerable key.
 * @param thisArg - [Optional] The `this` context for the callback. If omitted, `null`, or
 * `undefined`, the iterated object is used as `this`.
 * @example
 * ```ts
 * // Safely copy properties from an untrusted source
 * function safeMerge<T extends object>(target: T, source: any): T {
 *     forEachOwnKeySafe(source, (key, value) => {
 *         (target as any)[key] = value;
 *     });
 *     return target;
 * }
 *
 * // Note: use Object.defineProperty so "__proto__" is a real own enumerable
 * // property rather than being treated as prototype syntax by the JS engine.
 * const src: any = { name: "Alice" };
 * Object.defineProperty(src, "__proto__", { value: "attack", enumerable: true, configurable: true, writable: true });
 * const result = safeMerge({}, src);
 * // result.name === "Alice"  (__proto__ was silently skipped)
 * ```
 * @example
 * ```ts
 * // Symbol keys are included but unsafe string keys are filtered
 * const sym = Symbol("safe");
 * // Note: use Object.defineProperty so "__proto__" is a real own enumerable
 * // property rather than being treated as prototype syntax by the JS engine.
 * const obj: any = { a: 1, [sym]: "ok" };
 * Object.defineProperty(obj, "__proto__", { value: "bad", enumerable: true, configurable: true, writable: true });
 *
 * forEachOwnKeySafe(obj, (key, value) => {
 *     console.log(String(key), value);
 *     // "a" 1
 *     // "Symbol(safe)" "ok"
 *     // "__proto__" is never visited
 * });
 * ```
 * @example
 * ```ts
 * // Stop iteration early by returning STOP_ITERATION (or -1)
 * const obj = { a: 1, b: 2, c: 3 };
 * forEachOwnKeySafe(obj, (key) => {
 *     console.log(key);    // "a", "b"
 *     if (key === "b") {
 *         return STOP_ITERATION;  // stops here
 *     }
 * });
 * ```
 */
export function forEachOwnKeySafe<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void | typeof STOP_ITERATION, thisArg?: any): void;

/**
 * Calls the provided `callbackFn` once for each own enumerable key (string and symbol) in the supplied value, skipping keys
 * that are considered unsafe (`__proto__`, `constructor`, `prototype`), this signature is for a callback which returns another
 * value, which is ignored unless it is {@link STOP_ITERATION} (-1).
 * @since 0.14.0
 * @group Object
 * @typeParam T - The source type.
 * @param theObject - The object-like value to iterate.
 * @param callbackfn - Invoked for each safe own enumerable key, its returned value is ignored unless it is {@link STOP_ITERATION} (-1),
 * which stops the iteration.
 * @param thisArg - [Optional] The `this` context for the callback. If omitted, `null`, or
 * `undefined`, the iterated object is used as `this`.
 * @example
 * ```ts
 * const values = new Map<PropertyKey, number>();
 * forEachOwnKeySafe({ a: 1, b: 2 }, (key, value) => values.set(key, value));
 * ```
 */
export function forEachOwnKeySafe<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void, thisArg?: any): void;
export function forEachOwnKeySafe<T>(theObject: T, callbackfn: (key: PropertyKey, value: T[keyof T]) => void | number, thisArg?: any): void {
    // Resolve the `this` value once (not per key), passing it directly rather than via the wrapper's own `this`
    // as that would box primitive values (e.g. 0, "", false) when running in non-strict mode
    thisArg = isStrictNullOrUndefined(thisArg) ? theObject : thisArg;
    forEachOwnKey(theObject, (key, value) => {
        if (!isUnsafePropKey(key)) {
            return fnCall(callbackfn, thisArg, key, value);
        }
    });
}
