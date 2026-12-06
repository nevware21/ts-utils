/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { isString } from "../helpers/base";
import { StrProto } from "../internal/constants";

/**
 * The strReplace() method returns a new string with one, some, or all matches of a pattern replaced
 * by a replacement.
 * @since 0.14.0
 * @group String
 * @param value - The string value to search and replace within.
 * @param searchValue - The value to search for. Can be a string or regular expression.
 * @param replaceValue - The replacement string or replacer function.
 * @returns A new string with one, some, or all matches replaced.
 * @example
 * ```ts
 * strReplace("a-b-a", "a", "x");         // "x-b-a"
 * strReplace("a1b2", /\d/g, "#");        // "a#b#"
 * strReplace("hello", /[aeiou]/, "*");    // "h*llo"
 * ```
 */
export function strReplace(value: string, searchValue: string | RegExp, replaceValue: string | ((substring: string, ...args: any[]) => string)): string {
    // Like strTrim(), String.prototype.replace for a string, otherwise the value's own replace() or
    // String.prototype.replace
    return fnCall(((isString(value) ? StrProto : (value && (value as any)["replace"] ? value : StrProto)) as any)["replace"], value, searchValue, replaceValue);
}

/**
 * @internal
 * @ignore
 * Calls the replace() of a value which is a primitive string (so it has the String.prototype.replace), which is
 * smaller and faster than the strReplace() wrapper for the internal calls
 * @param value - The (primitive) string
 * @param searchValue - The value to search for
 * @param replaceValue - The replacement
 * @returns The new string
 */
export function _strReplace(value: string, searchValue: string | RegExp, replaceValue: string | ((substring: string, ...args: any[]) => string)): string {
    return value.replace(searchValue, replaceValue as any);
}
