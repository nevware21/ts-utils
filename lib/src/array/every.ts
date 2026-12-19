/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { ArrProto } from "../internal/constants";
import { ArrPredicateCallbackFn, ArrPredicateCallbackFn2 } from "./callbacks";

/**
 * The arrEvery() method is an iterative method. It calls a provided callbackFn function once for
 * each element in an array, until the callbackFn returns a falsy value. If such an element is found,
 * arrEvery() immediately returns false and stops iterating through the array. Otherwise, if callbackFn
 * returns a truthy value for all elements, every() returns true.
 *
 * Like the native function, a type guard `callbackFn` narrows the type of the array. There are four signatures:
 * - An array with a type guard `callbackFn`, eg. `(value): value is string => value !== null` (or one whose type guard
 * TypeScript v5.5+ infers, eg. `(value) => value !== null`), is narrowed to an array of the type `E` where it returns
 * `true`.
 * - A `readonly` array with a type guard `callbackFn` is narrowed to a `readonly` array of the type `E`.
 * - Any other `callbackFn`, or an array like object, returns a `boolean`.
 * - The signature of earlier versions, so code which passes both type arguments, eg. `arrEvery<string, string>(...)`,
 * still compiles.
 * @since 0.8.0
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of array elements
 * @typeParam E - The type which a type guard `callbackFn` narrows the elements to.
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackFn - A function that accepts up to three arguments of type {@link ArrPredicateCallbackFn} or
 * {@link ArrPredicateCallbackFn2}. The predicate function is called for each element in theArray until
 * the predicate returns a value which is coercible to the Boolean value false, or until the end of the array.
 * @param thisArg - A value to use as this when executing callbackFn, like the native function it is `undefined` when not provided.
 * @return `true` if the callbackFn returns a `truthy` value for every array elements. Otherwise `false`.
 * @example
 * ```ts
 * function isBigEnough<T>(element: T, index: number, array: T[]) {
 *   return element >= 10;
 * }
 *
 * arrEvery([12, 5, 8, 130, 44], isBigEnough);   // false
 * arrEvery([12, 54, 18, 130, 44], isBigEnough); // true
 *
 * const isSubset = <T>(array1: T[], array2: T[]) => arrEvery(array2, (element) => arrIncludes(array1, element));
 *
 * isSubset([1, 2, 3, 4, 5, 6, 7], [5, 7, 6]);  // true
 * isSubset([1, 2, 3, 4, 5, 6, 7], [5, 8, 7]);  // false
 *
 * arrEvery([1, , 3], (x) => x !== undefined);  // true
 * arrEvery([2, , 2], (x) => x === 2);          // true
 *
 * // Array Like combinations
 * isSubset([1, 2, 3, 4, 5, 6, 7], { length: 3, 0: 5, 1: 7, 2: 6}); // true
 * isSubset([1, 2, 3, 4, 5, 6, 7], { length: 3, 0: 5, 1: 8, 2: 7}); // false
 *
 * isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, [ 5, 7, 6 ]); // true
 * isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, [5, 8, 7]); // false
 *
 * isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, { length: 3, 0: 5, 1: 7, 2: 6}); // true
 * isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, { length: 3, 0: 5, 1: 8, 2: 7}); // false
 *
 * // A type guard callbackFn narrows the array, like the native every()
 * function getNames(values: Array<string | null>): string[] {
 *     return arrEvery(values, (value): value is string => value !== null) ? values : [];
 * }
 * ```
 */
export function arrEvery<T, E extends T>(theArray: T[], callbackFn: ArrPredicateCallbackFn<T, E>, thisArg?: any): theArray is E[];

/**
 * The arrEvery() method tests whether every element of a `readonly` array passes the test implemented by the type
 * guard `callbackFn`, and where it returns `true` narrows the array to a `readonly` array of the type `E`.
 * @group Array
 * @typeParam T - Identifies the base type of array elements
 * @typeParam E - The type which the type guard `callbackFn` narrows the elements to.
 * @param theArray - The `readonly` array of elements to be searched.
 * @param callbackFn - A type guard function that accepts up to three arguments of type {@link ArrPredicateCallbackFn}.
 * @param thisArg - A value to use as this when executing callbackFn, like the native function it is `undefined` when not provided.
 * @return `true` if the callbackFn returns `true` for every array elements. Otherwise `false`.
 */
export function arrEvery<T, E extends T>(theArray: readonly T[], callbackFn: ArrPredicateCallbackFn<T, E>, thisArg?: any): theArray is readonly E[];

/**
 * The arrEvery() method tests whether every element of an array or array like object passes the test implemented by
 * the `callbackFn`, this signature is used for any `callbackFn` which isn't a type guard and for an array like object.
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of array elements
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackFn - A function that accepts up to three arguments of type {@link ArrPredicateCallbackFn2}.
 * @param thisArg - A value to use as this when executing callbackFn, like the native function it is `undefined` when not provided.
 * @return `true` if the callbackFn returns a `truthy` value for every array elements. Otherwise `false`.
 */
export function arrEvery<T>(theArray: ArrayLike<T>, callbackFn: ArrPredicateCallbackFn2<T>, thisArg?: any): boolean;

