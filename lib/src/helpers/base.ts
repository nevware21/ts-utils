/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { ArrCls, FUNCTION, LENGTH, NULL_VALUE, OBJECT, ObjProto, SYMBOL_TYPE, TO_STRING, UNDEFINED, UNDEF_VALUE } from "../internal/constants";
import { POLYFILL_TYPE_NAME } from "../internal/poly_helpers";
import { _pureRef } from "../internal/treeshake_helpers";
import { safeGet } from "./safe_get";
import { IAsyncGeneratorFunction } from "./types";
import { fnCall } from "../funcs/funcs";

let _primitiveTypes: string[];

/**
 * @ignore
 * @internal
 * Create and returns a function that will return `true` if the argument passed
 * to it matches the provided type.
 * @param theType - The type to match against the `typeof value`
 * @returns A function which takes a single argument and returns a boolean
 */
/*#__NO_SIDE_EFFECTS__*/
export function _createIs<T>(theType: string): (value: any) => value is T {
    return function (value: any): value is T {
        return typeof value === theType;
    }
}

/**
 * @ignore
 * @internal
 * Create and returns a function that will return `true` if the argument passed
 * to it matches the provided type or the type is a polyfill for the provided type.
 * @param theType - The type to match against the `typeof value`
 * @returns A function which takes a single argument and returns a boolean
 */
/*#__NO_SIDE_EFFECTS__*/
export function _createIsWithPoly<T>(theType: string): (value: any) => value is T {
    return function (value: any): value is T {
        // A polyfill (eg. a polyfill symbol) of the type has the type name
        return typeof value === theType || (!!value && value[POLYFILL_TYPE_NAME] === theType);
    }
}

/**
 * @ignore
 * @internal
 * Create and returns a function that will return `true` if the argument passed
 * to it matches the object type specified based on {@link objToString}.
 * @param - The object name to match for the `objToString(value)`
 * @returns A function which takes a single argument and returns a boolean
 */
/*#__NO_SIDE_EFFECTS__*/
export function _createObjIs<T>(theName: string): (value: any) => value is T {
    const theType = "[object " + theName + "]";
    return function (value: any): value is T {
        return !!(value && objToString(value) === theType);
    }
}

/**
 * The `objToString()` method returns a string representing the object. This explicitly
 * always calls the `Object.prototype.toString()` method.
 *
 * An object's toString() method is most commonly invoked when that object undergoes:
 * - explicit type conversion to a string (for example, String(myObject))
 * - implicit type coercion into a string (for example, myObject + "hello world")
 *
 * @group Object
 * @param value - The object to be converted into a string
 * @returns A string representation of the object
 * @example
 * ```ts
 * objToString(new Date()); // [object Date]
 * objToString(new String()); // [object String]
 *
 * // Math has its Symbol.toStringTag
 * objToString(Math); // [object Math]
 *
 * objToString(undefined); // [object Undefined]
 * objToString(null); // [object Null]
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function objToString(value: any): string {
    return fnCall(ObjProto[TO_STRING], value);
}

/**
 * Validate if the provided value object is of the expected type
 * @group Type Identity
 * @param value - The value to check
 * @param theType - The expected type name as a string
 * @returns `true` if the value matches the provided type
 */
/*#__NO_SIDE_EFFECTS__*/
export function isTypeof(value: any, theType: string): boolean {
    return typeof value === theType;
}

