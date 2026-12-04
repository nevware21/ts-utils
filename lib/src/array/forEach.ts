/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isStrictNullOrUndefined } from "../helpers/base";
import { _toLength } from "../helpers/length";
import { ObjClass } from "../internal/constants";
import { fnCall } from "../funcs/funcs";
import { STOP_ITERATION } from "../helpers/stop_iteration";

/**
 * Calls the provided `callbackFn` function once for each element in an array in ascending index order. It is not invoked for index properties
 * that have been deleted or are uninitialized.
 *
 * **Returning {@link STOP_ITERATION} (-1) stops the iteration**, unlike the native forEach() which ignores the value returned by the callback.
 * Any other returned value is ignored.
 *
 * There are two signatures, both accept any callback:
 * - The callback returns nothing or {@link STOP_ITERATION}, eg. `(item) => { if (item === "stop") { return STOP_ITERATION; } }`.
 * - The callback returns any other value, which is ignored like the native forEach(), eg. `(item) => map.set(item.key, item)`.
 *
 * The range (number of elements) processed by arrForEach() is set before the first call to the `callbackFn`. Any elements added beyond the range
 * or elements which as assigned to indexes already processed will not be visited by the `callbackFn`. Like the native forEach() the length of an
 * array like object is converted to an integer from 0 to 2^53 - 1, so a NaN or negative length is 0 and a fraction is truncated.
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the element type of the array
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackfn - A `synchronous` function that accepts up to three arguments. arrForEach calls the callbackfn function one time for each element in the array,
 * until it returns {@link STOP_ITERATION} (-1) or there are no more elements.
 * @param thisArg - An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the array will be used as the this value.
 * @remarks
 * arrForEach expects a `synchronous` function.
 * arrForEach does not wait for promises. Make sure you are aware of the implications while using promises (or async functions) as forEach callback,
 * TypeScript does not report an async callback as an error.
 *
 * When replacing a native forEach(), check any callback which returns a value that could be -1, eg. `(x) => list.indexOf(x)` stops at the first
 * value which is not in the list. Use a function body without a return to always visit every element, eg. `(x) => { list.indexOf(x); }`.
 * @example
 * ```ts
 * const items = ['item1', 'item2', 'item3'];
 * const copyItems = [];
 *
 * // before using for loop
 * for (let i = 0; i < items.length; i++) {
 *   copyItems.push(items[i]);
 * }
 *
 * // before using forEach()
 * items.forEach((item) => {
 *   copyItems.push(item);
 * });
 *
 * // after
 * arrForEach(items, (item) => {
 *   copyItems.push(item);
 *   // May return STOP_ITERATION (or -1) to stop the iteration
 * });
 *
 * // Stop at the first item which is "item2"
 * arrForEach(items, (item) => {
 *   if (item === "item2") {
 *     return STOP_ITERATION;
 *   }
 *
 *   copyItems.push(item);
 * });
 *
 * // Also supports input as an array like object
 * const items = { length: 3, 0: 'item1', 1: 'item2', 2: 'item3' };
 * ```
 */
export function arrForEach<T = any>(theArray: ArrayLike<T>, callbackfn: (value: T, index: number, array: T[]) => void | typeof STOP_ITERATION, thisArg?: any): void;

/**
 * Calls the provided `callbackFn` function once for each element in an array in ascending index order, this signature is for a
 * callback which returns another value, which is ignored (like the native forEach()) unless it is {@link STOP_ITERATION} (-1).
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the element type of the array
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackfn - A `synchronous` function that accepts up to three arguments, its returned value is ignored unless it is
 * {@link STOP_ITERATION} (-1), which stops the iteration.
 * @param thisArg - An object to which the this keyword can refer in the callbackfn function. If thisArg is omitted, null or undefined
 * the array will be used as the this value.
 * @example
 * ```ts
 * const byKey = new Map<string, { key: string }>();
 * arrForEach([{ key: "a" }, { key: "b" }], (item) => byKey.set(item.key, item));
 * ```
 */
export function arrForEach<T = any>(theArray: ArrayLike<T>, callbackfn: (value: T, index: number, array: T[]) => void, thisArg?: any): void;
export function arrForEach<T = any, A extends ArrayLike<T> = ArrayLike<T>>(theArray: A, callbackfn: (value: T, index: number, array: A) => void | number, thisArg?: any): void {
    if (theArray) {
        const len = _toLength(theArray);
        // The "in" operator throws for a primitive (eg. a string, which is ArrayLike), so use its object form (an object is
        // returned as-is)
        const theObj: any = ObjClass(theArray);
        for (let idx = 0; idx < len; idx++) {
            if (idx in theObj) {
                if (fnCall(callbackfn, isStrictNullOrUndefined(thisArg) ? theArray as any : thisArg, theArray[idx], idx, theArray) === STOP_ITERATION) {
                    break;
                }
            }
        }
    }
}
