/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { isString } from "../helpers/base";
import { StrProto, TO_LOWER_CASE, TO_UPPER_CASE } from "../internal/constants";

/**
 * The strUpper() method returns the calling string value converted to uppercase.
 * (the value will be converted to a string if it isn't one).
 *
 * @since 0.9.0
 * @group String
 * @group Conversion
 * @param value - The string value to be converted to uppercase.
 * @return A new string representing the calling string converted to upper case.
 * @throws TypeError - When called on null or undefined.
 * @example
 * ```ts
 * strUpper("Hello");       // HELLO
 * strUpper("darkness");    // DARKNESS
 *
 * strUpper(null);          // Throws TypeError
 * strUpper(undefined);     // Throws TypeError
 * ```
 */
export function strUpper<T>(value: T): string {
    // Like strTrim(), String.prototype.toUpperCase for a string, otherwise the value's own toUpperCase() or
    // String.prototype.toUpperCase
    return fnCall(((isString(value) ? StrProto : (value && (value as any)[TO_UPPER_CASE] ? value : StrProto)) as any)[TO_UPPER_CASE], value);
}

/**
 * The strLower() method returns the value of the string converted to lower case.
 * strLower() does not affect the value of the string str itself.
 *
 * @since 0.9.0
 * @group String
 * @group Conversion
 * @return A new string representing the calling string converted to lower case.
 * @throws TypeError - When called on null or undefined.
 * @example
 * ```ts
 * strLower("Hello");       // hello
 * strLower("darkness");    // darkness
 *
 * strLower(null);          // Throws TypeError
 * strLower(undefined);     // Throws TypeError
 * ```
 */
export function strLower<T>(value: T): string {
    // Like strTrim(), String.prototype.toLowerCase for a string, otherwise the value's own toLowerCase() or
    // String.prototype.toLowerCase
    return fnCall(((isString(value) ? StrProto : (value && (value as any)[TO_LOWER_CASE] ? value : StrProto)) as any)[TO_LOWER_CASE], value);
}