/**
 * Checks if the provided value is undefined or is the string value `"undefined"`. The string counts as undefined, so
 * this does not narrow the type of the value. If you don't want the string to count (like `value === undefined`), use
 * {@link isStrictUndefined}, which does narrow the type.
 * @group Type Identity
 * @group Value Check
 * @param value - The value to check
 * @returns true if the value is undefined or "undefined", otherwise false
 * @example
 * ```ts
 * isUndefined(undefined);              // true
 * isUndefined("undefined");            // true
 *
 * isUndefined(null);                   // false
 * isUndefined("null");                 // false
 * isUndefined("1");                    // false
 * isUndefined("aa");                   // false
 * isUndefined(new Date());             // false
 * isUndefined(1);                      // false
 * isUndefined("");                     // false
 * isUndefined(_dummyFunction);         // false
 * isUndefined([]);                     // false
 * isUndefined(new Array(1));           // false
 * isUndefined(true);                   // false
 * isUndefined(false);                  // false
 * isUndefined("true");                 // false
 * isUndefined("false");                // false
 * isUndefined(new Boolean(true));      // false
 * isUndefined(new Boolean(false));     // false
 * isUndefined(new Boolean("true"));    // false
 * isUndefined(new Boolean("false"));   // false
 * isUndefined(Boolean(true));          // false
 * isUndefined(Boolean(false));         // false
 * isUndefined(Boolean("true"));        // false
 * isUndefined(Boolean("false"));       // false
 * isUndefined(new RegExp(""));         // false
 * isUndefined(new ArrayBuffer(0));     // false
 * isUndefined(new Error("Test Error"));// false
 * isUndefined(new TypeError("Test TypeError"));    // false
 * isUndefined(new TestError("Test TestError"));    // false
 * isUndefined(_dummyError());          // false
 * isUndefined(Promise.reject());       // false
 * isUndefined(Promise.resolve());      // false
 * isUndefined(new Promise(() => {}));  // false
 * isUndefined(_simplePromise());       // false
 * isUndefined(_simplePromiseLike());   // false
 * isUndefined(Object.create(null));    // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isUndefined(value: any) {
    return typeof value === UNDEFINED || value === UNDEFINED;
}

/**
 * Checks if the provided value is undefined, a string value of "undefined" is NOT considered
 * to be undefined.
 * @group Type Identity
 * @group Value Check
 * @param arg - The value to check
 * @returns true if the typeof value === UNDEFINED
 * @example
 * ```ts
 * isStrictUndefined(undefined);    // true
 *
 * isStrictUndefined(null);         // false
 * isStrictUndefined("null");       // false
 * isStrictUndefined("undefined");  // false
 * isStrictUndefined("1");          // false
 * isStrictUndefined("aa");         // false
 * isStrictUndefined(new Date());   // false
 * isStrictUndefined(0);            // false
 * isStrictUndefined(1);            // false
 * isStrictUndefined("");           // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isStrictUndefined(arg: any): arg is undefined {
    return arg === UNDEF_VALUE;
}

/**
 * Checks if the provided value is null, undefined or is the string value `"undefined"`. The string counts as undefined,
 * so this does not narrow the type of the value. If you don't want the string to count (like `value == null`), use
 * {@link isStrictNullOrUndefined}, which does narrow the type.
 * @group Type Identity
 * @group Value Check
 * @param value - The value to check
 * @returns `true` if the value is `null`, `undefined` or the string `"undefined"`, otherwise `false`
 * @example
 * ```ts
 * isNullOrUndefined(null);         // true
 * isNullOrUndefined(undefined);    // true
 * isNullOrUndefined("undefined");  // true
 *
 * let value = null;
 * isNullOrUndefined(value);        // true
 * value = undefined;
 * isNullOrUndefined(value);        // true
 *
 * isNullOrUndefined("");           // false
 * isNullOrUndefined(0);            // false
 * isNullOrUndefined(new Date());   // false
 * isNullOrUndefined(true);         // false
 * isNullOrUndefined(false);        // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isNullOrUndefined(value:  any): boolean {
    return value === NULL_VALUE || isUndefined(value);
}

/**
 * Checks if the provided value is strictly `null` or `undefined`. A string value of `"undefined"` is NOT
 * considered to be undefined. When this function returns `true`, TypeScript narrows the type to `null | undefined`.
 * @group Type Identity
 * @group Value Check
 * @param value - The value to check
 * @returns `true` if the value is strictly `null` or `undefined`, narrowing the type to `null | undefined`.
 * @example
 * ```ts
 * isStrictNullOrUndefined(null);         // true
 * isStrictNullOrUndefined(undefined);    // true
 * isStrictNullOrUndefined("undefined");  // false
 *
 * let value = null;
 * isStrictNullOrUndefined(value);        // true
 * value = undefined;
 * isStrictNullOrUndefined(value);        // true
 *
 * isStrictNullOrUndefined("");           // false
 * isStrictNullOrUndefined(0);            // false
 * isStrictNullOrUndefined(new Date());   // false
 * isStrictNullOrUndefined(true);         // false
 * isStrictNullOrUndefined(false);        // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isStrictNullOrUndefined(value: any): value is null | undefined {
    // Two returns, as otherwise Rollup 4.19 and later can take a known null or undefined, which an earlier call of the
    // bundle passes to this, as the value of every call, eg. isArrayLike() was always false after encodeAsBase64(null)
    // (#724)
    if (value === NULL_VALUE) {
        return true;
    }

    return value === UNDEF_VALUE;
}

/**
 * Checks if the passed value is defined, which means it is not strictly `undefined` (so `null` is defined, use
 * {@link isStrictNullOrUndefined} to also exclude `null`). A string value of `"undefined"` is considered to be defined.
 * When this returns `true`, TypeScript narrows the type to `Exclude<T, undefined>`, removing `undefined` from the type.
 * @group Type Identity
 * @group Value Check
 * @typeParam T - The type of the value, which is inferred from the value.
 * @param arg - The value to check
 * @returns `true` if the value is defined (not `undefined`), narrowing the type to `Exclude<T, undefined>`.
 * @example
 * ```ts
 * isDefined(null);         // true
 * isDefined(undefined);    // false
 * isDefined("undefined");  // true
 *
 * let value = null;
 * isDefined(value);        // true
 * value = undefined;
 * isDefined(value);        // false
 *
 * isDefined("");           // true
 * isDefined(0);            // true
 * isDefined(new Date());   // true
 * isDefined(true);         // true
 * isDefined(false);        // true
 *
 * function getLength(theValue?: string): number {
 *     // theValue is a string (not undefined) when isDefined() returns true
 *     return isDefined(theValue) ? theValue.length : 0;
 * }
 * ```
 */