/**
 * The signature of earlier versions of arrEvery(), so code which passes both type arguments, eg.
 * `arrEvery<string, string>(...)`, still compiles.
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of array elements
 * @typeParam E - The type which a type guard `callbackFn` narrows the elements to.
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackFn - A function that accepts up to three arguments of type {@link ArrPredicateCallbackFn} or
 * {@link ArrPredicateCallbackFn2}.
 * @param thisArg - A value to use as this when executing callbackFn, like the native function it is `undefined` when not provided.
 * @return `true` if the callbackFn returns a `truthy` value for every array elements. Otherwise `false`.
 */
export function arrEvery<T, E extends T>(theArray: ArrayLike<T>, callbackFn: ArrPredicateCallbackFn<T, E> | ArrPredicateCallbackFn2<T>, thisArg?: any): boolean;
export function arrEvery(theArray: any, callbackFn: any, thisArg?: any): boolean {
    // Like arrMap(), the value's own every() (called as a method of the value) or Array.prototype.every
    return theArray && theArray["every"] ? theArray["every"](callbackFn, thisArg) : fnCall(ArrProto["every"], theArray, callbackFn, thisArg);
}

/**
 * The arrFilter() method creates a shallow copy of a portion of a given array, filtered down to just the elements
 * from the given array that pass the test implemented by the provided function.
 *
 * The filter() method is an iterative method. It calls a provided callbackFn function once for each element in an
 * array, and constructs a new array of all the values for which callbackFn returns a truthy value. Array elements
 * which do not pass the callbackFn test are not included in the new array.
 *
 * `callbackFn` is invoked only for array indexes which have assigned values. It is not invoked for empty slots in
 * sparse arrays.
 *
 * The arrFilter() method is a copying method. It does not alter this but instead returns a shallow copy that contains
 * the same elements as the ones from the original array (with some filtered out). However, the function provided as
 * callbackFn can mutate the array. Note, however, that the length of the array is saved before the first invocation
 * of callbackFn. Therefore:
 * - `callbackFn` will not visit any elements added beyond the array's initial length when the call to arrFilter()
 * began.
 * - Changes to already-visited indexes do not cause callbackFn to be invoked on them again.
 * - If an existing, yet-unvisited element of the array is changed by callbackFn, its value passed to the `callbackFn`
 * will be the value at the time that element gets visited. Deleted elements are not visited.
 *
 * Like the native function, a type guard `callbackFn` narrows the type of the result. There are three signatures:
 * - A type guard `callbackFn`, eg. `(value): value is string => value !== null` (or one whose type guard TypeScript
 * v5.5+ infers, eg. `(value) => value !== null`), returns an array of the narrowed type `E`.
 * - Any other `callbackFn` returns an array of the element type `T`.
 * - The signature of earlier versions, so code which passes both type arguments, eg. `arrFilter<string, string>(...)`,
 * still compiles.
 * @function
 * @since 0.8.0
 * @group Array
 * @group ArrayLike
 * @typeParam T - Identifies the base type of the elements.
 * @typeParam E - The type which a type guard `callbackFn` narrows the elements to.
 * @param theArray - The array or array like object of elements to be searched.
 * @param callbackFn - A function that accepts up to three arguments of type {@link ArrPredicateCallbackFn} or
 * {@link ArrPredicateCallbackFn2}. The predicate function is called for each element in theArray (like the native
 * function an empty slot is skipped), and each element for which it returns a value which is coercible to the
 * Boolean value true is included in the result.
 * @param thisArg - A value to use as this when executing callbackFn, like the native function it is `undefined` when not provided.
 * @return A shallow copy of a portion of the given array, filtered down to just the elements from the given
 * array that pass the test implemented by the provided function. If no elements pass the test, an empty array
 * will be returned.
 * @example
 * ```ts
 * function isBigEnough<T>(value: T) {
 *   return value >= 10;
 * }
 *
 * const filtered = arrFilter([12, 5, 8, 130, 44], isBigEnough);
 * // filtered is [12, 130, 44]
 *
 * const arrayLikeFiltered = arrFilter({ length: 5, 0: 12, 1: 5, 2: 8, 3: 130, 4: 44}, isBigEnough);
 * // arrayLikeFiltered is [12, 130, 44]
 *
 * const array = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
 *
 * function isPrime(num) {
 *   for (let i = 2; num > i; i++) {
 *     if (num % i === 0) {
 *       return false;
 *     }
 *   }
 *   return num > 1;
 * }
 *
 * console.log(arrFilter(array, isPrime)); // [2, 3, 5, 7, 11, 13]
 * ```
 */
export const arrFilter: {
    <T, E extends T>(theArray: ArrayLike<T>, callbackFn: ArrPredicateCallbackFn<T, E>, thisArg?: any): E[];
    <T>(theArray: ArrayLike<T>, callbackFn: ArrPredicateCallbackFn2<T>, thisArg?: any): T[];
    <T, E extends T>(theArray: ArrayLike<T>, callbackFn: ArrPredicateCallbackFn<T, E> | ArrPredicateCallbackFn2<T>, thisArg?: any): T[] | E[];
} = function (theArray: any, callbackFn: any, thisArg?: any): any {
    // Like arrMap(), the value's own filter() (called as a method of the value) or Array.prototype.filter
    return theArray && theArray["filter"] ? theArray["filter"](callbackFn, thisArg) : fnCall(ArrProto["filter"], theArray, callbackFn, thisArg);
};
