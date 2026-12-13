/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { _toLength } from "../helpers/length";
import { ArrProto } from "../internal/constants";
import { _throwIfNullOrUndefined } from "../internal/throwIf";
import { _unwrapFunctionWithPoly } from "../internal/unwrapFunction";
import { _createBuiltinIter } from "../internal/builtin_iter";

/**
 * Returns an iterator over all numeric keys from `0` to `length - 1`.
 *
 * This uses `Array.prototype.keys()` when available and falls back to `polyArrKeys()`.
 * Unlike {@link arrIndexKeys}, this always iterates all index positions, including holes.
 * @since 0.14.0
 * @function
 * @group Array
 * @group ArrayLike
 * @group Iterator
 * @param value - The array-like value to get key iterator for.
 * @returns An iterable iterator of numeric index keys.
 * @example
 * ```ts
 * arrFrom(arrKeys(["a", "b", "c"]));
 * // [0, 1, 2]
 *
 * const sparse: any[] = [];
 * sparse[2] = "c";
 * arrFrom(arrKeys(sparse));
 * // [0, 1, 2]
 * ```
 */
export const arrKeys: <T = any>(value: ArrayLike<T>) => IterableIterator<number> = (/*#__PURE__*/_unwrapFunctionWithPoly("keys", ArrProto as any
    //#if ES_VERSION < 2015
    , polyArrKeys
    //#endif
) as any);

/**
 * Polyfill implementation of `Array.prototype.keys()` for array-like values.
 * @since 0.14.0
 * @group Array
 * @group ArrayLike
 * @group Iterator
 * @group Polyfill
 * @param value - The array-like value to get key iterator for.
 * @returns An iterable iterator of numeric index keys.
 * @example
 * ```ts
 * arrFrom(polyArrKeys(["a", "b", "c"]));
 * // [0, 1, 2]
 *
 * arrFrom(polyArrKeys({ length: 3, 0: "a", 2: "c" }));
 * // [0, 1, 2]
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function polyArrKeys<T = any>(value: ArrayLike<T>): IterableIterator<number> {
    _throwIfNullOrUndefined(value);

    let idx = -1;

    // Like the native Array Iterator (see _createBuiltinIter())
    return _createBuiltinIter<number>("Array Iterator", {
        n: function() {
            // Like the native array iterator the length is read (and converted) by each next() until the iterator is
            // done (so it sees the array grow or shrink), and the index is read before the length and only moves once
            // the length has been read (so a length getter which calls next() doesn't change the key this returns)
            let index = idx + 1;
            let isDone = index >= _toLength(value);
            if (!isDone) {
                this.v = idx = index;
            }

            return isDone;
        }
    });
}