export function isDefined<T>(arg: T): arg is Exclude<T, undefined>;

/**
 * Checks if the passed value is defined, which means it is not strictly `undefined`. This overload is used when the
 * type is specified and it is not the type of the value, eg. `isDefined<string>(value)` where `value` may be `undefined`.
 * @group Type Identity
 * @group Value Check
 * @typeParam T - The expected type of the value when it is defined.
 * @param arg - The value to check
 * @returns `true` if the value is defined (not `undefined`), narrowing the type to `Exclude<T, undefined>`.
 */
export function isDefined<T>(arg: any): arg is Exclude<T, undefined>;
/*#__NO_SIDE_EFFECTS__*/
export function isDefined<T>(arg: any): arg is Exclude<T, undefined> {
    return !!arg || arg !== UNDEF_VALUE;
}

/**
 * Identifies whether the provided value is a JavaScript [primitive](https://developer.mozilla.org/en-US/docs/Glossary/Primitive)
 * which is when is it not an object and has no methods or properties. There are 7 primitive data types:
 * - string
 * - number
 * - bigint
 * - boolean
 * - undefined
 * - null
 * - symbol
 *
 * Most of the time, a primitive value is represented directly at the lowest level of the language implementation.
 *
 * All primitives are immutable; that is, they cannot be altered. It is important not to confuse a primitive itself
 * with a variable assigned a primitive value. The variable may be reassigned to a new value, but the existing value
 * can not be changed in the ways that objects, arrays, and functions can be altered. The language does not offer
 * utilities to mutate primitive values.
 * @since 0.4.4
 * @group Type Identity
 * @param value - The value to check whether it's a primitive value
 * @example
 * ```ts
 * isPrimitive(null);                   // true
 * isPrimitive(undefined);              // true
 * isPrimitive("null");                 // true
 * isPrimitive("undefined");            // true
 * isPrimitive("1");                    // true
 * isPrimitive("aa");                   // true
 * isPrimitive(1);                      // true
 * isPrimitive(Number(2));              // true
 * isPrimitive("");                     // true
 * isPrimitive(String(""));             // true
 * isPrimitive(true);                   // true
 * isPrimitive(false);                  // true
 * isPrimitive("true");                 // true
 * isPrimitive("false");                // true
 * isPrimitive(BigInt(42));             // true
 * isPrimitive(Symbol.for("Hello"));    // true
 *
 * isPrimitive(new String("aa"));       // false
 * isPrimitive(new Date());             // false
 * isPrimitive(_dummyFunction);         // false
 * isPrimitive([]);                     // false
 * isPrimitive(new Array(1));           // false
 * isPrimitive(new Boolean(true));      // false
 * isPrimitive(new Boolean(false));     // false
 * isPrimitive(new Boolean("true"));    // false
 * isPrimitive(new Boolean("false"));   // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isPrimitive(value: any): value is string | number | bigint | boolean | undefined | symbol | null {
    return value === NULL_VALUE || isPrimitiveType(typeof value);
}

/**
 * Identifies whether the provided value is a JavaScript [primitive](https://developer.mozilla.org/en-US/docs/Glossary/Primitive)
 * which is when is it not an object and has no methods or properties. There are 6 primitive data types:
 * - string
 * - number
 * - bigint
 * - boolean
 * - undefined
 * - symbol
 *
 * Most of the time, a primitive value is represented directly at the lowest level of the language implementation.
 *
 * All primitives are immutable; that is, they cannot be altered. It is important not to confuse a primitive itself
 * with a variable assigned a primitive value. The variable may be reassigned to a new value, but the existing value
 * can not be changed in the ways that objects, arrays, and functions can be altered. The language does not offer
 * utilities to mutate primitive values.
 * @since 0.9.6
 * @group Type Identity
 * @param theType - The type as a string value to be checked whther it's a primitive type, this should be the value
 * returned from `typeof value`.
 * @example
 * ```ts
 * isPrimitiveType(null);                   // false
 * isPrimitiveType(undefined);              // false
 * isPrimitiveType("null");                 // false
 * isPrimitiveType("undefined");            // false
 * isPrimitiveType("1");                    // false
 * isPrimitiveType("aa");                   // false
 * isPrimitiveType(1);                      // false
 * isPrimitiveType(Number(2));              // false
 * isPrimitiveType("");                     // false
 * isPrimitiveType(String(""));             // false
 * isPrimitiveType(true);                   // false
 * isPrimitiveType(false);                  // false
 * isPrimitiveType("true");                 // false
 * isPrimitiveType("false");                // false
 * isPrimitiveType(BigInt(42));             // false
 * isPrimitiveType(Symbol.for("Hello"));    // false
 *
 * isPrimitiveType("string");               // true
 * isPrimitiveType("number");               // true
 * isPrimitiveType("boolean");              // true
 * isPrimitiveType("undefined");            // true
 * isPrimitiveType("symbol");               // true
 * isPrimitiveType("bigint");               // true
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isPrimitiveType(theType: string): boolean {
    !_primitiveTypes && (_primitiveTypes = [ "string", "number", "boolean", UNDEFINED, SYMBOL_TYPE, "bigint" ]);

    return !!(theType !== OBJECT && _primitiveTypes.indexOf(theType) !== -1);
}

/**
 * Checks to see if the past value is a string value, which is only a primitive string (`typeof value === "string"`), a
 * String object (eg. `new String("")`) is not a string value, use {@link isStringObject} to check for one.
 * @function
 * @group Type Identity
 * @group String
 * @param value - The value to check
 * @returns True if the value is a primitive string, otherwise false
 * @example
 * ```ts
 * isString("");            // true
 * isString("null");        // true
 * isString("undefined");   // true
 * isString(String(""));    // true
 *
 * isString(null);          // false
 * isString(undefined);     // false
 * isString(0);             // false
 * isString(new String("")); // false (a String object, see isStringObject)
 * isString(Object(""));    // false (a String object, see isStringObject)
 * ```
 */
