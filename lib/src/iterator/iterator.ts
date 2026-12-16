/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { getKnownSymbol } from "../symbol/symbol";
import { WellKnownSymbols } from "../symbol/well_known";
import { isFunction, isStrictNullOrUndefined } from "../helpers/base";
import { asString } from "../string/as_string";
import { IAsyncIterable } from "./types";
import { SYMBOL_TYPE } from "../internal/constants";

let _iterKey: PropertyKey;

/**
 * @internal
 * @ignore
 * Returns the property key of the iterator function (`Symbol.iterator`), which is only resolved once. On a runtime
 * without Symbol it is the (unique) string key of the polyfill symbol rather than the polyfill symbol object, so it
 * isn't converted into its string key by every property access (which is ~50x slower)
 * @returns The property key of the iterator function
 */
/*#__NO_SIDE_EFFECTS__*/
export function _getIterKey(): PropertyKey {
    if (!_iterKey) {
        let sym: any = getKnownSymbol(WellKnownSymbols.iterator);
        // isSymbol() is also true for a polyfill symbol (an object), so the type is checked. The later builds have no
        // symbol on a runtime without Symbol until the polyfills bundle is loaded, so it is resolved again by the next call
        _iterKey = typeof sym === SYMBOL_TYPE ? sym : (sym && asString(sym));
    }

    return _iterKey;
}

/**
 * @internal
 * @ignore
 * Identifies whether Symbol.iterator is a native symbol, so the native values (eg. an array, a string, a Map or a Set)
 * are iterable, otherwise (eg. IE, or with a global Symbol shim) the native iterators are emulated. It uses the
 * iterator's property key (see {@link _getIterKey}), which is resolved once, so (unlike the lazy values) it isn't
 * evaluated again while setBypassLazyCache(true) is set
 * @returns true when Symbol.iterator is a native symbol
 */
/*#__NO_SIDE_EFFECTS__*/
export function _hasNativeIterator(): boolean {
    return typeof _getIterKey() === SYMBOL_TYPE;
}

/**
 * Checks if the type of value looks like an iterator instance (contains a next function).
 *
 * @since 0.4.0
 * @group Type Identity
 * @group Iterator
 * @typeParam T - Identifies the return type of the iterator defaults to any
 * @param value - The value to be checked
 * @returns True if the value is an Iterator, otherwise false
 * @example
 * ```ts
 * isIterator(null);        // false
 * isIterator(undefined);   // false
 * isIterator("null");      // false (Strings are iterable but not iterators)
 * isIterator([]);          // false (Arrays are iterable but not iterators)
 * isIterator({
 *     next: function() { return true }
 * });                      // true, iterators must contain a "next" function
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isIterator<T = any>(value: any): value is Iterator<T> {
    return !!value && isFunction(value.next);
}

/**
 * Checks if the value looks like it is iterable, contains a [symbol.iterator].
 *
 * @since 0.4.0
 * @group Type Identity
 * @group Iterator
 * @typeParam T - Identifies the return type of the iterator
 * @param value - The value to be checked
 * @returns True if the value is an Iterable, otherwise false
 * @example
 * ```ts
 * isIterable(null);        // false
 * isIterable(undefined);   // false
 * isIterable("null");      // true (Strings are iterable)
 * isIterable([]);          // true (Arrays are iterable)
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isIterable<T = any>(value: any): value is Iterable<T> {
    return !isStrictNullOrUndefined(value) && isFunction(value[_getIterKey()]);
}

/**
 * Checks if the value looks like it is async iterable, contains a [symbol.asyncIterator].
 *
 * @since 0.14.0
 * @group Type Identity
 * @group Iterator
 * @typeParam T - Identifies the return type of the async iterator
 * @param value - The value to be checked
 * @returns True if the value is an AsyncIterable, otherwise false
 * @example
 * ```ts
 * isAsyncIterable(null);        // false
 * isAsyncIterable(undefined);   // false
 * isAsyncIterable("null");      // false
 * isAsyncIterable([]);          // false
 *
 * async function* asyncGenerator() {
 *     yield 1;
 * }
 *
 * isAsyncIterable(asyncGenerator());  // true
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isAsyncIterable<T = any>(value: any): value is IAsyncIterable<T> {
    return !isStrictNullOrUndefined(value) && isFunction(value[getKnownSymbol(WellKnownSymbols.asyncIterator)]);
}