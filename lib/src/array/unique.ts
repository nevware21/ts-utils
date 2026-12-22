/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isArrayLike } from "../helpers/base";
import { _createSeenSet } from "../internal/identity_map";
import { arrForEach } from "./forEach";

/**
 * The arrUnique() method returns a new array with duplicate elements removed.
 * Uses the SameValueZero comparison (like strict equality `===`, except that `NaN` is equal to `NaN`) and maintains
 * insertion order.
 *
 * Like {@link https://nevware21.github.io/ts-utils/typedoc/functions/arrForEach.html | arrForEach} an empty slot of a
 * sparse array (or a missing index of an array-like) is skipped, so it isn't included as `undefined`, eg.
 * `arrUnique([1, , 3])` is `[1, 3]`.
 * @function
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of array elements
 * @param theArray - The array or array-like object to remove duplicates from
 * @returns A new array with duplicate values removed, preserving order of first occurrence
 * @example
 * ```ts
 * arrUnique([1, 2, 2, 3, 1, 4]);           // [1, 2, 3, 4]
 * arrUnique(["a", "b", "a", "c"]);         // ["a", "b", "c"]
 * arrUnique([1, "1", 1, "1"]);             // [1, "1"]
 * arrUnique([]);                           // []
 * arrUnique([1]);                          // [1]
 *
 * // Array-like objects
 * arrUnique({ length: 4, 0: 1, 1: 2, 2: 2, 3: 3 });  // [1, 2, 3]
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function arrUnique<T>(theArray: ArrayLike<T> | null | undefined): T[] {
    if (isArrayLike(theArray)) {
        const result: T[] = [];
        const seen = _createSeenSet();

        arrForEach(theArray, (item) => {
            if (!seen.has(item)) {
                seen.add(item);
                result.push(item);
            }
        });

        return result;
    }

    return [];
}