export const isString: (value: any) => value is string = (/*#__PURE__*/_createIs<string>("string"));

/**
 * Checks if the value is a String object (a string wrapped in an object), eg. `new String("abc")` or `Object("abc")`,
 * rather than a primitive string (see {@link isString}). A String object has the length, indexes and functions of its
 * string, but it is an object, so `typeof` returns `"object"`, it is truthy even when it is empty, and `===` (and
 * `Map` / `Set` keys) compare the object rather than its value. Use {@link isStringLike} to check for either.
 *
 * Like {@link isDate} and {@link isRegExp} the check uses {@link objToString}, so a String object from another realm
 * (eg. an iframe) is also identified, and on a runtime with `Symbol.toStringTag` an object can change the result.
 *
 * The value is narrowed to `String & object` rather than `String`, as TypeScript treats a primitive `string` as a
 * `String`, so `value is String` would narrow a `string | number` value to `string` (and to `number` when it is
 * false), while a primitive string is never a String object. A value declared as `String` (which may also be a
 * primitive string) is `never` when this is false, so declare it as `string | String` (which is `string` when false)
 * or use {@link isStringLike}.
 * @since 0.20.0
 * @group Type Identity
 * @group String
 * @param value - The value to check
 * @returns True if the value is a String object, otherwise false
 * @example
 * ```ts
 * isStringObject(new String(""));      // true
 * isStringObject(new String("abc"));   // true
 * isStringObject(Object("abc"));       // true
 *
 * isStringObject("abc");               // false (a primitive string, see isString)
 * isStringObject(String("abc"));       // false (String() without new returns a primitive string)
 * isStringObject(null);                // false
 * isStringObject(undefined);           // false
 * isStringObject({});                  // false
 * isStringObject(["a", "b", "c"]);     // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isStringObject(value: any): value is String & object {
    return !!value && typeof value === OBJECT && objToString(value) === "[object String]";
}

/**
 * Checks if the value is a string, either a primitive string (see {@link isString}) or a String object (see
 * {@link isStringObject}), eg. `"abc"`, `new String("abc")` or `Object("abc")`. A String object has the length,
 * indexes and functions of its string but it is still an object, so use {@link asString} (or `value.valueOf()`) to
 * get the primitive string when one is needed, eg. to compare it using `===` or to use it as a `Map` key.
 * @since 0.20.0
 * @group Type Identity
 * @group String
 * @param value - The value to check
 * @returns True if the value is a primitive string or a String object, otherwise false
 * @example
 * ```ts
 * isStringLike("");                        // true
 * isStringLike("abc");                     // true
 * isStringLike(String("abc"));             // true
 * isStringLike(new String(""));            // true
 * isStringLike(Object("abc"));             // true
 *
 * isStringLike(null);                      // false
 * isStringLike(undefined);                 // false
 * isStringLike(0);                         // false
 * isStringLike(["a", "b", "c"]);           // false
 * isStringLike({ length: 1, 0: "a" });     // false (an array-like object)
 * isStringLike({ toString: () => "abc" }); // false (an object which converts to a string)
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isStringLike(value: any): value is string | String {
    return isString(value) || isStringObject(value);
}

/**
 * Checks to see if the past value is a function value
 * @function
 * @group Type Identity
 * @param value - The value to check
 * @returns
 * @example
 * ```ts
 * function myFunction() { }
 * isFunction(null);            // false
 * isFunction(undefined);       // false
 * isFunction("null");          // false
 * isFunction("undefined");     // false
 * isFunction("1");             // false
 * isFunction("aa");            // false
 * isFunction(new Date());      // false
 * isFunction(1);               // false
 * isFunction("");              // false
 * isFunction(myFunction);      // true
 * isFunction([]);              // false
 * isFunction(new Array(1));    // false
 * ```
 */
