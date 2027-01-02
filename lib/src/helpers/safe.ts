/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnApply } from "../funcs/funcs";
import { _objCreateNull } from "../internal/own_props";

/**
 * Infers the return type of the specified function
 * @since 0.10.5
 * @group Safe
 * @typeParam T - The type of the function which to infer the return type
 */
export type SafeReturnType<T extends (...args: any) => any> = T extends (...args: any) => infer R ? R : any

/**
 * Defines the return value of the {@link safe} function, which is an object with either a value or an error
 * @since 0.10.5
 * @group Safe
 * @typeParam T - The type of the function to call
 * @typeParam R - The return type of the function
 */
export interface ISafeReturn<T extends (...args: any) => R, R = SafeReturnType<T>> {
    /**
     * The value returned by the function call
     */
    v?: R;

    /**
     * The error thrown by the function call
     */
    e?: Error;
}

/**
 * Call the specified function with zero or more individual arguments, the call will be wrapped in a try / catch
 * block and the result returned wrapped in an {@link ISafeReturn} instance. If the function call throws an
 * exception the {@link ISafeReturn.e | error} property will contain the exception otherwise the {@link ISafeReturn.v | value}
 * property will contain the value returned from the function.
 *
 * The result only has the property which was set, and it has no prototype, so a property which was added to
 * `Object.prototype` is never taken for the error or the value. As it also doesn't have the `Object.prototype` methods
 * use `"e" in result` or {@link objHasOwnProperty} to check for an error, not `result.hasOwnProperty("e")`.
 * @since 0.10.5
 * @group Safe
 * @typeParam F - The type of the function to call
 * @typeParam R - The return type of the function to call
 * @param func - The function to call
 * @param argArray - An array of the arguments to pass to the function
 * @returns An object without a prototype, which has either the value returned by the function or the error it threw
 * @example
 * ```ts
 * let result = safe((value: string) => {
 *    return JSON.parse(value);
 * }, ["{ invalid: json value"]);
 *
 * // result.e instanceof SyntaxError
 *
 * let result2 = safe((value: string) => {
 *   return JSON.parse(value);
 * }, ['{ "valid": "json value" }']);
 *
 * // result2.v is { valid: "json value" }
 * ```
 */
export function safe<F extends (...args: any[]) => R, R = ReturnType<F>>(func: F, argArray?: any[]): ISafeReturn<F, R> {
    // Without a prototype, so the property which isn't set can't be inherited from Object.prototype
    let result: ISafeReturn<F, R> = _objCreateNull();

    try {
        result.v = fnApply(func, this, argArray);
    } catch (e) {
        result.e = e;
    }

    return result;
}
