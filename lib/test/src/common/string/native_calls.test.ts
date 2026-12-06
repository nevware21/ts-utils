/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { strAt } from "../../../../src/string/at";
import { strEndsWith } from "../../../../src/string/ends_with";
import { strContains, strIncludes } from "../../../../src/string/includes";
import { strIndexOf, strLastIndexOf } from "../../../../src/string/index_of";
import { strMatchAll } from "../../../../src/string/match_all";
import { strPadEnd, strPadStart } from "../../../../src/string/pad";
import { strRepeat } from "../../../../src/string/repeat";
import { strReplace } from "../../../../src/string/replace";
import { strReplaceAll } from "../../../../src/string/replace_all";
import { strSlice } from "../../../../src/string/slice";
import { strSplit } from "../../../../src/string/split";
import { strStartsWith } from "../../../../src/string/starts_with";
import { strSubstr, strSubstring } from "../../../../src/string/substring";
import { strTrim, strTrimEnd, strTrimLeft, strTrimRight, strTrimStart } from "../../../../src/string/trim";
import { strLower, strUpper } from "../../../../src/string/upper_lower";

interface IStrHelper {
    // The helper's name, for the messages
    name: string;
    fn: (value: any, ...args: any[]) => any;
    // The String.prototype function which the helper calls
    method: string;
    // The arguments which are passed after the value
    args: any[];
    // Whether the helper has a polyfill for a runtime without the function
    hasPoly: boolean;
}

// The string helpers which call the value's own function, or String.prototype's (or the polyfill) when the value
// doesn't have one
const strHelpers: IStrHelper[] = [
    { name: "strTrim", fn: strTrim, method: "trim", args: [], hasPoly: false },
    { name: "strTrimStart", fn: strTrimStart, method: "trimStart", args: [], hasPoly: true },
    { name: "strTrimLeft", fn: strTrimLeft, method: "trimStart", args: [], hasPoly: true },
    { name: "strTrimEnd", fn: strTrimEnd, method: "trimEnd", args: [], hasPoly: true },
    { name: "strTrimRight", fn: strTrimRight, method: "trimEnd", args: [], hasPoly: true },
    { name: "strUpper", fn: strUpper, method: "toUpperCase", args: [], hasPoly: false },
    { name: "strLower", fn: strLower, method: "toLowerCase", args: [], hasPoly: false },
    { name: "strIndexOf", fn: strIndexOf, method: "indexOf", args: ["b", 1], hasPoly: false },
    { name: "strLastIndexOf", fn: strLastIndexOf, method: "lastIndexOf", args: ["b", 3], hasPoly: false },
    { name: "strStartsWith", fn: strStartsWith, method: "startsWith", args: ["a", 1], hasPoly: true },
    { name: "strEndsWith", fn: strEndsWith, method: "endsWith", args: ["c", 4], hasPoly: true },
    { name: "strIncludes", fn: strIncludes, method: "includes", args: ["b", 1], hasPoly: true },
    { name: "strContains", fn: strContains, method: "includes", args: ["b", 1], hasPoly: true },
    { name: "strAt", fn: strAt, method: "at", args: [-2], hasPoly: true },
    { name: "strMatchAll", fn: strMatchAll, method: "matchAll", args: [/[ab]/g], hasPoly: true },
    { name: "strPadStart", fn: strPadStart, method: "padStart", args: [9, "xy"], hasPoly: true },
    { name: "strPadEnd", fn: strPadEnd, method: "padEnd", args: [9, "xy"], hasPoly: true },
    { name: "strRepeat", fn: strRepeat, method: "repeat", args: [2], hasPoly: true },
    { name: "strReplace", fn: strReplace, method: "replace", args: ["b", "x"], hasPoly: false },
    { name: "strReplaceAll", fn: strReplaceAll, method: "replaceAll", args: ["b", "x"], hasPoly: true },
    { name: "strSlice", fn: strSlice, method: "slice", args: [1, 3], hasPoly: false },
    { name: "strSplit", fn: strSplit, method: "split", args: ["b", 2], hasPoly: false },
    { name: "strSubstring", fn: strSubstring, method: "substring", args: [1, 3], hasPoly: false },
    { name: "strSubstr", fn: strSubstr, method: "substr", args: [1, 3], hasPoly: true }
];

/**
 * Returns the result in a form which can be compared, a matchAll() iterator is read into the matches and their indexes
 */
function _getResult(result: any): any {
    if (result && typeof result === "object" && typeof result.next === "function") {
        let matches: any[] = [];
        let next = result.next();
        while (!next.done) {
            matches.push({ match: next.value[0], index: next.value.index });
            next = result.next();
        }

        return matches;
    }

    return result;
}

/**
 * Calls the helper with the String.prototype function removed, and restores it (before any assert is called)
 */
function _callWithoutNative(helper: IStrHelper, value: any): { result?: any, error?: any } {
    let proto: any = String.prototype;
    let descriptor = Object.getOwnPropertyDescriptor(proto, helper.method);
    delete proto[helper.method];
    try {
        return { result: _getResult(helper.fn(value, ...helper.args)) };
    } catch (e) {
        return { error: e };
    } finally {
        Object.defineProperty(proto, helper.method, descriptor);
    }
}