export const isFunction: (value: any) => value is Function = (/*#__PURE__*/_createIs<Function>(FUNCTION));

/**
 * Checks if the provided value is an AsyncFunction
 * @function
 * @group Type Identity
 * @since 0.12.3
 * @param value - Value to be checked
 * @returns True if the value is an AsyncFunction, false otherwise
 * @remarks
 * This function checks if the provided value is an AsyncFunction, which is a special type of function
 * that returns a Promise and can be used with the `await` keyword. Note that this function does not
 * check if the function is a generator or an async generator function. And when using TypeScript
 * and targetting earlier versions of JavaScript, the type of the function may NOT be AsyncFunction
 * and instead be a regular function. This is because the type of the function is determined by the
 * JavaScript engine and not the TypeScript compiler.
 * @example
 * ```ts
 * async function asyncFn() { }
 * isAsyncFunction(asyncFn);               // true
 * isAsyncFunction(function() {});         // false
 * isAsyncFunction(function* () {});       // false
 * isAsyncFunction(async function* () {}); // false
 * isAsyncFunction(null);                  // false
 * isAsyncFunction(undefined);             // false
 * ```
 */
export const isAsyncFunction: (value: any) => value is Function = (/*#__PURE__*/_createObjIs<Function>("AsyncFunction"));

/**
 * Checks if the provided value is a GeneratorFunction
 * @function
 * @group Type Identity
 * @since 0.12.3
 * @param value - Value to be checked
 * @returns True if the value is a GeneratorFunction, false otherwise
 * @remarks
 * This function checks if the provided value is a GeneratorFunction, which is a special type of function
 * that returns a Generator and can be used with the `yield` keyword. Note that this function does not
 * check if the function is an async function or an async generator function. And when using TypeScript
 * and targetting earlier versions of JavaScript, the type of the function may NOT be GeneratorFunction
 * and instead be a regular function.
 * @example
 * ```ts
 * function* genFn() { }
 * isGenerator(genFn);                     // true
 * isGenerator(function() {});             // false
 * isGenerator(async function() {});       // false
 * isGenerator(async function* () {});     // false
 * isGenerator(null);                      // false
 * isGenerator(undefined);                 // false
 * ```
 */
