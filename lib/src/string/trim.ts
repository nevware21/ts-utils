/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { isString } from "../helpers/base";
import { StrProto } from "../internal/constants";
import { _pureAssign } from "../internal/treeshake_helpers";
import { polyStrTrimEnd, polyStrTrimStart } from "../polyfills/trim";

/**
 * The strTrim() method removes whitespace from both ends of a string and returns a new string,
 * without modifying the original string. Whitespace in this context is all the whitespace
 * characters (space, tab, no-break space, etc.) and all the line terminator characters
 * (LF, CR, etc.).
 *
 * @group String
 * @param value - The string value to be trimmed.
 * @returns A new string representing str stripped of whitespace from both its beginning and end.
 * If neither the beginning or end of str has any whitespace, a new string is still returned (essentially
 * a copy of str), with no exception being thrown.
 * To return a new string with whitespace trimmed from just one end, use `strTrimStart()` or `strTrimEnd()`.
 * It uses the native `String.prototype.trim`, since 0.20.1 without a fallback for a runtime which doesn't define it
 * (ES3), so for such a runtime the polyfills bundle (or another polyfill) must be loaded before ts-utils.
 */
export function strTrim(value: string): string {
    // For a string String.prototype.trim (which is the string's trim()), otherwise the value's own trim() (eg. a String
    // object's) or, for a value without one (eg. a number or null), String.prototype.trim (which throws a TypeError for
    // null or undefined), is called with fnCall, which keeps each helper small. As each helper has its own read and call
    // (unlike a wrapper shared by every helper, whose read sees every function's name) the runtime can optimize them,
    // and as a string's function is read from String.prototype (rather than from the string) the code which calls the
    // helper stays fast when the runtime inlines it (eg. in a loop). The function is read with brackets, as the ES5
    // checks of some projects reject a use of a newer function (eg. value.startsWith()), and the minifiers turn it back
    // into a dot
    return fnCall((isString(value) ? StrProto : (value && (value as any)["trim"] ? value : StrProto))["trim"], value);
}

/**
 * The `strTrimStart()` method removes whitespace from the beginning of a string.
 *
 * @group String
 * @param value - The value to be trimmed.
 * @returns A new string representing str stripped of whitespace from its beginning (left side).
 * If the beginning of str has no whitespace, a new string is still returned (essentially a copy of str),
 * with no exception being thrown.
 */
export function strTrimStart(value: string): string {
    // Like strTrim(), String.prototype.trimStart for a string, otherwise the value's own trimStart() or
    // String.prototype.trimStart
    let fn = ((isString(value) ? StrProto : (value && (value as any)["trimStart"] ? value : StrProto)) as any)["trimStart"];

    //#if ES_VERSION < 2019
    // The polyfill on a runtime without String.prototype.trimStart (ES2019)
    if (!fn) {
        return polyStrTrimStart(value);
    }
    //#endif

    return fnCall(fn, value);
}

/**
 * Alias for `strTrimStart()` method removes whitespace from the beginning of a string.
 *
 * @function
 * @group String
 * @param value - The value to be trimmed.
 * @returns A new string representing str stripped of whitespace from its beginning (left side).
 * If the beginning of str has no whitespace, a new string is still returned (essentially a copy of str),
 * with no exception being thrown.
 */
export const strTrimLeft: (value: string) => string = (/*#__PURE__*/_pureAssign(strTrimStart));

/**
 * The `strTrimEnd()` method removes whitespace from the end of a string.
 *
 * @group String
 * @param value - The value to be trimmed.
 * @returns A new string representing str stripped of whitespace from its end (right side).
 * If the end of str has no whitespace, a new string is still returned (essentially a copy of str),
 * with no exception being thrown.
 */
export function strTrimEnd(value: string): string {
    // Like strTrim(), String.prototype.trimEnd for a string, otherwise the value's own trimEnd() or
    // String.prototype.trimEnd
    let fn = ((isString(value) ? StrProto : (value && (value as any)["trimEnd"] ? value : StrProto)) as any)["trimEnd"];

    //#if ES_VERSION < 2019
    // The polyfill on a runtime without String.prototype.trimEnd (ES2019)
    if (!fn) {
        return polyStrTrimEnd(value);
    }
    //#endif

    return fnCall(fn, value);
}

/**
 * Alias for `strTrimEnd()` method removes whitespace from the end of a string.
 *
 * @function
 * @group String
 * @param value - The value to be trimmed.
 * @returns A new string representing str stripped of whitespace from its end (right side).
 * If the end of str has no whitespace, a new string is still returned (essentially a copy of str),
 * with no exception being thrown.
 */
export const strTrimRight: (value: string) => string = (/*#__PURE__*/_pureAssign(strTrimEnd));
