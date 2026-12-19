/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { arrKeys } from "../../../../src/array/arrKeys";
import { arrAt } from "../../../../src/array/at";
import { arrConcat } from "../../../../src/array/concat";
import { arrEvery, arrFilter } from "../../../../src/array/every";
import { arrFill } from "../../../../src/array/fill";
import { arrFind, arrFindIndex, arrFindLast, arrFindLastIndex } from "../../../../src/array/find";
import { arrFlatMap } from "../../../../src/array/flatMap";
import { arrContains, arrIncludes } from "../../../../src/array/includes";
import { arrIndexOf, arrLastIndexOf } from "../../../../src/array/indexOf";
import { arrMap } from "../../../../src/array/map";
import { arrReduce } from "../../../../src/array/reduce";
import { arrReverse } from "../../../../src/array/reverse";
import { arrSlice } from "../../../../src/array/slice";
import { arrSome } from "../../../../src/array/some";
import { arrWith } from "../../../../src/array/with";
import { objPropertyIsEnumerable } from "../../../../src/object/property_is_enumerable";

interface IArrHelper {
    // The helper's name, for the messages
    name: string;
    fn: (value: any, ...args: any[]) => any;
    // The Array.prototype function which the helper calls
    method: string;
    // The arguments which are passed after the value
    args: any[];
    // The result for the values 1, 2, 3, 2 (an array or an array-like)
    expected: any;
    // Whether the helper has a polyfill for a runtime without the function
    hasPoly: boolean;
}

const thisArg = { limit: 2 };

function _isLimit(this: any, value: any) {
    return value === this.limit;
}

function _double(this: any, value: any) {
    return value * this.limit;
}

function _sum(total: number, value: number) {
    return total + value;
}

// The array helpers which call the value's own function, or Array.prototype's (or the polyfill) when the value doesn't
// have one
const arrHelpers: IArrHelper[] = [
    { name: "arrAt", fn: arrAt, method: "at", args: [-2], expected: 3, hasPoly: true },
    { name: "arrContains", fn: arrContains, method: "includes", args: [2, 1], expected: true, hasPoly: true },
    { name: "arrEvery", fn: arrEvery, method: "every", args: [_isLimit, thisArg], expected: false, hasPoly: false },
    { name: "arrFill", fn: arrFill, method: "fill", args: [7, 1, 3], expected: [1, 7, 7, 2], hasPoly: true },
    { name: "arrFilter", fn: arrFilter, method: "filter", args: [_isLimit, thisArg], expected: [2, 2], hasPoly: false },
    { name: "arrFind", fn: arrFind, method: "find", args: [_isLimit, thisArg], expected: 2, hasPoly: true },
    { name: "arrFindIndex", fn: arrFindIndex, method: "findIndex", args: [_isLimit, thisArg], expected: 1, hasPoly: true },
    { name: "arrFindLast", fn: arrFindLast, method: "findLast", args: [_isLimit, thisArg], expected: 2, hasPoly: true },
    { name: "arrFindLastIndex", fn: arrFindLastIndex, method: "findLastIndex", args: [_isLimit, thisArg], expected: 3, hasPoly: true },
    { name: "arrFlatMap", fn: arrFlatMap, method: "flatMap", args: [_double, thisArg], expected: [2, 4, 6, 4], hasPoly: true },
    { name: "arrIncludes", fn: arrIncludes, method: "includes", args: [1, 1], expected: false, hasPoly: true },
    { name: "arrIndexOf", fn: arrIndexOf, method: "indexOf", args: [2, 2], expected: 3, hasPoly: false },
    { name: "arrKeys", fn: arrKeys, method: "keys", args: [], expected: [0, 1, 2, 3], hasPoly: true },
    { name: "arrLastIndexOf", fn: arrLastIndexOf, method: "lastIndexOf", args: [2, 2], expected: 1, hasPoly: false },
    { name: "arrMap", fn: arrMap, method: "map", args: [_double, thisArg], expected: [2, 4, 6, 4], hasPoly: false },
    { name: "arrReduce", fn: arrReduce, method: "reduce", args: [_sum, 10], expected: 18, hasPoly: false },
    { name: "arrReverse", fn: arrReverse, method: "reverse", args: [], expected: [2, 3, 2, 1], hasPoly: false },
    { name: "arrSlice", fn: arrSlice, method: "slice", args: [1, 3], expected: [2, 3], hasPoly: false },
    { name: "arrSome", fn: arrSome, method: "some", args: [_isLimit, thisArg], expected: true, hasPoly: false },
    { name: "arrWith", fn: arrWith, method: "with", args: [1, 9], expected: [1, 9, 3, 2], hasPoly: true }
];