export const isGenerator: (value: any) => value is GeneratorFunction = (/*#__PURE__*/_createObjIs<GeneratorFunction>("GeneratorFunction"));

/**
 * Checks if the provided value is an AsyncGeneratorFunction
 * @function
 * @group Type Identity
 * @since 0.12.3
 * @param value - Value to be checked
 * @returns True if the value is an AsyncGeneratorFunction, false otherwise
 * @remarks
 * This function checks if the provided value is an AsyncGeneratorFunction, which is a special type of function
 * that returns an AsyncGenerator and can be used with the `await` keyword. Note that this function does not
 * check if the function is a generator or an async function. And when using TypeScript and targetting earlier
 * versions of JavaScript, the type of the function may NOT be AsyncGeneratorFunction and instead be a regular function.
 * @example
 * ```ts
 * async function* asyncGenFn() { }
 * isAsyncGenerator(asyncGenFn);           // true
 * isAsyncGenerator(function() {});        // false
 * isAsyncGenerator(async function() {});  // false
 * isAsyncGenerator(function* () {});      // false
 * isAsyncGenerator(null);                 // false
 * isAsyncGenerator(undefined);            // false
 * ```
 */
export const isAsyncGenerator: (value: any) => value is IAsyncGeneratorFunction = (/*#__PURE__*/_createObjIs<IAsyncGeneratorFunction>("AsyncGeneratorFunction"));

/**
 * Checks to see if the passed value is an object value, which is any value (including an array) where `typeof value` is
 * `"object"` and it is not `null`, so a function is not an object.
 * When this returns `true`, TypeScript narrows the type to the types of `T` which are objects, and to the other types of
 * `T` (including any functions) when it returns `false`.
 * @function
 * @group Type Identity
 * @group Object
 * @typeParam T - The type of the value, which is inferred from the value.
 * @param value - The value to check
 * @returns `true` if the value is an object (not `null` or a function), narrowing the type to the object types of `T`.
 * @example
 * ```ts
 * isObject({});            // true
 * isObject([]);            // true
 * isObject(new Date());    // true
 *
 * isObject(null);          // false
 * isObject(undefined);     // false
 * isObject("");            // false
 * isObject(() => {});      // false
 *
 * function getAmount(theValue: { amount: number } | string): number {
 *     // theValue is the object when isObject() returns true, otherwise it is the string
 *     return isObject(theValue) ? theValue.amount : theValue.length;
 * }
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isObject<T>(value: T): value is Exclude<T & object, Function> {
    return !!value && typeof value === OBJECT;
}

/**
 * Checks if the type of value is an Array.
 *
 * @function
 * @group Type Identity
 * @group Array
 * @param arg - Value to be checked.
 * @return True if the value is a Array, false otherwise.
 * @example
 * ```ts
 * import { isArray, isObject } from "@nevware21/ts-utils";
 *
 * function performAction(value: any) {
 *     if (isArray(value) || isObject(value)) {
 *         // Do something
 *     } else {
 *         // Do something else
 *     }
 * }
 * ```
 */
export const isArray: <T = any>(arg: any) => arg is Array<T> = (/* #__PURE__*/_pureRef<typeof ArrCls.isArray>(ArrCls as any, "isArray"));

/**
 * Checks if the type of value is array-like (has a numeric length property and numeric indices).
 * @since 0.14.0
 * @function
 * @group Type Identity
 * @group Array
 * @param arg - Value to be checked.
 * @return True if the value is array-like, false otherwise.
 * @example
 * ```ts
 * import { isArrayLike } from "@nevware21/ts-utils";
 *
 * isArrayLike([1, 2, 3]);                              // true
 * isArrayLike("hello");                                 // true
 * isArrayLike({ length: 3, 0: "a", 1: "b", 2: "c" }); // true
 * isArrayLike({ length: "3" });                         // false (length is not a number)
 * isArrayLike({ 0: "a", 1: "b" });                      // false (no length property)
 * isArrayLike(null);                                    // false
 * isArrayLike(undefined);                               // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isArrayLike(arg: any): arg is ArrayLike<any> {
    return !isStrictNullOrUndefined(arg) && !isFunction(arg) && isNumber(arg[LENGTH]) && arg[LENGTH] >= 0;
}

/**
 * Check if an object is of type Date
 * @function
 * @group Type Identity
 * @example
 * ```ts
 * import { isDate } from "@nevware21/ts-utils";
 *
 * let _theDate = null;
 *
 * function getSetDate(newDate?: any) {
 *     _theDate = isDate(newDate) ? newDate : new Date();
 *
 *     return _theDate;
 * }
 * ```
 */
