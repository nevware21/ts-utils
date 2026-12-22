/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isArray, isArrayLike, isUndefined } from "../helpers/base";
import { arrForEach } from "./forEach";
import { LENGTH } from "../internal/constants";

function _addItems(result: any[], arr: any, d: number): void {
    const arrLen = arr[LENGTH];
    let arrIdx = 0;
    
    while (arrIdx < arrLen) {
        // Like Array.prototype.flat() a hole of a nested array is skipped (rather than added as undefined)
        if (arrIdx in arr) {
            const item = arr[arrIdx];
            if (d >= 1 && isArray(item)) {
                _addItems(result, item, d - 1);
            } else {
                result.push(item);
            }
        }

        arrIdx++;
    }
}

/**
 * The type of the elements of an array which is flattened to a depth, like the native `FlatArray` type (which isn't
 * available with an ES2015 lib), eg. `ArrFlatten<number[][], 1>` is `number` and `ArrFlatten<number[][][], 1>` is
 * `number[]`. Only an array is flattened (like
 * {@link https://nevware21.github.io/ts-utils/typedoc/functions/arrFlatten.html | arrFlatten}), and a depth which
 * isn't a number literal (eg. `Infinity` or a `number` variable) gives the union of the types of every level.
 * @since 0.21.0
 * @group Array
 * @group ArrayLike
 * @typeParam A - The type of the array
 * @typeParam D - The depth to flatten the array to, a depth of 0 returns the type of its elements
 * @example
 * ```ts
 * interface Line { amount: number }
 * type Lines = ArrFlatten<Line[][], 1>;          // Line[]
 * type Numbers = ArrFlatten<number[][][], 2>;    // number
 * ```
 */
export type ArrFlatten<A, D extends number> = {
    done: A;
    recur: A extends ReadonlyArray<infer E> ? ArrFlatten<E, [-1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9][D]> : A;
}[D extends -1 ? "done" : "recur"];

/**
 * The arrFlatten() method returns a new array with all sub-array elements flattened
 * up to the specified depth (default 1).
 *
 * Use this helper when the input already contains nested arrays and you only need to
 * control how deeply to flatten. Flattening is depth-based and only applies to values
 * that are arrays; non-array values are copied into the output unchanged.
 *
 * For map-then-flatten workflows, use `arrFlatMap()` which always flattens mapped
 * results by exactly one level.
 *
 * Like the native function, the type of the result is the type of the elements which are left after the arrays are
 * flattened to the depth (see {@link ArrFlatten}), eg. flattening a `Line[][]` returns a `Line[]`. A depth which
 * isn't a number literal (eg. `Infinity`) gives the union of the types of every level.
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @typeParam A - The type of the array or array-like object
 * @typeParam D - The depth, defaults to 1
 * @param theArray - The array or array-like object to flatten
 * @param depth - The flattening depth, defaults to 1. Use Infinity for complete flattening
 * @returns A new flattened array
 * @example
 * ```ts
 * arrFlatten([1, [2, 3], [4, [5, 6]]]);           // [1, 2, 3, 4, [5, 6]]
 * arrFlatten([1, [2, 3], [4, [5, 6]]], 2);        // [1, 2, 3, 4, 5, 6]
 * arrFlatten([1, [2, 3], [4, [5, 6]]], Infinity); // [1, 2, 3, 4, 5, 6]
 * arrFlatten([1, 2, 3]);                          // [1, 2, 3]
 * arrFlatten([]);                                 // []
 *
 * // With array-like objects
 * arrFlatten({ length: 2, 0: 1, 1: [2, 3] });     // [1, 2, 3]
 *
 * interface Line { amount: number }
 * const lines = arrFlatten([[{ amount: 1 }], [{ amount: 2 }]] as Line[][]);   // Line[]
 * ```
 */
export function arrFlatten<A extends ArrayLike<any>, D extends number = 1>(theArray: A | null | undefined, depth?: D): ArrFlatten<A[number][], D>[];

/**
 * The arrFlatten() method returns a new array with all sub-array elements flattened up to the specified depth
 * (default 1), this is the signature of earlier versions, which returns an `any[]`, so code which passes the element
 * type, eg. `arrFlatten<string>(values)`, still compiles.
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of array elements
 * @param theArray - The array or array-like object to flatten
 * @param depth - The flattening depth, defaults to 1. Use Infinity for complete flattening
 * @returns A new flattened array
 * @example
 * ```ts
 * const values: string[] = arrFlatten<string>([["a"], ["b"]]);  // ["a", "b"]
 * ```
 */
export function arrFlatten<T>(theArray: ArrayLike<T | any[]> | null | undefined, depth?: number): any[];
/*#__NO_SIDE_EFFECTS__*/
export function arrFlatten<T>(theArray: ArrayLike<T | any[]> | null | undefined, depth?: number): any[] {
    if (isArrayLike(theArray)) {
        const result: any[] = [];
        const d = isUndefined(depth) ? 1 : depth;

        // A level is only flattened while at least 1 level is left, so (like Array.prototype.flat() converting the depth
        // to an integer) a fraction is truncated (eg. 1.5 flattens 1 level) and NaN flattens nothing
        arrForEach(theArray, (item) => {
            if (d >= 1 && isArray(item)) {
                _addItems(result, item, d - 1);
            } else {
                result.push(item);
            }
        });

        return result;
    }

    return [];
}