/**
 * Returns the result in a form which can be compared: the keys of an iterator, and the elements of an array or array-like
 */
function _getResult(result: any): any {
    let values: any[] = [];
    if (result && typeof result === "object" && typeof result.next === "function") {
        let next = result.next();
        while (!next.done) {
            values.push(next.value);
            next = result.next();
        }

        return values;
    }

    if (result && typeof result === "object" && typeof result.length === "number") {
        for (let lp = 0; lp < result.length; lp++) {
            values.push(result[lp]);
        }

        return values;
    }

    return result;
}

/**
 * Calls the helper while the function of Array.prototype is replaced (or removed, without a replacement) and restores it
 * before any assert is called
 */
function _callWithNative(helper: IArrHelper, value: any, replacement?: () => any): { result?: any, error?: any } {
    let proto: any = Array.prototype;
    let descriptor = Object.getOwnPropertyDescriptor(proto, helper.method);
    let outcome: { result?: any, error?: any } = {};
    let raw: any;

    // Created first, as a spread (which is compiled to ES5) uses Array.prototype.slice
    let fnArgs = [value].concat(helper.args);
    delete proto[helper.method];
    try {
        if (replacement) {
            proto[helper.method] = replacement;
        }

        raw = helper.fn.apply(null, fnArgs);
    } catch (e) {
        outcome.error = e;
    } finally {
        delete proto[helper.method];
        if (descriptor) {
            Object.defineProperty(proto, helper.method, descriptor);
        }
    }

    outcome.result = _getResult(raw);

    return outcome;
}