export const isDate: (value: any) => value is Date = (/*#__PURE__*/_createObjIs<Date>("Date"));

/**
 * Checks if the type of value is a number.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a number, false otherwise.
 */
export const isNumber: (value: any) => value is number = (/*#__PURE__*/_createIs<number>("number"));

/**
 * Checks if the type of value is a boolean.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a boolean, false otherwise.
 */
export const isBoolean: (value: any) => value is boolean = (/*#__PURE__*/_createIs<boolean>("boolean"));

/**
 * Determines if a value is a regular expression object.
 * @function
 * @group Type Identity
 * @param value - Reference to check.
 * @returns True if `value` is a `RegExp`.
 */
export const isRegExp: (value: any) => value is RegExp = (/*#__PURE__*/_createObjIs<RegExp>("RegExp"));

/**
 * Checks if the type of value is a File object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a File, false otherwise.
 */
export const isFile: (value: any) => value is File = (/*#__PURE__*/_createObjIs<File>("File"));

/**
 * Checks if the type of value is a FormData object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a FormData, false otherwise.
 */
export const isFormData: (value: any) => value is FormData = (/*#__PURE__*/_createObjIs<FormData>("FormData"));

/**
 * Checks if the type of value is a Blob object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a Blob, false otherwise.
 */
export const isBlob: (value: any) => value is Blob = (/*#__PURE__*/_createObjIs<Blob>("Blob"));

/**
 * Checks if the type of value is a ArrayBuffer object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a ArrayBuffer, false otherwise.
 */
export const isArrayBuffer: (value: any) => value is ArrayBuffer = (/*#__PURE__*/_createObjIs<ArrayBuffer>("ArrayBuffer"));

/**
 * Checks if the type of value is a Error object.
 * @function
 * @group Type Identity
 * @group Error
 * @param value - Value to be checked.
 * @return True if the value is a Error, false otherwise.
 */
export const isError: (value: any) => value is Error = (/*#__PURE__*/_createObjIs<Error>("Error"));

/**
 * Checks if the type of value is a PromiseLike instance (contains a then function).
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a PromiseLike, false otherwise.
 */
/*#__NO_SIDE_EFFECTS__*/
export function isPromiseLike<T>(value: any): value is PromiseLike<T> {
    return !!(value && value.then && isFunction(value.then));
}

/**
 * Checks if the type of value is a PromiseLike instance (contains a then function).
 * This is an alias for {@link isPromiseLike}.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a PromiseLike, false otherwise.
 */
export const isThenable: <T>(value: any) => value is PromiseLike<T> = isPromiseLike;

/**
 * Checks if the type of value is a Promise instance (contains then and catch functions).
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a Promise, false otherwise.
 */
/*#__NO_SIDE_EFFECTS__*/
export function isPromise<T>(value: any): value is Promise<T> {
    return !!(value && value.then && value.catch && isFunction(value.then) && isFunction((value as any).catch));
}

/**
 * Checks if the type of value is a Map object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a Map, false otherwise.
 * @example
 * ```ts
 * isMap(new Map());        // true
 * isMap(new WeakMap());    // false
 * isMap({});               // false
 * isMap(null);             // false
 * ```
 */
export const isMap: <K = any, V = any>(value: any) => value is Map<K, V> = (/*#__PURE__*/_createObjIs<Map<any, any>>("Map"));

/**
 * Checks if the type of value is a WeakMap object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a WeakMap, false otherwise.
 * @example
 * ```ts
 * isWeakMap(new WeakMap());    // true
 * isWeakMap(new Map());        // false
 * isWeakMap({});               // false
 * isWeakMap(null);             // false
 * ```
 */