describe("string helpers which call the native function", () => {
    it("call the value's own function, with the value as this and the arguments", () => {
        strHelpers.forEach((helper) => {
            let calls: any[] = [];
            let value: any = {};
            value[helper.method] = function () {
                calls.push({ self: this, args: Array.prototype.slice.call(arguments) });
                return "own result";
            };

            assert.equal(helper.fn(value, ...helper.args), "own result", helper.name + " returns the result of the value's own " + helper.method + "()");
            assert.equal(calls.length, 1, helper.name + " calls the value's own " + helper.method + "() once");
            assert.strictEqual(calls[0].self, value, helper.name + " calls it with the value as this");
            assert.deepEqual(calls[0].args, helper.args, helper.name + " passes the arguments");
        });
    });

    it("call the String.prototype function for an empty string, a number, a boolean or an object without the function", () => {
        let values: any[] = ["", 0, false, 12.5, true, { toString: () => " abcb " }];
        values.forEach((value) => {
            strHelpers.forEach((helper) => {
                let expected = _getResult((String.prototype as any)[helper.method].apply(value, helper.args));
                assert.deepEqual(_getResult(helper.fn(value, ...helper.args)), expected, helper.name + " of " + String(value) + " returns the same as " + helper.method + "()");
            });
        });
    });

    it("call the string's own function for a string or a String object", () => {
        let values: any[] = [" abcb ", "abc", new String(" abcb ")];
        values.forEach((value) => {
            strHelpers.forEach((helper) => {
                let expected = _getResult((String.prototype as any)[helper.method].apply(value, helper.args));
                assert.deepEqual(_getResult(helper.fn(value, ...helper.args)), expected, helper.name + " of \"" + String(value) + "\" returns the same as " + helper.method + "()");
            });
        });
    });

    it("throw a TypeError for null or undefined", () => {
        strHelpers.forEach((helper) => {
            assert.throws(() => helper.fn(null, ...helper.args), TypeError, undefined, helper.name + " of null");
            assert.throws(() => helper.fn(undefined, ...helper.args), TypeError, undefined, helper.name + " of undefined");
        });
    });

    it("use the polyfill on a runtime without the function", () => {
        strHelpers.filter((helper) => helper.hasPoly).forEach((helper) => {
            [" abcb ", "", 42].forEach((value) => {
                let expected = _getResult((String.prototype as any)[helper.method].apply(value, helper.args));
                let actual = _callWithoutNative(helper, value);
                assert.ok(!actual.error, helper.name + " of \"" + value + "\" without " + helper.method + "() doesn't throw: " + actual.error);
                assert.deepEqual(actual.result, expected, helper.name + " of \"" + value + "\" without " + helper.method + "() returns the polyfill's result");
            });
        });
    });

    it("call String.prototype's function as it is at the call for a string, with the string as this and the arguments", () => {
        let proto: any = String.prototype;
        strHelpers.forEach((helper) => {
            let calls: any[] = [];
            let descriptor = Object.getOwnPropertyDescriptor(proto, helper.method);
            let result: any;

            // Replaced after the helper was loaded, and restored before any assert is called
            proto[helper.method] = function () {
                calls.push({ self: this, args: Array.prototype.slice.call(arguments) });
                return "replaced result";
            };
            try {
                result = helper.fn("abcb", ...helper.args);
            } finally {
                Object.defineProperty(proto, helper.method, descriptor);
            }

            assert.equal(result, "replaced result", helper.name + " returns the result of the replaced String.prototype." + helper.method + "()");
            assert.equal(calls.length, 1, helper.name + " calls the replaced " + helper.method + "() once");
            assert.strictEqual(calls[0].self, "abcb", helper.name + " calls it with the string as this");
            assert.deepEqual(calls[0].args, helper.args, helper.name + " passes the arguments");
        });
    });
});

describe("strLastIndexOf", () => {
    it("returns the index of the last occurrence", () => {
        assert.equal(strLastIndexOf("canal", "a"), 3);
        assert.equal(strLastIndexOf("canal", "a", 2), 1);
        assert.equal(strLastIndexOf("canal", "a", 0), -1);
        assert.equal(strLastIndexOf("canal", "x"), -1);
        assert.equal(strLastIndexOf("canal", "c", -5), 0);
        assert.equal(strLastIndexOf("canal", "c", 0), 0);
        assert.equal(strLastIndexOf("canal", ""), 5);
        assert.equal(strLastIndexOf("canal", "", 2), 2);
        assert.equal(strLastIndexOf("canal", "a", undefined), 3, "an undefined position searches from the end");
        assert.equal(strLastIndexOf("canal", "a", NaN), 3, "a NaN position searches from the end");
        assert.equal(strLastIndexOf(new String("canal") as any, "a"), 3, "a String object");
    });

    it("passes the position to the value's own lastIndexOf() only when it isn't undefined", () => {
        let calls: any[] = [];
        let value: any = {
            lastIndexOf: function () {
                calls.push(Array.prototype.slice.call(arguments));
                return 1;
            }
        };

        strLastIndexOf(value, "b");
        strLastIndexOf(value, "b", undefined);
        strLastIndexOf(value, "b", 2);
        assert.deepEqual(calls, [["b"], ["b"], ["b", 2]]);

        // An array's lastIndexOf() treats an undefined fromIndex as 0, so it isn't passed one
        let arr: any = ["a", "b", "a"];
        assert.equal(strLastIndexOf(arr, "a"), 2, "searches the whole array");
        assert.equal(strLastIndexOf(arr, "a", undefined), 2, "searches the whole array for an undefined position");
        assert.equal(strLastIndexOf(arr, "a", 1), 0, "searches from the position");
    });
});
