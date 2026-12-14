/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { WritableArrayLike } from "../helpers/arrayLike";
import { ArrProto } from "../internal/constants";

/**
 * The arrReverse() method reverses an array in place and returns the reference to the same array.
 * The first array element becomes the last, and the last array element becomes the first.
 * If you want to reverse an array without modifying the original, use arrSlice() first.
 *
 * As the same array is returned, the result has the type of the array, eg. a `string[]` is returned as a `string[]`.
 * The second signature is the signature of earlier versions, so `arrReverse<string>(values)` still compiles.
 * @function
 * @since 0.14.0
 * @group Array
 * @typeParam A - The type of the array, which is the type of the result
 * @param theArray - The array to reverse
 * @returns The reversed array (same reference as input)
 * @example
 * ```ts
 * const arr1 = [1, 2, 3];
 * arrReverse(arr1);        // [3, 2, 1]
 * // arr1 is now [3, 2, 1]
 *
 * arrReverse(["a", "b", "c"]);  // ["c", "b", "a"]
 * arrReverse([1]);              // [1]
 * arrReverse([]);               // []
 *
 * // Non-mutating usage
 * const original = [1, 2, 3];
 * const reversed = arrReverse(arrSlice(original));
 * // original: [1, 2, 3], reversed: [3, 2, 1]
 * ```
 */
export const arrReverse: {
    <A extends WritableArrayLike<any>>(theArray: A): A;
    <T>(theArray: WritableArrayLike<T>): WritableArrayLike<T>;
} = function (theArray: any): any {
    // Like arrMap(), the value's own reverse() or Array.prototype.reverse
    return fnCall((theArray && theArray["reverse"] ? theArray : ArrProto)["reverse"], theArray);
};