export const isWeakMap: <K extends object = object, V = any>(value: any) => value is WeakMap<K, V> = (/*#__PURE__*/_createObjIs<WeakMap<any, any>>("WeakMap"));

/**
 * Checks if the type of value is a Set object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a Set, false otherwise.
 * @example
 * ```ts
 * isSet(new Set());        // true
 * isSet(new WeakSet());    // false
 * isSet({});               // false
 * isSet(null);             // false
 * ```
 */
export const isSet: <T = any>(value: any) => value is Set<T> = (/*#__PURE__*/_createObjIs<Set<any>>("Set"));

/**
 * Checks if the type of value is a WeakSet object.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a WeakSet, false otherwise.
 * @example
 * ```ts
 * isWeakSet(new WeakSet());    // true
 * isWeakSet(new Set());        // false
 * isWeakSet({});               // false
 * isWeakSet(null);             // false
 * ```
 */
export const isWeakSet: <T extends object = object>(value: any) => value is WeakSet<T> = (/*#__PURE__*/_createObjIs<WeakSet<any>>("WeakSet"));

/**
 * Checks if the type of value is Map-like (has essential Map methods).
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value implements the Map interface, false otherwise.
 * @example
 * ```ts
 * isMapLike(new Map());                // true
 *
 * // Custom map-like implementation
 * const myMap = {
 *   get: (key) => { return null; },
 *   set: (key, value) => { return myMap; },
 *   has: (key) => { return false; },
 *   delete: (key) => { return false; },
 *   size: 0
 * };
 * isMapLike(myMap);                    // true
 *
 * isMapLike({});                       // false
 * isMapLike(null);                     // false
 * isMapLike(undefined);                // false
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function isMapLike<K = any, V = any>(value: any): value is Map<K, V> {
    return !!(value &&
        isFunction(value.get) &&
        isFunction(value.set) &&
        isFunction(value.has) &&
        isFunction(value.delete) &&
        isNumber(value.size));
}

/**
 * Checks if the type of value is Set-like (has essential Set methods).
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value implements the Set interface, false otherwise.
 * @example
 * ```ts
 * isSetLike(new Set());                // true
 *
 * // Custom set-like implementation
 * const mySet = {
 *   add: (value) => { return mySet; },
 *   has: (value) => { return false; },
 *   delete: (value) => { return false; },
 *   size: 0
 * };
 * isSetLike(mySet);                    // true
 *
 * isSetLike({});                       // false
 * isSetLike(null);                     // false
 * isSetLike(undefined);                // false
 * ```
 */
export function isSetLike<T = any>(value: any): value is Set<T> {
    return !!(value &&
        isFunction(value.add) &&
        isFunction(value.has) &&
        isFunction(value.delete) &&
        isNumber(value.size));
}

/**
 * Checks if the type of value does not evaluate to true value, handling some special
 * case usages of Boolean(true/false) and new Boolean(true/false).
 * @group Value Check
 * @param value - Value to be checked.
 * @return True if the value is not truthy, false otherwise.
 */
/*#__NO_SIDE_EFFECTS__*/
export function isNotTruthy(value: any) {
    return !value || !isTruthy(value);
}

/**
 * Checks if the type of value evaluates to true value, handling some special
 * case usages of Boolean(true/false) and new Boolean(true/false).
 * @group Value Check
 * @param value - Value to be checked.
 * @return True if the value is not truthy, false otherwise.
 */
/*#__NO_SIDE_EFFECTS__*/
export function isTruthy(value: any) {
    // Objects created with no prototype (Object.create(null)) cannot be converted to primitives
    // Which causes this code to throw, additionally just using !! also fails for Boolean objects
    // !!(new Boolean(false)) evaluates to true
    return !(!value || safeGet(() => !(value && (0 + value)), !value));
    //return !(!value || !(value && (0 + value)));
}

/**
 * Checks if the type of value is a BigInt.
 * @function
 * @group Type Identity
 * @param value - Value to be checked.
 * @return True if the value is a BigInt, false otherwise.
 * @example
 * ```ts
 * isBigInt(BigInt(42));           // true
 * isBigInt(42n);                  // true
 *
 * isBigInt(42);                   // false
 * isBigInt("42");                 // false
 * isBigInt(null);                 // false
 * isBigInt(undefined);            // false
 * ```
 */
export const isBigInt: (value: any) => value is bigint = (/*#__PURE__*/_createIsWithPoly<bigint>("bigint"));
