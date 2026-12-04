/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isFunction, isObject, isStrictNullOrUndefined } from "../helpers/base";
import { objHasOwn } from "./has_own";
import { isUnsafePropKey } from "./isUnsafePropKey";
import { fnCall } from "../funcs/funcs";
import { STOP_ITERATION } from "../helpers/stop_iteration";

/**
 * @internal
 * @ignore
 * Shared implementation for {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey} and {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey}, iterates the own enumerable
 * string keys of the object via a for...in loop. Each value is read inline within a try/catch (rather than
 * via a helper function call per key) so that the key of a throwing getter is skipped instead of aborting the
 * iteration (rather than passing `undefined`, which a helper like objExtend would copy), while exceptions thrown by
 * the callback still propagate.
 * @param theObject - The object to iterate over
 * @param callbackfn - The callback to call for each key, returning -1 stops the iteration
 * @param ctx - The already resolved `this` value to use when calling the callback (undefined when it isn't passed,
 * eg. for an arrow function)
 * @returns -1 if the callback requested the iteration to stop, otherwise undefined
 */
export function _objForEachKey<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void | number, ctx?: any): number | void {
    for (const prop in theObject) {
        if (objHasOwn(theObject, prop)) {
            let value: any;
            try {
                value = theObject[prop as keyof T];
            } catch (e) {
                // A throwing getter, so the key is skipped
                continue;
            }

            if (fnCall(callbackfn, ctx, prop, value) === STOP_ITERATION) {
                return STOP_ITERATION;
            }
        }
    }
}

/**
 * Calls the provided `callbackFn` function once for each key in an object. This is equivalent to `arrForEach(Object.keys(theObject), callbackFn)` or
 * if not using the array helper `Object.keys(theObject).forEach(callbackFn)` except that this helper avoids creating a temporary array of the object
 * keys before iterating over them and like the `arrForEach` helper you CAN stop or break the iteration by returning {@link STOP_ITERATION} (-1)
 * from the `callbackFn` function, any other returned value is ignored.
 * As the keys are not read first, a key which is deleted by the `callbackFn` before it is reached is not visited (rather
 * than being visited with an `undefined` value), and (like for...in) whether a key added by the `callbackFn` is visited
 * depends on the runtime.
 *
 * **Note:** This helper only iterates string (and numeric) keys (via for...in loop) and does NOT include enumerable symbol keys.
 * If you need to iterate all keys including symbol, use {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey} or {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html | forEachOwnKeySafe} instead.
 *
 * If reading a property value throws (for example a getter that throws an exception), the exception is caught and
 * the key is skipped (the `callbackFn` is not called for it), so a single throwing getter does not stop the iteration of
 * the remaining keys, and a helper which copies the values (eg. {@link objExtend} or {@link objDeepCopy}) doesn't copy
 * `undefined` for it (replacing an existing value). Since 0.20.0, previously the exception stopped the iteration.
 *
 * Caution: this helper does not filter unsafe keys like `__proto__`, `constructor`, or `prototype`.
 * If your callback uses the returned key to assign directly to another object (for example
 * `target[key] = value`), validate keys first (for example with {@link isUnsafePropKey}) or
 * use {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKeySafe.html | objForEachKeySafe} when iterating untrusted input.
 * @group Object
 * @typeParam T - The object type
 * @param theObject - The object to iterate over
 * @param callbackfn - A function that accepts up to two arguments, the key name and the current value of the property represented by the key.
 * @param thisArg - [Optional] An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the object will be used as the this value.
 * @example
 * ```ts
 * // Basic iteration - only string keys
 * const obj = { name: "Alice", age: 30 };
 * objForEachKey(obj, (key, value) => {
 *     console.log(key, value);  // name Alice, age 30
 * });
 * ```
 * @example
 * ```ts
 * // Unsafe keys warning - use objForEachKeySafe for untrusted input
 * // Note: use Object.defineProperty (not an object literal) so "__proto__" is
 * // created as a normal own enumerable property rather than being treated
 * // specially by the JS engine.
 * const untrustedObj: any = { name: "Bob" };
 * Object.defineProperty(untrustedObj, "__proto__", { value: "attack", enumerable: true, configurable: true, writable: true });
 * objForEachKey(untrustedObj, (key, value) => {
 *     console.log(key, value);  // name Bob, __proto__ attack (UNSAFE!)
 * });
 *
 * // Safe iteration with objForEachKeySafe
 * objForEachKeySafe(untrustedObj, (key, value) => {
 *     console.log(key, value);  // name Bob (unsafe keys filtered)
 * });
 * ```
 * @example
 * ```ts
 * // A throwing getter does not stop the iteration
 * const obj = { a: 1, get b(): number { throw new Error("fail"); }, c: 3 };
 * objForEachKey(obj, (key, value) => {
 *     console.log(key, value);  // a 1, c 3 (b is skipped)
 * });
 * ```
 * @see {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKeySafe.html | objForEachKeySafe} for safe iteration that filters unsafe keys
 * @see {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey} for iteration that includes both string and symbol keys
 * @see {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html | forEachOwnKeySafe} for safe iteration with both string and symbol keys
 */
