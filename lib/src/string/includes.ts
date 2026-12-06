/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { throwTypeError } from "../helpers/throw";
import { isString } from "../helpers/base";
import { StrProto } from "../internal/constants";
import { _isRegExp } from "../internal/is_regexp";
import { _throwIfNullOrUndefined } from "../internal/throwIf";
import { _pureAssign } from "../internal/treeshake_helpers";
import { fnCall } from "../funcs/funcs";
import { _toString } from "./as_string";

/**
 * The strIncludes() method performs a __case-sensitive__ search to determine whether one string
 * may be found within another string, returning `true` or `false` as appropriate.
 *
 * This method lets you determine whether or not a string includes another string.
 * @since 0.9.0
 * @group String
 * @param value - The string value to be searched.
 * @param searchString - A string to be searched for within the value. Cannot be a regex. All
 * values that are not regexes are coerced to strings, so omitting it or passing undefined
 * causes `strIncludes()` to search for the string "undefined", which is rarely what you want.
 * @param position - The position within the string at which to begin searching for searchString. (Defaults to 0.)
 * @returns `true` if the search string is found anywhere within the given string value, including
 * when searchString is an empty string; otherwise, `false`.
 * @throws TypeError If searchString is a regex, or the value is `null` or `undefined`.
 */
export function strIncludes(value: string, searchString: string, position?: number): boolean {
    // Like strTrim(), String.prototype.includes for a string, otherwise the value's own includes() or
    // String.prototype.includes
    let fn = (isString(value) ? StrProto : (value && (value as any)["includes"] ? value : StrProto))["includes"];

    //#if ES_VERSION < 2015
    // The polyfill on a runtime without String.prototype.includes (ES2015)
    if (!fn) {
        return polyStrIncludes(value, searchString, position);
    }
    //#endif

    return fnCall(fn, value, searchString, position);
}

/**
 * The strContains() method performs a __case-sensitive__ search to determine whether one string
 * may be found within another string, returning `true` or `false` as appropriate.
 *
 * This method lets you determine whether or not a string includes another string.
 * @function
 * @since 0.9.0
 * @group String
 * @param value - The string value to be searched.
 * @param searchString - A string to be searched for within the value. Cannot be a regex. All
 * values that are not regexes are coerced to strings, so omitting it or passing undefined
 * causes `strContains()` to search for the string "undefined", which is rarely what you want.
 * @param position - The position within the string at which to begin searching for searchString. (Defaults to 0.)
 * @returns `true` if the search string is found anywhere within the given string value, including
 * when searchString is an empty string; otherwise, `false`.
 * @throws TypeError If searchString is a regex, or the value is `null` or `undefined`.
 */
export const strContains: (value: string, searchString: string, position?: number) => boolean = (/*#__PURE__*/_pureAssign(strIncludes));

/**
 * The polyStrIncludes() method performs a case-sensitive search to determine whether one string
 * may be found within another string, returning `true` or `false` as appropriate.
 * Like the native function the value (eg. a `String` object, a number or an array) and the searchString are converted
 * to strings (since 0.20.0 a `Symbol` throws a TypeError, like the native function), and a regular expression
 * searchString (identified like the native IsRegExp) throws a TypeError.
 * @since 0.9.0
 * @group String
 * @group Polyfill
 * @param value - The string value to be searched.
 * @param searchString - A string to be searched for within the value. Cannot be a regex. All
 * values that are not regexes are coerced to strings, so omitting it or passing undefined
 * causes `strIncludes()` to search for the string "undefined", which is rarely what you want.
 * @param position - The position within the string at which to begin searching for searchString. (Defaults to 0.)
 * @returns `true` if the search string is found anywhere within the given string value, including
 * when searchString is an empty string; otherwise, `false`.
 * @throws TypeError If searchString is a regex, or the value is `null` or `undefined`.
 */
/*#__NO_SIDE_EFFECTS__*/
export function polyStrIncludes(value: string, searchString: string, position?: number): boolean {
    _throwIfNullOrUndefined(value);

    // Like the native function the value (eg. a String object, a number or an array) and then the searchString are
    // converted to strings (rather than the value's own indexOf() being used)
    let theValue = _toString(value);

    return theValue.indexOf(_toSearchString(searchString), position) !== -1;
}

/**
 * @internal
 * @ignore
 * Converts the searchString of the includes(), startsWith() and endsWith() polyfills into a string, like the native
 * functions a RegExp throws a TypeError (rather than its source being searched for) and the value is only converted
 * once (so a toString() function is only called once). It is not annotated as having no side effects, as every caller
 * uses its result (so an annotation wouldn't allow any call to be removed).
 * Like the native IsRegExp() (see _isRegExp()) an object's `Symbol.match` decides whether it is a RegExp when it is
 * defined (so a RegExp whose `Symbol.match` is false is searched for as a string, and an object whose `Symbol.match`
 * is truthy throws), otherwise (and on a runtime without Symbol) whether it is a RegExp (without using its
 * `Symbol.toStringTag`).
 * @param searchString - The value to convert
 * @returns The searchString as a string
 */
export function _toSearchString(searchString: any): string {
    // Like the native functions (IsRegExp) a regular expression throws a TypeError (without reading any more of its
    // properties, so the message doesn't include it), then (like ToString) the value is converted to a string (a Symbol
    // throws a TypeError)
    if (_isRegExp(searchString)) {
        throwTypeError("'searchString' must not be a regular expression");
    }

    return _toString(searchString);
}
