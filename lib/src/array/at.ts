/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { ArrProto, UNDEF_VALUE } from "../internal/constants";
import { _toInt, _toLength } from "../helpers/length";
import { _toObject } from "../internal/throwIf";

/**
 * The arrAt() method takes an integer value and returns the item at that index, allowing for
 * positive and negative integers. Negative integers count back from the last item in the array.
 * This is an ES2022 feature with polyfill support for older environments.
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the type of array elements
 * @param theArray - The array or array-like object to get element from
 * @param index - The index of the element to return. Negative index counts from the end
 * @returns The element at the specified index, or undefined if index is out of range
 * @throws TypeError if `theArray` is `null` or `undefined`
 * @example
 * ```ts
 * arrAt([1, 2, 3, 4, 5], 0);      // 1
 * arrAt([1, 2, 3, 4, 5], 2);      // 3
 * arrAt([1, 2, 3, 4, 5], -1);     // 5
 * arrAt([1, 2, 3, 4, 5], -2);     // 4
 * arrAt([1, 2, 3], 10);           // undefined
 * arrAt([1, 2, 3], -10);          // undefined
 *
 * // Array-like objects
 * arrAt({ length: 3, 0: "a", 1: "b", 2: "c" }, -1);  // "c"
 * ```
 */
export function arrAt<T>(theArray: ArrayLike<T>, index: number): T | undefined {
    // Like arrMap(), the value's own at() or Array.prototype.at, but the value's own at() is called directly, as V8 only
    // inlines at() for a direct call, which is then ~7-10x faster than with fnCall (the other functions are as fast)
    if (theArray && (theArray as any)["at"]) {
        return (theArray as any)["at"](index);
    }

    let fn = (ArrProto as any)["at"];

    //#if ES_VERSION < 2022
    // The polyfill on a runtime without Array.prototype.at (ES2022)
    if (!fn) {
        return polyArrAt(theArray, index);
    }
    //#endif

    return fnCall(fn, theArray, index);
}

/**
 * Polyfill implementation of Array.at() for environments that don't support it.
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @group Polyfill
 * @typeParam T - Identifies the type of array elements
 * @param theArray - The array or array-like object to get element from
 * @param index - The index of the element to return
 * @returns The element at the specified index, or undefined if out of range
 * @throws TypeError if `theArray` is `null` or `undefined`
 */
/*#__NO_SIDE_EFFECTS__*/
export function polyArrAt<T>(theArray: ArrayLike<T>, index: number): T | undefined {
    // Like the native function the value is converted to an object (null and undefined throw a TypeError), its length is
    // converted (eg. a string length, so a value without a length, eg. a number, has no elements), and then the index (an
    // integer, NaN is 0, and a negative index counts back from the end)
    let theObj = _toObject(theArray);
    let len = _toLength(theObj);
    // The index isn't reassigned, as a minifier can merge the two returns below and Rollup can then take a reassigned
    // index as its first value (eg. -1 for a library copy whose calls all pass -1) (#724)
    let num = _toInt(index);
    let idx = num < 0 ? num + len : num;

    if (idx >= 0 && idx < len) {
        return theObj[idx];
    }

    return UNDEF_VALUE;
}