export function objForEachKey<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void | typeof STOP_ITERATION, thisArg?: any): void;

/**
 * Calls the provided `callbackFn` function once for each key in an object, this signature is for a callback which returns
 * another value, which is ignored unless it is {@link STOP_ITERATION} (-1).
 * @group Object
 * @typeParam T - The object type
 * @param theObject - The object to iterate over
 * @param callbackfn - A function that accepts up to two arguments, the key name and the current value of the property represented
 * by the key, its returned value is ignored unless it is {@link STOP_ITERATION} (-1), which stops the iteration.
 * @param thisArg - [Optional] An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the object will be used as the this value.
 * @example
 * ```ts
 * const values = new Map<string, number>();
 * objForEachKey({ a: 1, b: 2 }, (key, value) => values.set(key, value));
 * ```
 */
export function objForEachKey<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void, thisArg?: any): void;
export function objForEachKey<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void | number, thisArg?: any): void {
    if (theObject && (isObject(theObject) || isFunction(theObject))) {
        _objForEachKey(theObject, callbackfn, isStrictNullOrUndefined(thisArg) ? theObject : thisArg);
    }
}

/**
 * Calls the provided `callbackFn` function once for each key in an object, filtering out unsafe keys like `__proto__`, `constructor`, and `prototype`.
 * This is a safe wrapper around {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey} that validates keys before passing them to the callback.
 *
 * Like {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey}, this helper iterates only string keys (via for...in loop) and does NOT include enumerable symbol keys.
 * If you need to iterate both string and symbol keys, use {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html | forEachOwnKeySafe} instead.
 *
 * Returning {@link STOP_ITERATION} (-1) from the `callbackFn` stops the iteration, any other returned value is ignored.
 *
 * As with {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey}, if reading a property value throws (for example a throwing getter) the key is skipped
 * and the iteration continues.
 * @group Object
 * @since 0.14.0
 * @typeParam T - The object type
 * @param theObject - The object to iterate over
 * @param callbackfn - A function that accepts up to two arguments, the key name and the current value of the property represented by the key.
 * @param thisArg - [Optional] An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the object will be used as the this value.
 * @example
 * ```ts
 * // Safe iteration - unsafe keys are skipped
 * const untrustedObj: any = { name: "Alice", constructor: {} };
 * Object.defineProperty(untrustedObj, "__proto__", { value: "attack", enumerable: true, configurable: true, writable: true });
 * objForEachKeySafe(untrustedObj, (key, value) => {
 *     console.log(key, value);  // Only prints: name Alice
 * });
 * ```
 * @example
 * ```ts
 * // Difference between objForEachKey variants:
 * const source = { name: "Alice", age: 30, [Symbol.for("id")]: 123 };
 *
 * // objForEachKey - includes unsafe keys if present, no symbol keys
 * objForEachKey(source, (key, value) => {
 *     console.log(key, value);  // name Alice, age 30
 * });
 *
 * // objForEachKeySafe - filters unsafe keys, no symbol keys
 * objForEachKeySafe(source, (key, value) => {
 *     console.log(key, value);  // name Alice, age 30 (same as above since no unsafe keys)
 * });
 *
 * // forEachOwnKeySafe - filters unsafe keys, includes symbol keys
 * forEachOwnKeySafe(source, (key, value) => {
 *     console.log(key, value);  // name Alice, age 30, Symbol(id) 123
 * });
 * ```
 */
export function objForEachKeySafe<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void | typeof STOP_ITERATION, thisArg?: any): void;

/**
 * Calls the provided `callbackFn` function once for each key in an object, filtering out unsafe keys like `__proto__`,
 * `constructor`, and `prototype`, this signature is for a callback which returns another value, which is ignored unless it
 * is {@link STOP_ITERATION} (-1).
 * @group Object
 * @since 0.14.0
 * @typeParam T - The object type
 * @param theObject - The object to iterate over
 * @param callbackfn - A function that accepts up to two arguments, the key name and the current value of the property represented
 * by the key, its returned value is ignored unless it is {@link STOP_ITERATION} (-1), which stops the iteration.
 * @param thisArg - [Optional] An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the object will be used as the this value.
 * @example
 * ```ts
 * const values = new Map<string, number>();
 * objForEachKeySafe({ a: 1, b: 2 }, (key, value) => values.set(key, value));
 * ```
 */
export function objForEachKeySafe<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void, thisArg?: any): void;
export function objForEachKeySafe<T>(theObject: T, callbackfn: (key: string, value: T[keyof T]) => void | number, thisArg?: any): void {
    // Resolve the `this` value once (not per key), passing it directly rather than via the wrapper's own `this`
    // as that would box primitive values (e.g. 0, "", false) when running in non-strict mode
    thisArg = isStrictNullOrUndefined(thisArg) ? theObject : thisArg;
    objForEachKey(theObject, (key: string, value: T[keyof T]) => {
        if (!isUnsafePropKey(key)) {
            return fnCall(callbackfn, thisArg, key, value);
        }
    });
}