describe("array helpers which call the native function", () => {
    it("return the native function's result for an array", () => {
        arrHelpers.forEach((helper) => {
            assert.deepEqual(_getResult(helper.fn([1, 2, 3, 2], ...helper.args)), helper.expected, helper.name);
        });

        assert.deepEqual(arrConcat([1, 2], [3], [2]), [1, 2, 3, 2], "arrConcat");
    });

    it("call the value's own function, with the value as this and the arguments", () => {
        arrHelpers.forEach((helper) => {
            // An object, and an array with its own function (eg. an observable array)
            [{}, [1, 2, 3, 2]].forEach((value: any) => {
                let calls: any[] = [];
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
    });

    it("call the Array.prototype function for an array-like without the function", () => {
        arrHelpers.forEach((helper) => {
            let value: any = { length: 4, 0: 1, 1: 2, 2: 3, 3: 2 };
            assert.deepEqual(_getResult(helper.fn(value, ...helper.args)), helper.expected, helper.name + " of an array-like");

            value = { length: 4, 0: 1, 1: 2, 2: 3, 3: 2 };
            value[helper.method] = null;
            assert.deepEqual(_getResult(helper.fn(value, ...helper.args)), helper.expected, helper.name + " of an array-like whose own function is null");
        });
    });

    it("call the Array.prototype function for an empty string, a number or a boolean", () => {
        // Each has no elements
        ["", 0, false, 12.5, true].forEach((value: any) => {
            assert.deepEqual(arrMap(value, _double, thisArg), [], "arrMap of " + value);
            assert.deepEqual(arrFilter(value, _isLimit, thisArg), [], "arrFilter of " + value);
            assert.equal(arrEvery(value, _isLimit, thisArg), true, "arrEvery of " + value);
            assert.equal(arrSome(value, _isLimit, thisArg), false, "arrSome of " + value);
            assert.equal(arrFind(value, _isLimit, thisArg), undefined, "arrFind of " + value);
            assert.equal(arrFindIndex(value, _isLimit, thisArg), -1, "arrFindIndex of " + value);
            assert.equal(arrIncludes(value, 2 as any), false, "arrIncludes of " + value);
            assert.equal(arrIndexOf(value, 2 as any), -1, "arrIndexOf of " + value);
            assert.equal(arrLastIndexOf(value, 2 as any), -1, "arrLastIndexOf of " + value);
            assert.equal(arrAt(value, 0), undefined, "arrAt of " + value);
            assert.equal(arrReduce<any, any>(value, _sum, 10), 10, "arrReduce of " + value);
            assert.deepEqual(_getResult(arrKeys(value)), [], "arrKeys of " + value);
        });
    });

    it("throw a TypeError for null or undefined", () => {
        arrHelpers.forEach((helper) => {
            assert.throws(() => helper.fn(null, ...helper.args), TypeError, undefined, helper.name + " of null");
            assert.throws(() => helper.fn(undefined, ...helper.args), TypeError, undefined, helper.name + " of undefined");
        });

        assert.throws(() => arrConcat(null as any, [1]), TypeError, undefined, "arrConcat of null");
        assert.throws(() => arrConcat(undefined as any, [1]), TypeError, undefined, "arrConcat of undefined");
    });

    it("use the polyfill, or throw a TypeError without one, on a runtime without the function", () => {
        arrHelpers.forEach((helper) => {
            [[1, 2, 3, 2], { length: 4, 0: 1, 1: 2, 2: 3, 3: 2 }].forEach((value) => {
                let outcome = _callWithNative(helper, value);
                if (helper.hasPoly) {
                    assert.ok(!outcome.error, helper.name + " without " + helper.method + "() doesn't throw: " + outcome.error);
                    assert.deepEqual(outcome.result, helper.expected, helper.name + " without " + helper.method + "() returns the polyfill's result");
                } else {
                    assert.ok(outcome.error instanceof TypeError, helper.name + " without " + helper.method + "() throws a TypeError: " + outcome.error);
                }
            });
        });
    });

    it("call Array.prototype's function as it is at the call, with the value as this and the arguments", () => {
        arrHelpers.forEach((helper) => {
            [[1, 2, 3, 2], { length: 4, 0: 1, 1: 2, 2: 3, 3: 2 }].forEach((value) => {
                let selfs: any[] = [];
                let theArgs: any;

                // Replaced after the helper was loaded
                let outcome = _callWithNative(helper, value, function (this: any) {
                    selfs[selfs.length] = this;
                    theArgs = arguments;
                    return "replaced result";
                });

                assert.equal(outcome.result, "replaced result", helper.name + " returns the result of the replaced Array.prototype." + helper.method + "()");
                assert.equal(selfs.length, 1, helper.name + " calls the replaced " + helper.method + "() once");
                assert.strictEqual(selfs[0], value, helper.name + " calls it with the value as this");
                assert.deepEqual(Array.prototype.slice.call(theArgs), helper.args, helper.name + " passes the arguments");
            });
        });
    });

    it("don't depend on the function's own call or apply properties", () => {
        arrHelpers.forEach((helper) => {
            let value: any = {};
            value[helper.method] = function (this: any) {
                return this === value ? arguments.length : "wrong this";
            };

            value[helper.method].call = null;
            value[helper.method].apply = null;
            assert.equal(helper.fn(value, ...helper.args), helper.args.length, helper.name + " with null call and apply properties");

            value[helper.method].call = () => "wrong call";
            value[helper.method].apply = () => "wrong apply";
            assert.equal(helper.fn(value, ...helper.args), helper.args.length, helper.name + " with replaced call and apply properties");
        });
    });

    it("throw a TypeError when the value's own function isn't a function", () => {
        arrHelpers.forEach((helper) => {
            // An object, and an array (which would otherwise use Array.prototype's function)
            [{ length: 4, 0: 1, 1: 2, 2: 3, 3: 2 }, [1, 2, 3, 2]].forEach((value: any) => {
                value[helper.method] = "not a function";
                assert.throws(() => helper.fn(value, ...helper.args), TypeError, undefined, helper.name + " with a string as the value's own " + helper.method);
            });
        });
    });

    it("read the value's own function once to check it and once to call it", () => {
        arrHelpers.forEach((helper) => {
            let reads = 0;
            let value: any = {};
            Object.defineProperty(value, helper.method, {
                get: function () {
                    reads++;
                    return function () {
                        return "own result";
                    };
                }
            });

            assert.equal(helper.fn(value, ...helper.args), "own result", helper.name + " returns the result of the value's own " + helper.method + "()");
            assert.equal(reads, 2, helper.name + " reads the value's own " + helper.method);
        });
    });
});

describe("the arguments which the array helpers pass to the native function", () => {
    function _recorder(method: string, calls: any[][]): any {
        let value: any = {};
        value[method] = function () {
            calls.push(Array.prototype.slice.call(arguments));
            return 0;
        };

        return value;
    }

    it("an optional argument which wasn't passed is undefined", () => {
        let calls: any[][] = [];

        arrMap(_recorder("map", calls), _double);
        assert.deepEqual(calls.pop(), [_double, undefined], "arrMap without a thisArg");

        arrIndexOf(_recorder("indexOf", calls), 2);
        assert.deepEqual(calls.pop(), [2, undefined], "arrIndexOf without a fromIndex");

        arrFill(_recorder("fill", calls), 2);
        assert.deepEqual(calls.pop(), [2, undefined, undefined], "arrFill without a start and end");
    });

    it("arrSlice only passes the start and end when they were given", () => {
        let calls: any[][] = [];
        let value = _recorder("slice", calls);

        arrSlice(value);
        arrSlice(value, 1);
        arrSlice(value, undefined, 2);
        arrSlice(value, 1, undefined);
        assert.deepEqual(calls, [[], [1], [undefined, 2], [1, undefined]]);
    });

    it("arrLastIndexOf only passes the fromIndex when it was given", () => {
        let calls: any[][] = [];
        let value = _recorder("lastIndexOf", calls);

        arrLastIndexOf(value, 2);
        arrLastIndexOf(value, 2, undefined);
        arrLastIndexOf(value, 2, 1);
        assert.deepEqual(calls, [[2], [2, undefined], [2, 1]]);

        // Like the native function undefined searches from index 0, rather than from the end
        assert.equal(arrLastIndexOf([2, 1, 2], 2), 2, "searches from the end");
        assert.equal(arrLastIndexOf([2, 1, 2], 2, undefined), 0, "undefined is index 0");
        assert.equal(arrLastIndexOf([2, 1, 2], 2, 1), 0, "searches from the index");
    });

    it("arrReduce only passes the initial value when it was given", () => {
        let calls: any[][] = [];
        let value = _recorder("reduce", calls);

        arrReduce(value, _sum);
        arrReduce(value, _sum, undefined);
        arrReduce(value, _sum, 1);
        assert.deepEqual(calls, [[_sum], [_sum, undefined], [_sum, 1]]);

        // Like the native function undefined is an initial value, so only a call without one throws for an empty array
        assert.throws(() => arrReduce([], _sum), TypeError);
        assert.equal(arrReduce([], _sum, undefined), undefined);
        assert.ok(isNaN(arrReduce([1, 2], _sum, undefined) as any), "undefined + 1 + 2");
        assert.equal(arrReduce([1, 2], _sum), 3);
    });

    it("arrReduce passes the arguments as they were given without a callbackfn, or with more than an initial value", () => {
        let calls: any[][] = [];
        let value = _recorder("reduce", calls);

        (arrReduce as any)(value);
        (arrReduce as any)(value, _sum, 1, 2);
        (arrReduce as any)(value, _sum, undefined, undefined);
        assert.deepEqual(calls, [[], [_sum, 1, 2], [_sum, undefined, undefined]]);

        // Like the native function a call without a callbackfn throws, and the arguments after the initial value are not used
        assert.throws(() => (arrReduce as any)([1, 2]), TypeError);
        assert.equal((arrReduce as any)([1, 2], _sum, 10, 20), 13);
        assert.equal((arrReduce as any)({ length: 2, 0: 1, 1: 2 }, _sum, 10, 20), 13);
    });

    it("arrConcat passes every item, including undefined", () => {
        let calls: any[][] = [];
        let value = _recorder("concat", calls);

        arrConcat(value);
        arrConcat(value, undefined as any);
        arrConcat(value, 1, [2], 3, 4, 5);
        assert.deepEqual(calls, [[], [undefined], [1, [2], 3, 4, 5]]);

        assert.deepEqual(arrConcat<any>([1]), [1]);
        assert.deepEqual(arrConcat<any>([1], undefined), [1, undefined]);
        assert.deepEqual(arrConcat<any>([1], [2, 3], 4, [[5]]), [1, 2, 3, 4, [5]]);

        // The value is an item of the result when it isn't an array, like Array.prototype.concat.call()
        let arrayLike: any = { length: 1, 0: "a" };
        let result: any[] = arrConcat(arrayLike, [1]);
        assert.equal(result.length, 2);
        assert.strictEqual(result[0], arrayLike);
        assert.equal(result[1], 1);
    });
});

describe("objPropertyIsEnumerable", () => {
    it("calls the value's own function, with the value as this and the property", () => {
        let calls: any[] = [];
        let value: any = {
            a: 1,
            propertyIsEnumerable: function () {
                calls.push({ self: this, args: Array.prototype.slice.call(arguments) });
                return "own result";
            }
        };

        assert.equal(objPropertyIsEnumerable(value, "a"), "own result" as any);
        assert.equal(calls.length, 1);
        assert.strictEqual(calls[0].self, value);
        assert.deepEqual(calls[0].args, ["a"]);
    });

    it("uses the helper for a value without the function", () => {
        let value = Object.create(null);
        value.a = 1;
        Object.defineProperty(value, "b", { value: 2, enumerable: false });

        assert.equal(objPropertyIsEnumerable(value, "a"), true, "an enumerable property");
        assert.equal(objPropertyIsEnumerable(value, "b"), false, "a property which isn't enumerable");
        assert.equal(objPropertyIsEnumerable(value, "c"), false, "a missing property");
        assert.equal(objPropertyIsEnumerable(null, "a"), false, "null");
        assert.equal(objPropertyIsEnumerable(undefined, "a"), false, "undefined");
    });
});
