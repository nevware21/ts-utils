/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { arrAppend } from "../../../../src/array/append";
import { arrChunk } from "../../../../src/array/chunk";
import { arrCompact } from "../../../../src/array/compact";
import { arrFind, arrFindIndex, arrFindLast, arrFindLastIndex } from "../../../../src/array/find";
import { arrFlatten } from "../../../../src/array/flatten";
import { arrFrom } from "../../../../src/array/from";
import { arrGroupBy } from "../../../../src/array/groupBy";
import { arrSome } from "../../../../src/array/some";
import { arrForEach } from "../../../../src/array/forEach";
import { STOP_ITERATION } from "../../../../src/helpers/stop_iteration";
import { arrContains, arrIncludes } from "../../../../src/array/includes";
import { arrIndexOf, arrLastIndexOf } from "../../../../src/array/indexOf";
import { arrEvery, arrFilter } from "../../../../src/array/every";
import { arrMap } from "../../../../src/array/map";
import { ArrFromMapFn, ArrMapCallbackFn } from "../../../../src/array/callbacks";
import { arrReduce, ArrReduceCallbackFn } from "../../../../src/array/reduce";
import { arrSlice } from "../../../../src/array/slice";
import { arrUnique } from "../../../../src/array/unique";
import { dumpObj } from "../../../../src/helpers/diagnostics";

describe("array helpers", () => {
    describe("arrForEach", () => {
        it("Validate passing null values doesn't throw", () => {
            arrForEach(null, null);
            arrForEach(null, null, null);
            assert.ok(true, "Passing null values");
        });
    
        it("Validate passing undefined values doesn't throw", () => {
            arrForEach(undefined, undefined);
            arrForEach(undefined, undefined, undefined);
            assert.ok(true, "Passing null values");
        });
    
        it("Validate passing undefined callback doesn't throw", () => {
            arrForEach([], undefined);
            arrForEach([], undefined, undefined);
            assert.ok(true, "Passing null values");
        });
    
        it("Validate passing processing all entries", () => {
            let values = [ 1, 2, 3, 4 ];
            let cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
            });
    
            assert.equal(cnt, 4, "Expecting 4 callbacks");
        });

        it("example 3 - array like", () => {
            const arrayLike = {
                length: 3,
                0: 2,
                1: 7.3,
                2: 4
            };

            let cnt = 0;
            arrForEach(arrayLike, (value) => {
                cnt++;
            });

            assert.equal(cnt, 3, "Expecting 3 callbacks");
        });

    
        it("Validate passing processing all entries even when invalid or missing", () => {
            let values = [ 1, 2, 3, null, 4, undefined ];
            let expected = values.length;
            let cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
            });
    
            assert.equal(cnt, expected, "Expecting " + expected + " callbacks");
    
            // validate deleting an entry
            values = [ 1, 2, 3, null, 4, undefined ];
            expected = values.length;
            delete values[1];
            expected --;
    
            cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
            });
    
            assert.equal(cnt, expected, "Expecting " + expected + " callbacks after deleting");
    
            values = [ 1, 2, 3, null, 4, undefined ];
            expected = values.length;
            cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
                if (cnt > 2) {
                    // delete older entries
                    delete values[cnt-2];
                }
            });
    
            assert.equal(cnt, expected, "Expecting " + expected + " callbacks after deleting already visited entries");
        });
    
        it("Validate stopping iteration ", () => {
            let values = [ 1, 2, -1, 4 ];
            let cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
                if (value < 0) {
                    return -1;
                }
            });
    
            assert.equal(cnt, 3, "Expecting 3 callbacks");
    
            values = [ -1, 2, 3, 4 ];
            cnt = 0;
            arrForEach(values, (value) => {
                cnt++;
                if (value < 0) {
                    return -1;
                }
            });
    
            assert.equal(cnt, 1, "Expecting 1 callback");
        });

        it("Checking all params", () => {
            let values = [ 1, 2, 3, 4, 5 ];
            let result: number[] = [];
            let cnt = 0;
            arrForEach(values, (value, idx, theArray) => {
                assert.equal(values, theArray, "Check that the passed array is the actual array");
                assert.equal(value, values[idx], "Check that the passed value is the expected value");
                assert.equal(value, idx + 1, "Check the expected value matches");
                result.push(value);
                cnt++;
            });

            assert.equal(cnt, 5, "Check that we iterated the correct number of times");
            assert.equal(result.length, 5, "Check that the resulting array matches");
            for (let lp = 0; lp < result.length; lp++) {
                assert.equal(result[lp], values[lp], "Check that the resulting array matches");
            }

        });

        it("Validate falsy thisArg values are used correctly (not replaced by array)", () => {
            const arr = [1, 2, 3];
            let capturedThis: any;


            // omitted thisArg → falls back to the array
            arrForEach(arr, function(this: any) {
                capturedThis = this;
            });
            assert.strictEqual(capturedThis, arr, "omitting thisArg should use the array as this");

            // explicit undefined → same as omitted
            arrForEach(arr, function(this: any) {
                capturedThis = this;
            }, undefined);
            assert.strictEqual(capturedThis, arr, "explicit undefined thisArg should use the array as this");

            // null → same as undefined, falls back to array
            arrForEach(arr, function(this: any) {
                capturedThis = this;
            }, null);
            assert.strictEqual(capturedThis, arr, "null thisArg should use the array as this");

            // falsy-but-not-null/undefined values are used as-is
            arrForEach(arr, function(this: any) {
                capturedThis = this;
            }, 0);
            assert.strictEqual(capturedThis, 0, "thisArg of 0 should be used as-is");

            arrForEach(arr, function(this: any) {
                capturedThis = this;
            }, "");
            assert.strictEqual(capturedThis, "", "thisArg of empty string should be used as-is");

            arrForEach(arr, function(this: any) {
                capturedThis = this;
            }, false);
            assert.strictEqual(capturedThis, false, "thisArg of false should be used as-is");
        });

        it("converts the length of an array like object like the native forEach", () => {
            function _visits(value: any, expected: number[]) {
                let visited: number[] = [];
                arrForEach(value, (item: any, idx: number) => {
                    visited.push(idx);

                    // Stop once the expected number of values are visited (or after the first value when none are
                    // expected), so a length which is too long fails rather than taking forever
                    if (visited.length >= (expected.length || 1)) {
                        return -1;
                    }
                });

                return visited;
            }

            function _checkVisits(value: any, expected: number[], checkNative: boolean) {
                assert.deepEqual(_visits(value, expected), expected, "Checking the visited indexes for a length of " + dumpObj(value.length));
                if (checkNative) {
                    let nativeVisits: number[] = [];
                    Array.prototype.forEach.call(value, (item: any, idx: number) => {
                        nativeVisits.push(idx);
                    });
                    assert.deepEqual(nativeVisits, expected, "Checking the native visited indexes for a length of " + dumpObj(value.length));
                }
            }

            // A length which is negative or 2^32 or more was converted with ">>> 0", so it wrapped around, eg. -1 was
            // 4294967295 (which effectively never ended), -4294967295 was 1 and 4294967297 was 1
            _checkVisits({ length: -1, 0: "a" }, [], true);
            _checkVisits({ length: -4294967295, 0: "a", 1: "b" }, [], true);
            _checkVisits({ length: 2.5, 0: "a", 1: "b", 2: "c" }, [0, 1], true);
            _checkVisits({ length: "2", 0: "a", 1: "b", 2: "c" }, [0, 1], true);
            _checkVisits({ length: NaN, 0: "a" }, [], true);
            _checkVisits({ 0: "a" }, [], true);

            // The native forEach would check every index up to the length, so it is only compared for the shorter lengths
            _checkVisits({ length: 4294967297, 0: "a", 1: "b", 2: "c" }, [0, 1, 2], false);
        });

        it("STOP_ITERATION is -1", () => {
            assert.strictEqual(STOP_ITERATION, -1);
        });

        it("stops when the callback returns STOP_ITERATION or -1", () => {
            let visited: string[] = [];
            arrForEach(["a", "b", "c"], (value) => {
                visited.push(value);
                if (value === "b") {
                    return STOP_ITERATION;
                }
            });

            assert.deepEqual(visited, ["a", "b"], "STOP_ITERATION stops the iteration");

            visited = [];
            arrForEach(["a", "b", "c"], (value) => {
                visited.push(value);
                if (value === "a") {
                    return -1;
                }
            });

            assert.deepEqual(visited, ["a"], "-1 stops the iteration");

            visited = [];
            arrForEach({ length: 3, 0: "a", 1: "b", 2: "c" }, (value, idx) => {
                visited.push(value);
                return idx === 1 ? STOP_ITERATION : undefined;
            });

            assert.deepEqual(visited, ["a", "b"], "STOP_ITERATION stops the iteration of an array like object");
        });

        it("doesn't stop when the callback returns nothing or any other value", () => {
            const values = [{ key: "a" }, { key: "b" }, { key: "c" }];
            let visited: string[] = [];

            arrForEach(values, (value) => {
                visited.push(value.key);
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning nothing");

            const byKey = new Map<string, { key: string }>();
            arrForEach(values, (value) => byKey.set(value.key, value));
            assert.equal(byKey.size, 3, "Returning a Map");

            visited = [];
            arrForEach(values, (value) => visited.push(value.key) > 1 && value.key === "b");
            assert.deepEqual(visited, ["a", "b", "c"], "Returning a boolean");

            visited = [];
            arrForEach(values, (value) => {
                visited.push(value.key);
                return -2;
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning a number which isn't -1 (eg. -2)");

            visited = [];
            arrForEach(values, (value) => {
                visited.push(value.key);
                return "-1";
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning the string \"-1\"");
        });
    });

    describe("arrAppend", () => {
        it("returns the same array instance", () => {
            let target = [1];
            let result = arrAppend(target, [2, 3]);

            assert.strictEqual(result, target, "arrAppend should return the same array instance");
            assert.deepEqual(target, [1, 2, 3]);
        });

        it("Validate passing null values doesn't throw", () => {
            let target = arrAppend(null, null);
            assert.ok(true, "Passing null values");
            assert.equal(target, null, "Validate the target is returned");
            assert.equal(arrAppend(null, []), null, "Expected null response");
        });
    
        it("Validate passing undefined values doesn't throw", () => {
            let target = arrAppend(undefined, undefined);
            assert.ok(true, "Passing null values");
            assert.equal(target, undefined, "Validate the target is returned");
            assert.equal(arrAppend(undefined, []), null, "Expected null response");
        });

        it("Validate passing undefined values doesn't throw", () => {
            let target = arrAppend(undefined, undefined);
            assert.ok(true, "Passing null values");
            assert.equal(target, undefined, "Validate the target is returned");
            assert.equal(arrAppend(undefined, []), undefined, "Expected undefined response");
        });

        it("Should throw when passed target is not an array", () => {
            _expectThrow(() => {
                arrAppend({} as any, null);
            });
            _expectThrow(() => {
                arrAppend({} as any, []);
            });

            _expectThrow(() => {
                arrAppend("" as any, null);
            });
            _expectThrow(() => {
                arrAppend("" as any, []);
            });

            _expectThrow(() => {
                arrAppend(0 as any, null);
            });
            _expectThrow(() => {
                arrAppend(0 as any, []);
            });
        });

        it("Validate appending a single value", () => {
            let target: any[] = arrAppend([], undefined);
            assert.equal(target.length, 0, "Should have no elements");

            target = arrAppend([], 0);
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 0, "Should have value of zero");

            target = arrAppend([1], undefined);
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");

            target = arrAppend([1], 2);
            assert.equal(target.length, 2, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");
            assert.equal(target[1], 2, "Should have value of 2");
        });

        it("Validate appending null and an object which has a forEach() but isn't a Map or Set", () => {
            assert.deepEqual(arrAppend([1], null), [1, null], "null is appended as-is");

            let forEachCalls = 0;
            let withForEach = {
                forEach: (callback: (value: any, key: any) => void) => {
                    forEachCalls++;
                    callback(2, 0);
                }
            };

            let target = arrAppend([1], withForEach as any);
            assert.equal(target.length, 2, "Should have 2 elements");
            assert.strictEqual(target[1], withForEach, "The object itself is appended");
            assert.equal(forEachCalls, 0, "Its forEach() was not called");
        });

        it("Validate appending values", () => {
            let target = arrAppend([], [] as number[]);
            assert.equal(target.length, 0, "Should have no elements");

            target = arrAppend([], [0]);
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 0, "Should have value of zero");

            target = arrAppend([1], []);
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");

            target = arrAppend([1], [2]);
            assert.equal(target.length, 2, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");
            assert.equal(target[1], 2, "Should have value of 2");
        });

        it("Validate with iterator", () => {
            let target = arrAppend([], ([] as number[]).values());
            assert.equal(target.length, 0, "Should have no elements");

            target = arrAppend([], [0].values());
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 0, "Should have value of zero");

            target = arrAppend([1], [].keys());
            assert.equal(target.length, 1, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");

            target = arrAppend([1], [2].values());
            assert.equal(target.length, 2, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");
            assert.equal(target[1], 2, "Should have value of 2");

            target = arrAppend([1], [2].keys());
            assert.equal(target.length, 2, "Should have 1 element");
            assert.equal(target[0], 1, "Should have value of 1");
            assert.equal(target[1], 0, "Should have value of 0 (the index from the first element)");
        });

        it("Validate appending an iterator of the target, every value is read before any are appended", () => {
            let target = [1, 2];
            let nextCalls = 0;

            // An iterator of the target's values (reading its current length, like the array iterator), which throws
            // (rather than never finishing) when the values which are appended are also read
            let iterator = {
                next: () => {
                    if (nextCalls++ > 10) {
                        throw new Error("The appended values were also read");
                    }

                    return (nextCalls <= target.length ? { value: target[nextCalls - 1], done: false } : { value: undefined, done: true }) as IteratorResult<number>;
                }
            };

            assert.deepEqual(arrAppend(target, iterator), [1, 2, 1, 2]);
            assert.equal(nextCalls, 3, "next() was called for each value and once more for done");
        });

        it("Validate appending an array with more values than apply() accepts as arguments", () => {
            // More arguments than apply() accepts on every runtime (eg. V8 ~125,000, SpiderMonkey 500,000)
            let values: number[] = [];
            for (let lp = 0; lp < 1000000; lp++) {
                values.push(lp);
            }

            let target = arrAppend([-1], values);
            assert.equal(target.length, 1000001, "Every value was appended");
            assert.equal(target[0], -1);
            assert.equal(target[1], 0);
            assert.equal(target[1000000], 999999);
        });

        it("Validate appending a large array to itself appends its values once", () => {
            let target: number[] = [];
            for (let lp = 0; lp < 1000000; lp++) {
                target.push(lp);
            }

            // When each value is pushed the length is read once (like apply()), so the appended values aren't also appended
            assert.equal(arrAppend(target, target), target);
            assert.equal(target.length, 2000000, "The values were appended once");
            assert.equal(target[1000000], 0);
            assert.equal(target[1999999], 999999);
        });

        it("Validate the values of an iterator are appended with one push() call, like spread", () => {
            let target: any = [0];
            let pushCalls: any[][] = [];
            target.push = function () {
                pushCalls.push(Array.prototype.slice.call(arguments));
                return Array.prototype.push.apply(this, arguments);
            };

            let values = [1, 2, 3];
            let idx = 0;
            let iterator = {
                next: () => (idx < values.length ? { value: values[idx++], done: false } : { value: undefined, done: true }) as IteratorResult<number>
            };

            assert.deepEqual(Array.prototype.slice.call(arrAppend(target, iterator)), [0, 1, 2, 3]);
            assert.deepEqual(pushCalls, [[1, 2, 3]], "push() was called once with every value");
        });

        it("Validate an error from push() which isn't a RangeError is thrown, without pushing or reading the values again", () => {
            // A push() which appends its values and then throws for a call with more than one value
            let target: any = [0];
            target.push = function () {
                Array.prototype.push.apply(this, arguments);
                if (arguments.length > 1) {
                    throw new Error("push");
                }

                return this.length;
            };

            let reads = 0;
            let values: any = [1, 2];
            Object.defineProperty(values, 0, {
                get: () => {
                    reads++;
                    return 1;
                },
                enumerable: true
            });

            assert.throws(() => arrAppend(target, values), Error, "push");
            assert.deepEqual(Array.prototype.slice.call(target), [0, 1, 2], "The values were pushed once, like target.push(...values)");
            assert.equal(reads, 1, "The value's getter was read once");
        });

        it("Validate a RangeError (more values than apply() accepts as arguments) pushes each value", () => {
            // A push() which (like apply() with too many arguments) throws a RangeError for a call with more than one value
            let target: any = [0];
            let pushCalls: any[][] = [];
            target.push = function () {
                pushCalls.push(Array.prototype.slice.call(arguments));
                if (arguments.length > 1) {
                    throw new RangeError("too many arguments");
                }

                return Array.prototype.push.apply(this, arguments);
            };

            assert.deepEqual(Array.prototype.slice.call(arrAppend(target, [1, 2])), [0, 1, 2]);
            assert.deepEqual(pushCalls, [[1, 2], [1], [2]], "Each value was pushed after the RangeError");
        });
    });

    describe("arrIndexOf", () => {

        it("with no args", () => {
            _expectThrow(() => {
                (arrIndexOf as any)();
            });
        });

        it("null / undefined", () => {
            _expectThrow(() => {
                arrIndexOf(null as any, null);
            });

            _expectThrow(() => {
                arrIndexOf(undefined as any, null);
            });
        });

        it("simple example 1", () => {
            const array = [2, 9, 9];
            assert.equal(arrIndexOf(array, 2), 0);
            assert.equal(arrIndexOf(array, 7), -1);
            assert.equal(arrIndexOf(array, 9, 2), 2);
            assert.equal(arrIndexOf(array, 2, -1), -1);
            assert.equal(arrIndexOf(array, 2, -3), 0);
        });
        
        it("example 2", () => {
            let indices: number[] = [];
            const array = ["a", "b", "a", "c", "a", "d"];
            const element = "a";
            let idx = arrIndexOf(array, element);
            while (idx !== -1) {
                indices.push(idx);
                idx = arrIndexOf(array, element, idx + 1);
            }

            assert.equal(indices.length, 3, "checking length");
            assert.equal(indices[0], 0, "1st");
            assert.equal(indices[1], 2, "2dn");
            assert.equal(indices[2], 4, "3rd");
        });

        it("example 3", () => {
            function updateVegetablesCollection (veggies: string[], veggie: string) {
                if (arrIndexOf(veggies, veggie) === -1) {
                    veggies.push(veggie);
                }
            }
            
            let veggies = ["potato", "tomato", "chillies", "green-pepper"];
            
            updateVegetablesCollection(veggies, "spinach");

            assert.equal(veggies.length, 5, "checking length - " + dumpObj(veggies));
            assert.equal(veggies[0], "potato");
            assert.equal(veggies[1], "tomato");
            assert.equal(veggies[2], "chillies");
            assert.equal(veggies[3], "green-pepper");
            assert.equal(veggies[4], "spinach");

            // New veggies collection is : potato,tomato,chillies,green-pepper,spinach
            updateVegetablesCollection(veggies, "spinach");
            assert.equal(veggies.length, 5, "checking length 2 - " + dumpObj(veggies));
            assert.equal(veggies[0], "potato");
            assert.equal(veggies[1], "tomato");
            assert.equal(veggies[2], "chillies");
            assert.equal(veggies[3], "green-pepper");
            assert.equal(veggies[4], "spinach");
        });

        it("array like", () => {
            let arrayLike = {
                length: 3,
                0: "potato",
                1: "tomato",
                2: "chillies",
                3: "green-pepper"
            };

            assert.equal(arrIndexOf(arrayLike, "potato"), 0);
            assert.equal(arrIndexOf(arrayLike, "tomato"), 1);
            assert.equal(arrIndexOf(arrayLike, "chillies"), 2);
            assert.equal(arrIndexOf(arrayLike, "green-pepper"), -1);
        });
    });

    describe("arrLastIndexOf", () => {

        it("with no args", () => {
            _expectThrow(() => {
                (arrLastIndexOf as any)();
            });
        });

        it("null / undefined", () => {
            _expectThrow(() => {
                arrLastIndexOf(null as any, null);
            });

            _expectThrow(() => {
                arrLastIndexOf(undefined as any, null);
            });
        });

        it("simple example 1", () => {
            const array = [2, 5, 9, 2];
            assert.equal(arrLastIndexOf(array, 2), 3);
            assert.equal(arrLastIndexOf(array, 7), -1);
            assert.equal(arrLastIndexOf(array, 2, 3), 3);
            assert.equal(arrLastIndexOf(array, 2, 2), 0);
            assert.equal(arrLastIndexOf(array, 2, -2), 0);
            assert.equal(arrLastIndexOf(array, 2, -1), 3);
        });
        
        it("example 2", () => {
            let indices: number[] = [];
            const array = ["a", "b", "a", "c", "a", "d"];
            const element = "a";
            let idx = arrLastIndexOf(array, element);
            while (idx !== -1) {
                indices.push(idx);
                idx = arrLastIndexOf(array, element, idx ? idx - 1 : -(array.length + 1));
            }

            assert.equal(indices.length, 3, "checking length");
            assert.equal(indices[0], 4, "1st");
            assert.equal(indices[1], 2, "2dn");
            assert.equal(indices[2], 0, "3rd");
        });

        it("example 3", () => {
            function updateVegetablesCollection (veggies: string[], veggie: string) {
                if (arrLastIndexOf(veggies, veggie) === -1) {
                    veggies.push(veggie);
                }
            }
            
            let veggies = ["potato", "tomato", "chillies", "green-pepper"];
            
            updateVegetablesCollection(veggies, "spinach");

            assert.equal(veggies.length, 5, "checking length - " + dumpObj(veggies));
            assert.equal(veggies[0], "potato");
            assert.equal(veggies[1], "tomato");
            assert.equal(veggies[2], "chillies");
            assert.equal(veggies[3], "green-pepper");
            assert.equal(veggies[4], "spinach");

            // New veggies collection is : potato,tomato,chillies,green-pepper,spinach
            updateVegetablesCollection(veggies, "spinach");
            assert.equal(veggies.length, 5, "checking length 2 - " + dumpObj(veggies));
            assert.equal(veggies[0], "potato");
            assert.equal(veggies[1], "tomato");
            assert.equal(veggies[2], "chillies");
            assert.equal(veggies[3], "green-pepper");
            assert.equal(veggies[4], "spinach");
        });

        it("array like", () => {
            let arrayLike = {
                length: 3,
                0: "potato",
                1: "tomato",
                2: "chillies",
                3: "green-pepper"
            };

            assert.equal(arrLastIndexOf(arrayLike, "potato"), 0);
            assert.equal(arrLastIndexOf(arrayLike, "tomato"), 1);
            assert.equal(arrLastIndexOf(arrayLike, "chillies"), 2);
            assert.equal(arrLastIndexOf(arrayLike, "green-pepper"), -1);
        });
    });

    describe("arrReduce", () => {
        it("example", () => {

            const getMax = (a: number, b: number) => Math.max(a, b);

            // callback is invoked for each element in the array starting at index 0
            assert.equal(arrReduce([1, 100], getMax, 50), 100);
            assert.equal(arrReduce([    50], getMax, 10), 50); // 50

            // callback is invoked once for element at index 1
            assert.equal(arrReduce([1, 100], getMax), 100);     // 100

            // callback is not invoked
            assert.equal(arrReduce([    50], getMax), 50);     // 50
            assert.equal(arrReduce([      ], getMax, 1), 1);  // 1
            _expectThrow(() => {
                arrReduce([      ], getMax);     // TypeError
            });
        });

        it("array like", () => {
            let arrayLike = {
                length: 3,
                0: 1,
                1: 50,
                2: 100,
                3: 200
            };

            const getMax = (a: number, b: number) => Math.max(a, b);

            assert.equal(arrReduce(arrayLike, getMax), 100);

            assert.equal(arrReduce({
                length: 3,
                0: 1,
                1: 50,
                3: 200
            }, getMax), 50);
        });


        it("returns the type of the initial value, like the native reduce()", () => {
            const rows = [{ amount: 1 }, { amount: 2 }, { amount: 3 }];
            const total: number = arrReduce(rows, (sum, row) => sum + row.amount, 0);
            assert.equal(total, 6, "A number from an initial value of 0");

            const joined: string = arrReduce(["a", "b", "c"], (prev, value) => prev + value);
            assert.equal(joined, "abc", "The type of the elements without an initial value");

            const longest: string = arrReduce(["ab", "abc", "a"], (prev, value) => value.length > prev.length ? value : prev, "");
            assert.equal(longest, "abc", "The type of the elements with an initial value of the same type");
        });

        it("accepts the signature of earlier versions", () => {
            const lastLength: number = arrReduce<string, number>(["ab", "c"], (prev, value) => value.length);
            assert.equal(lastLength, 1, "Both type arguments without an initial value");

            const reducer: ArrReduceCallbackFn<string, string> = (prev, value) => prev + value;
            const initialValue: string | undefined = "x";
            assert.equal(arrReduce(["a", "b"], reducer, initialValue), "xab", "An optional initial value");
        });
    });

    describe("arrMap", () => {
        it("example", () => {
            const kvArray = [
                { key: 1, value: 10 },
                { key: 2, value: 20 },
                { key: 3, value: 30 }
            ];

            const reformattedArray = arrMap(kvArray, ({ key, value}) => ({ [key]: value }));

            assert.equal(reformattedArray.length, 3);
            assert.equal(JSON.stringify(reformattedArray), "[{\"1\":10},{\"2\":20},{\"3\":30}]");
            assert.equal(JSON.stringify(kvArray), "[{\"key\":1,\"value\":10},{\"key\":2,\"value\":20},{\"key\":3,\"value\":30}]");

            // kvArray is still:
            // [{key: 1, value: 10},
            //  {key: 2, value: 20},
            //  {key: 3, value: 30}]
        });

        it("array like", () => {
            const kvArray = {
                length: 3,
                0: { key: 1, value: 10 },
                1: { key: 2, value: 20 },
                2: { key: 3, value: 30 }
            };

            const reformattedArray = arrMap(kvArray, ({ key, value}) => ({ [key]: value }));

            assert.equal(reformattedArray.length, 3);
            assert.equal(JSON.stringify(reformattedArray), "[{\"1\":10},{\"2\":20},{\"3\":30}]");
            assert.equal(JSON.stringify(kvArray), "{\"0\":{\"key\":1,\"value\":10},\"1\":{\"key\":2,\"value\":20},\"2\":{\"key\":3,\"value\":30},\"length\":3}");

            // kvArray is still:
            // [{key: 1, value: 10},
            //  {key: 2, value: 20},
            //  {key: 3, value: 30}]
        });

        it("callbacks with and without the index and the array", () => {
            const values = ["a", "b", "c"];

            // Only the value
            assert.deepEqual(arrMap(values, (value) => value.toUpperCase()), ["A", "B", "C"]);

            // The value and the index
            assert.deepEqual(arrMap(values, (value, idx) => value + idx), ["a0", "b1", "c2"]);

            // The value, the index and the array
            assert.deepEqual(arrMap(values, (value, idx, theArray) => value + idx + theArray.length), ["a03", "b13", "c23"]);
            arrMap(values, (value, idx, theArray) => {
                assert.strictEqual(theArray, values, "The array is passed to the callback");
                return value;
            });

            // With the types of the index and the array
            assert.deepEqual(arrMap(values, (value: string, idx: number, theArray: string[]) => theArray[idx] === value), [true, true, true]);

            // An array like object is passed to the callback as the array
            const arrayLike = { length: 2, 0: "x", 1: "y" };
            assert.deepEqual(arrMap(arrayLike, (value, idx, theArray) => value + idx + theArray.length), ["x02", "y12"]);
        });

        it("ArrMapCallbackFn callbacks with and without the index and the array", () => {
            const values = ["a", "b"];
            const upper: ArrMapCallbackFn<string> = (value) => value.toUpperCase();
            const withIdx: ArrMapCallbackFn<string> = (value, idx, theArray) => value + idx + theArray.length;

            assert.deepEqual(arrMap(values, upper), ["A", "B"]);
            assert.deepEqual(arrMap(values, withIdx), ["a02", "b12"]);

            // Code which calls the callback itself passes every argument
            assert.equal(upper("c", 0, values), "C");
            assert.equal(withIdx("c", 5, values), "c52");
        });
    });

    describe("arrEvery", () => {
        it("example", () => {
            function isBigEnough<T>(element: T, index: number, array: T[]) {
                return (element as any) >= 10;
            }

            assert.equal(arrEvery([12, 5, 8, 130, 44], isBigEnough), false); // false
            assert.equal(arrEvery([12, 54, 18, 130, 44], isBigEnough), true); // true

            const isSubset = <T>(array1: T[], array2: T[]) => arrEvery(array2, (element) => arrIncludes(array1, element));
          
            assert.equal(isSubset([1, 2, 3, 4, 5, 6, 7], [5, 7, 6]), true);
            assert.equal(isSubset([1, 2, 3, 4, 5, 6, 7], [5, 8, 7]), false);

            // eslint-disable-next-line no-sparse-arrays
            assert.equal(arrEvery([1, , 3], (x) => x !== undefined), true);

            // eslint-disable-next-line no-sparse-arrays
            assert.equal(arrEvery([2, , 2], (x) => x === 2), true);
        });

        it("array like", () => {
            function isBigEnough<T>(element: T, index: number, array: T[]) {
                return (element as any) >= 10;
            }

            assert.equal(arrEvery({ length: 5, 0: 12, 1: 5, 2: 8, 3: 130, 4: 44 }, isBigEnough), false); // false
            assert.equal(arrEvery({ length: 5, 0: 12, 1: 54, 2: 18, 3: 130, 4: 44 }, isBigEnough), true); // true

            const isSubset = <T>(array1: ArrayLike<T>, array2: ArrayLike<T>) => arrEvery(array2, (element) => arrIncludes(array1, element));
          
            assert.equal(isSubset([1, 2, 3, 4, 5, 6, 7], { length: 3, 0: 5, 1: 7, 2: 6}), true);
            assert.equal(isSubset([1, 2, 3, 4, 5, 6, 7], { length: 3, 0: 5, 1: 8, 2: 7}), false);

            assert.equal(isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, [ 5, 7, 6 ]), true);
            assert.equal(isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, [5, 8, 7]), false);

            assert.equal(isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, { length: 3, 0: 5, 1: 7, 2: 6}), true);
            assert.equal(isSubset({ length: 7, 0: 1, 1: 2, 2: 3, 3: 4, 4: 5, 5: 6, 6: 7 }, { length: 3, 0: 5, 1: 8, 2: 7}), false);

            // eslint-disable-next-line no-sparse-arrays
            assert.equal(arrEvery({ length: 3, 0: 1, 2: 3 }, (x) => x !== undefined), true);

            // eslint-disable-next-line no-sparse-arrays
            assert.equal(arrEvery({ length: 3, 0: 2, 2: 2}, (x) => x === 2), true);
        });

        it("narrows the array only with a type guard callback, like the native every()", () => {
            const values: Array<string | null> = ["a", "b"];
            if (arrEvery(values, (value): value is string => value !== null)) {
                const names: string[] = values;
                assert.deepEqual(names, ["a", "b"], "A type guard callback narrows the array");
            } else {
                assert.fail("Every value is a string");
            }

            const readonlyValues: ReadonlyArray<string | null> = ["a", null];
            if (!arrEvery(readonlyValues, (value): value is string => value !== null)) {
                const same: ReadonlyArray<string | null> = readonlyValues;
                assert.equal(same.length, 2, "Where it returns false the array keeps its type");
            } else {
                const names: ReadonlyArray<string> = readonlyValues;
                assert.fail("Not every value is a string: " + names.length);
            }

            // Any other callback returns a boolean, so where it returns false the array isn't never
            const numbers: number[] = [1, -1];
            if (!arrEvery(numbers, (value) => value > 0)) {
                assert.equal(numbers.length, 2, "Not every value is positive");
            } else {
                assert.fail("Not every value is positive");
            }

            // Also when the result is held in a const
            const every = arrEvery(numbers, (value) => value > 0);
            const positive: number[] = every ? [] : arrFilter(numbers, (value) => value > 0);
            assert.deepEqual(positive, [1], "The array keeps its type where the const is false");

            // An array like object returns a boolean, also with a type guard callback
            const arrayLike: ArrayLike<string | null> = { length: 2, 0: "a", 1: "b" };
            const isNames: boolean = arrEvery(arrayLike, (value): value is string => value !== null);
            assert.equal(isNames, true, "An array like object with a type guard callback");
            if (arrEvery(arrayLike, (value) => value !== null)) {
                // @ts-expect-error an array like object isn't an array where arrEvery() returns true
                assert.equal(arrayLike.map, undefined, "An array like object has no map()");
            }

            if (arrEvery(readonlyValues, (value) => value !== undefined)) {
                // @ts-expect-error a readonly array is still readonly where arrEvery() returns true
                assert.equal(typeof readonlyValues.push, "function", "The readonly array is an array at run time");
            }

            const explicit: boolean = arrEvery<string, string>(["a", "b"], (value) => !!value);
            assert.equal(explicit, true, "The signature of earlier versions, with both type arguments");
        });
    });

    describe("arrSome", () => {
        it("example", () => {
            let called = 0;
            function isBigger<T>(element: T, index: number, array: T[]) {
                called++;
                return (element as any) >= 20;
            }

            called = 0;
            assert.equal(arrSome([12, 5, 8, 13, 19], isBigger), false); // false
            assert.equal(called, 5);
            called = 0;
            assert.equal(arrSome([12, 54, 18, 130, 44], isBigger), true); // true
            assert.equal(called, 2);
        });

        it("array like", () => {
            let called = 0;
            function checkAvailability<T>(chkValue: T) {
                return (theValue: T) => {
                    called++;
                    return theValue == chkValue;
                }
            }

            let arrayLike = {
                length: 30,
                0: "potato",
                10: "tomato",
                20: "chillies",
                30: "green-pepper"
            };

            called = 0;
            assert.equal(arrSome(arrayLike, checkAvailability("potato")), true);
            assert.equal(called, 1);
            called = 0;
            assert.equal(arrSome(arrayLike, checkAvailability("tomato")), true);
            assert.equal(called, 2);
            called = 0;
            assert.equal(arrSome(arrayLike, checkAvailability("chillies")), true);
            assert.equal(called, 3);
            called = 0;
            assert.equal(arrSome(arrayLike, checkAvailability("green-pepper")), false);
            assert.equal(called, 3);
        });
    });

    describe("arrIncludes", () => {
        it("example", () => {
            assert.equal(arrIncludes([1, 2, 3], 2), true);
            assert.equal(arrIncludes([1, 2, 3], 4), false);
            assert.equal(arrIncludes([1, 2, 3], 3, 3), false);
            assert.equal(arrIncludes([1, 2, 3], 3, -1), true);
            assert.equal(arrIncludes([1, 2, NaN], NaN), true);
            assert.equal(arrIncludes(["1", "2", "3"], 3 as any), false);
        });

        it("array like", () => {
            assert.equal(arrIncludes({ length: 3, 0: 1, 1: 2, 2: 3 }, 2), true);
            assert.equal(arrIncludes({ length: 3, 0: 1, 1: 2, 2: 3 }, 4), false);
            assert.equal(arrIncludes({ length: 3, 0: 1, 1: 2, 2: 3 }, 3, 3), false);
            assert.equal(arrIncludes({ length: 3, 0: 1, 1: 2, 2: 3 }, 3, -1), true);
            assert.equal(arrIncludes({ length: 3, 0: 1, 1: 2, 2: NaN }, NaN), true);
            assert.equal(arrIncludes({ length: 3, 0: "1", 1: "2", 2: "3"}, 3 as any), false);
        });
    });

    describe("arrContains", () => {
        it("example", () => {
            assert.equal(arrContains([1, 2, 3], 2), true);
            assert.equal(arrContains([1, 2, 3], 4), false);
            assert.equal(arrContains([1, 2, 3], 3, 3), false);
            assert.equal(arrContains([1, 2, 3], 3, -1), true);
            assert.equal(arrContains([1, 2, NaN], NaN), true);
            assert.equal(arrContains(["1", "2", "3"], 3 as any), false);
        });

        it("array like", () => {
            assert.equal(arrContains({ length: 3, 0: 1, 1: 2, 2: 3 }, 2), true);
            assert.equal(arrContains({ length: 3, 0: 1, 1: 2, 2: 3 }, 4), false);
            assert.equal(arrContains({ length: 3, 0: 1, 1: 2, 2: 3 }, 3, 3), false);
            assert.equal(arrContains({ length: 3, 0: 1, 1: 2, 2: 3 }, 3, -1), true);
            assert.equal(arrContains({ length: 3, 0: 1, 1: 2, 2: NaN }, NaN), true);
            assert.equal(arrContains({ length: 3, 0: "1", 1: "2", 2: "3"}, 3 as any), false);
        });
    });

    describe("arrFilter", () => {
        it("examples", () => {
            function isBigEnough<T>(value: T) {
                return (value as any) >= 10;
            }
            
            const filtered = arrFilter([12, 5, 8, 130, 44], isBigEnough);
            assert.deepEqual(filtered, [12, 130, 44]);

            const array = [-3, -2, -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
            
            function isPrime(num: number) {
                for (let i = 2; num > i; i++) {
                    if (num % i === 0) {
                        return false;
                    }
                }
                return num > 1;
            }

            assert.deepEqual(arrFilter(array, isPrime), [2, 3, 5, 7, 11, 13]);
        });

        it("array like", () => {
            function isBigEnough<T>(value: T) {
                return (value as any) >= 10;
            }
            
            const filtered = arrFilter({ length: 5, 0: 12, 1: 5, 2: 8, 3: 130, 4: 44 }, isBigEnough);
            assert.deepEqual(filtered, [12, 130, 44]);

            const arrayLike = { length: 17,
                0: -3,
                1: -2,
                2: -1,
                3: 0,
                4: 1,
                5: 2,
                6: 3,
                7: 4,
                8: 5,
                9: 6,
                10: 7,
                11: 8,
                12: 9,
                13: 10,
                14: 11,
                15: 12,
                16: 13
            };
            
            function isPrime(num: number) {
                for (let i = 2; num > i; i++) {
                    if (num % i === 0) {
                        return false;
                    }
                }
                return num > 1;
            }

            assert.deepEqual(arrFilter(arrayLike, isPrime), [2, 3, 5, 7, 11, 13]);
        });

        it("narrows the type of the result with a type guard callback", () => {
            const values: Array<string | null> = ["a", null, "b"];
            const names: string[] = arrFilter(values, (value): value is string => value !== null);
            assert.deepEqual(names, ["a", "b"], "A type guard callback");

            const others: Array<string | null> = arrFilter(values, (value) => value !== "b");
            assert.deepEqual(others, ["a", null], "Any other callback");

            const explicit: string[] = arrFilter<string, string>(["a", "", "b"], (value) => !!value);
            assert.deepEqual(explicit, ["a", "b"], "The signature of earlier versions, with both type arguments");
        });
    });

    describe("arrFind", () => {
        it ("example 1", () => {
            const inventory: Array<{ name: string, quantity: number}> = [
                { name: "apples", quantity: 2 },
                { name: "bananas", quantity: 0 },
                { name: "cherries", quantity: 5 }
            ];
            
            function isCherries(fruit: { name: string, quantity: number}) {
                return fruit.name === "cherries";
            }

            assert.deepEqual(arrFind(inventory, isCherries), { name: "cherries", quantity: 5 });
        });

        it("example 2", () => {
            function isPrime(element: number, index: number, array: number[]) {
                let start = 2;
                while (start <= Math.sqrt(element)) {
                    if (element % start++ < 1) {
                        return false;
                    }
                }

                return element > 1;
            }
              
            assert.equal(arrFind([4, 6, 8, 12], isPrime), undefined);
            assert.equal(arrFind([4, 5, 8, 12], isPrime), 5);
        });

        it("example 3 - array like", () => {
            const arrayLike = {
                length: 3,
                0: 2,
                1: 7.3,
                2: 4
            };

            assert.equal(arrFind(arrayLike, (x) => !Number.isInteger(x)), 7.3);
        });

        it("narrows the type of the result with a type guard callback, and returns undefined when nothing matches", () => {
            const values: Array<string | number> = [1, "a", 2, "b"];
            const first: string | undefined = arrFind(values, (value): value is string => typeof value === "string");
            assert.equal(first, "a", "A type guard callback");

            const missing: string | number | undefined = arrFind(values, (value) => value === 3);
            assert.isUndefined(missing, "Nothing matches");

            const explicit: string | undefined = arrFind<string, string>(["", "a"], (value) => !!value);
            assert.equal(explicit, "a", "The signature of earlier versions, with both type arguments");
        });
    });

    describe("arrFindIndex", () => {
        it ("example 1", () => {
            const inventory: Array<{ name: string, quantity: number}> = [
                { name: "apples", quantity: 2 },
                { name: "bananas", quantity: 0 },
                { name: "cherries", quantity: 5 }
            ];
            
            function isCherries(fruit: { name: string, quantity: number}) {
                return fruit.name === "cherries";
            }

            assert.deepEqual(arrFindIndex(inventory, isCherries), 2);
        });

        it("example 2", () => {
            function isPrime(element: number) {
                if (element % 2 === 0 || element < 2) {
                    return false;
                }

                for (let factor = 3; factor <= Math.sqrt(element); factor += 2) {
                    if (element % factor === 0) {
                        return false;
                    }
                }

                return true;
            }
              
            assert.equal(arrFindIndex([4, 6, 8, 9, 12], isPrime), -1);
            assert.equal(arrFindIndex([4, 6, 7, 9, 12], isPrime), 2);
        });

        it("example 3 - array like", () => {
            const arrayLike = {
                length: 3,
                0: 2,
                1: 7.3,
                2: 4,
                3: "Hello"
            };

            assert.equal(arrFindIndex(arrayLike, (x) => !Number.isInteger(x)), 1);
        });
    });

    describe("arrFindLast", () => {
        it ("example 1", () => {
            const inventory: Array<{ name: string, quantity: number}> = [
                { name: "apples", quantity: 2 },
                { name: "bananas", quantity: 0 },
                { name: "cherries", quantity: 5 }
            ];
            
            function isCherries(fruit: { name: string, quantity: number}) {
                return fruit.name === "cherries";
            }

            assert.deepEqual(arrFindLast(inventory, isCherries), { name: "cherries", quantity: 5 });
        });

        it("example 2", () => {
            let called = 0;
            function isPrime(element: number, index: number, array: number[]) {
                called++;
                let start = 2;
                while (start <= Math.sqrt(element)) {
                    if (element % start++ < 1) {
                        return false;
                    }
                }

                return element > 1;
            }
              
            assert.equal(arrFindLast([4, 6, 8, 12], isPrime), undefined);
            assert.equal(called, 4);

            called = 0;
            assert.equal(arrFindLast([4, 5, 7, 12], isPrime), 7);
            assert.equal(called, 2);
        });

        it("example 3 - array like", () => {
            const arrayLike = {
                length: 3,
                0: 2,
                1: 7.3,
                2: 4,
                3: "Hello"
            };

            assert.equal(arrFindLast(arrayLike, (x) => !Number.isInteger(x)), 7.3);
        });

        it("narrows the type of the result with a type guard callback, and returns undefined when nothing matches", () => {
            const values: Array<string | number> = [1, "a", 2, "b"];
            const last: string | undefined = arrFindLast(values, (value): value is string => typeof value === "string");
            assert.equal(last, "b", "A type guard callback");

            const missing: string | number | undefined = arrFindLast(values, (value) => value === 3);
            assert.isUndefined(missing, "Nothing matches");

            const explicit: string | undefined = arrFindLast<string, string>(["a", ""], (value) => !!value);
            assert.equal(explicit, "a", "The signature of earlier versions, with both type arguments");
        });
    });

    describe("arrFindLastIndex", () => {
        it ("example 1", () => {
            const inventory: Array<{ name: string, quantity: number}> = [
                { name: "apples", quantity: 2 },
                { name: "bananas", quantity: 0 },
                { name: "cherries", quantity: 5 }
            ];
            let called = 0;
            function isCherries(fruit: { name: string, quantity: number}) {
                called++;
                return fruit.name === "cherries";
            }

            assert.deepEqual(arrFindLastIndex(inventory, isCherries), 2);
            assert.equal(called, 1);
        });

        it("example 2", () => {
            let called = 0;
            function isPrime(element: number) {
                called++;
                if (element % 2 === 0 || element < 2) {
                    return false;
                }

                for (let factor = 3; factor <= Math.sqrt(element); factor += 2) {
                    if (element % factor === 0) {
                        return false;
                    }
                }

                return true;
            }
            called = 0;
            assert.equal(arrFindLastIndex([4, 6, 8, 9, 12], isPrime), -1);
            assert.equal(called, 5);
            called = 0;
            assert.equal(arrFindLastIndex([4, 6, 7, 9, 12], isPrime), 2);
            assert.equal(called, 3);
        });

        it("example 3 - array like", () => {
            const arrayLike = {
                length: 3,
                0: 2,
                1: 7.3,
                2: 4,
                3: "Hello"
            };

            assert.equal(arrFindLastIndex(arrayLike, (x) => !Number.isInteger(x)), 1);
        });
    });

    describe("arrFrom", () => {
        it("examples", () => {
            const map = new Map([
                [ 1, "Hello" ],
                [ 2, "Darkness" ],
                [ 3, "my" ],
                [ 4, "old" ],
                [ 5, "friend"]
            ]);

            assert.deepEqual(arrFrom("Hello"), [ "H", "e", "l", "l", "o" ]);
            assert.deepEqual(arrFrom(new Set(["Hello", "Darkness", "my", "old", "friend"])), ["Hello", "Darkness", "my", "old", "friend"]);
            assert.deepEqual(arrFrom(map.values()), ["Hello", "Darkness", "my", "old", "friend"]);
            assert.deepEqual(arrFrom(map.keys()), [ 1, 2, 3, 4, 5 ]);
            assert.deepEqual(arrFrom(map.entries()), [ [ 1, "Hello" ], [ 2, "Darkness" ], [ 3, "my" ], [ 4, "old" ], [ 5, "friend"] ]);
        });

        it("with mapFn", () => {
            const kvArray = [
                { key: 1, value: 10 },
                { key: 2, value: 20 },
                { key: 3, value: 30 }
            ];

            const reformattedArray = arrFrom(kvArray, ({ key, value}) => ({ [key]: value }));

            assert.equal(reformattedArray.length, 3);
            assert.equal(JSON.stringify(reformattedArray), "[{\"1\":10},{\"2\":20},{\"3\":30}]");
            assert.equal(JSON.stringify(kvArray), "[{\"key\":1,\"value\":10},{\"key\":2,\"value\":20},{\"key\":3,\"value\":30}]");

            // kvArray is still:
            // [{key: 1, value: 10},
            //  {key: 2, value: 20},
            //  {key: 3, value: 30}]
        });

        it("with mapFn using a map", () => {
            const map = new Map([
                [ 1, "Hello" ],
                [ 2, "Darkness" ],
                [ 3, "my" ],
                [ 4, "old" ],
                [ 5, "friend"]
            ]);

            const reformattedArray = arrFrom(map, ([ key, value ]) => ({ [key]: value }));

            assert.equal(reformattedArray.length, 5);
            assert.equal(JSON.stringify(reformattedArray), "[{\"1\":\"Hello\"},{\"2\":\"Darkness\"},{\"3\":\"my\"},{\"4\":\"old\"},{\"5\":\"friend\"}]");
        });

        it("mapFn with and without the index", () => {
            // Only the value
            assert.deepEqual(arrFrom(["a", "b"], (value) => value.toUpperCase()), ["A", "B"]);

            // The value and the index
            assert.deepEqual(arrFrom(["a", "b"], (value, idx) => value + idx), ["a0", "b1"]);
            assert.deepEqual(arrFrom({ length: 3 }, (value, idx: number) => idx * 2), [0, 2, 4]);

            // For an iterable the index counts the values
            assert.deepEqual(arrFrom(new Set(["a", "b"]), (value, idx) => value + idx), ["a0", "b1"]);

            // ArrFromMapFn callbacks
            const upper: ArrFromMapFn<string, string> = (value) => value.toUpperCase();
            const withIdx: ArrFromMapFn<string, string> = (value, idx) => value + idx;
            assert.deepEqual(arrFrom(["a", "b"], upper), ["A", "B"]);
            assert.deepEqual(arrFrom(["a", "b"], withIdx), ["a0", "b1"]);
            assert.equal(withIdx("c", 5), "c5");
        });
    });

    describe("arrSlice", () => {
        it("is declared as the type of a value whose own slice() returns its own type", () => {
            // These are also compile time checks of the declared types
            const typed: Uint8Array = arrSlice(new Uint8Array([1, 2, 3]), 1);
            assert.ok(typed instanceof Uint8Array);
            assert.deepEqual(Array.prototype.slice.call(typed), [2, 3]);

            const values: number[] = arrSlice([1, 2, 3], 1);
            assert.deepEqual(values, [2, 3]);

            const arrayLike: string[] = arrSlice({ length: 2, 0: "a", 1: "b" });
            assert.deepEqual(arrayLike, ["a", "b"]);

            // A string uses its own slice(), so the result is a string
            const str: string = arrSlice("Hello", 1, 3);
            assert.equal(str, "el");

            // A readonly array's slice() returns a new (mutable) array
            const readOnly: ReadonlyArray<number> = [1, 2];
            const fromReadOnly: number[] = arrSlice(readOnly);
            fromReadOnly.push(3);
            assert.deepEqual(fromReadOnly, [1, 2, 3]);

            const anyValue: any = [1, 2];
            const fromAny: number[] = arrSlice(anyValue);
            assert.deepEqual(fromAny, [1, 2]);
        });

        it("examples", () => {
            const lyrics = ["Hello", "Darkness", "my", "old", "friend.", "I've", "come", "to", "talk" ];

            assert.deepEqual(arrSlice(lyrics), [ "Hello", "Darkness", "my", "old", "friend.", "I've", "come", "to", "talk" ]);
            assert.deepEqual(arrSlice(lyrics, 1, 3), [ "Darkness", "my" ]);
            assert.deepEqual(arrSlice(lyrics, 2),  [ "my", "old", "friend.", "I've", "come", "to", "talk" ]);
            assert.deepEqual(arrSlice(lyrics, 2, 4), [ "my", "old" ]);
            assert.deepEqual(arrSlice(lyrics, 1, 5), [ "Darkness", "my", "old", "friend." ]);
            assert.deepEqual(arrSlice(lyrics, -2), [ "to", "talk" ]);
            assert.deepEqual(arrSlice(lyrics, 2, -1), [ "my", "old", "friend.", "I've", "come", "to" ]);
        });

        it("array-like values and the start / end arguments", () => {
            let arrayLike: ArrayLike<string> = { length: 3, 0: "a", 1: "b", 2: "c" };
            assert.deepEqual(arrSlice(arrayLike), [ "a", "b", "c" ]);
            assert.deepEqual(arrSlice(arrayLike, 1), [ "b", "c" ]);
            assert.deepEqual(arrSlice(arrayLike, undefined, 2), [ "a", "b" ]);
            assert.deepEqual(arrSlice(arrayLike, -2, -1), [ "b" ]);
            assert.deepEqual(arrSlice({ length: 0 }), []);

            (function(..._args: any[]) {
                assert.deepEqual(arrSlice(arguments), [ 1, "two", undefined ]);
                assert.deepEqual(arrSlice(arguments, 1), [ "two", undefined ]);
            })(1, "two", undefined);
        });

        it("preserves empty slots", () => {
            let sparse: number[] = [ 1 ];
            sparse[2] = 3;

            let result = arrSlice(sparse);
            assert.equal(result.length, 3);
            assert.ok(!(1 in result), "the empty slot is preserved");
            assert.equal(result[2], 3);
        });

        it("uses the value's own slice function", () => {
            let custom: any = {
                length: 2,
                0: 1,
                1: 2,
                slice: function(this: any, start?: number, end?: number) {
                    return [ this === custom, arguments.length, start, end ];
                }
            };

            assert.deepEqual(arrSlice(custom), [ true, 0, undefined, undefined ]);
            assert.deepEqual(arrSlice(custom, 1, 2), [ true, 2, 1, 2 ]);

            // Strings use String.prototype.slice
            assert.equal(arrSlice("hello" as any, 1, 3) as any, "el");
        });

        it("throws a TypeError for null and undefined", () => {
            let invalid: any[] = [ null, undefined ];
            for (let lp = 0; lp < invalid.length; lp++) {
                let caught: any = null;
                try {
                    arrSlice(invalid[lp]);
                } catch (e) {
                    caught = e;
                }

                assert.ok(caught instanceof TypeError, "Expected a TypeError for " + String(invalid[lp]) + " - " + String(caught));
            }
        });
    });

    describe("arrUnique", () => {
        it("removes duplicate primitives", () => {
            assert.deepEqual(arrUnique([1, 2, 2, 3, 1, 4]), [1, 2, 3, 4]);
            assert.deepEqual(arrUnique(["a", "b", "a", "c"]), ["a", "b", "c"]);
            assert.deepEqual(arrUnique([1, "1", 1, "1"]), [1, "1"]);
        });

        it("preserves insertion order", () => {
            assert.deepEqual(arrUnique([3, 1, 2, 1, 3]), [3, 1, 2]);
            assert.deepEqual(arrUnique(["z", "a", "z", "b"]), ["z", "a", "b"]);
        });

        it("handles empty and single element arrays", () => {
            assert.deepEqual(arrUnique([]), []);
            assert.deepEqual(arrUnique([1]), [1]);
        });

        it("handles null and undefined", () => {
            assert.deepEqual(arrUnique(null), []);
            assert.deepEqual(arrUnique(undefined), []);
        });

        it("handles array-like objects", () => {
            assert.deepEqual(arrUnique({ length: 4, 0: 1, 1: 2, 2: 2, 3: 3 }), [1, 2, 3]);
            assert.deepEqual(arrUnique({ length: 3, 0: "a", 1: "b", 2: "a" }), ["a", "b"]);
        });

        it("uses strict equality", () => {
            assert.deepEqual(arrUnique([0, false, 0, false]), [0, false]);
            assert.deepEqual(arrUnique([null, undefined, null]), [null, undefined]);
        });
    });

    describe("arrCompact", () => {
        it("removes falsy values", () => {
            assert.deepEqual(arrCompact([0, 1, false, 2, "", 3, null, undefined, 4]), [1, 2, 3, 4]);
            assert.deepEqual(arrCompact([false, 0, "", null, undefined]), []);
        });

        it("preserves truthy values", () => {
            assert.deepEqual(arrCompact([1, 2, 3]), [1, 2, 3]);
            assert.deepEqual(arrCompact(["a", "b", "c"]), ["a", "b", "c"]);
            assert.deepEqual(arrCompact([true, true, true]), [true, true, true]);
        });

        it("handles empty arrays", () => {
            assert.deepEqual(arrCompact([]), []);
        });

        it("handles null and undefined", () => {
            assert.deepEqual(arrCompact(null), []);
            assert.deepEqual(arrCompact(undefined), []);
        });

        it("handles array-like objects", () => {
            assert.deepEqual(arrCompact({ length: 5, 0: 0, 1: 1, 2: false, 3: 2, 4: null }), [1, 2]);
            assert.deepEqual(arrCompact({ length: 3, 0: "a", 1: "", 2: "b" }), ["a", "b"]);
        });

        it("preserves numbers and strings properly", () => {
            assert.deepEqual(arrCompact([1, 0, 2]), [1, 2]);
            assert.deepEqual(arrCompact(["hello", "", "world"]), ["hello", "world"]);
        });
    });

    describe("arrFlatten", () => {
        it("flattens with default depth of 1", () => {
            assert.deepEqual(arrFlatten([1, [2, 3], [4, [5, 6]]]), [1, 2, 3, 4, [5, 6]]);
            assert.deepEqual(arrFlatten([1, [2], 3]), [1, 2, 3]);
        });

        it("flattens with specified depth", () => {
            assert.deepEqual(arrFlatten([1, [2, 3], [4, [5, 6]]], 2), [1, 2, 3, 4, 5, 6]);
            assert.deepEqual(arrFlatten([1, [2, [3, [4]]]], 2), [1, 2, 3, [4]]);
        });

        it("flattens with infinite depth", () => {
            assert.deepEqual(arrFlatten([1, [2, 3], [4, [5, 6]]], Infinity), [1, 2, 3, 4, 5, 6]);
            assert.deepEqual(arrFlatten([1, [2, [3, [4, [5]]]]], Infinity), [1, 2, 3, 4, 5]);
        });

        it("handles non-arrays when depth is 0", () => {
            assert.deepEqual(arrFlatten([1, [2, 3]], 0), [1, [2, 3]]);
        });

        it("preserves non-nested arrays", () => {
            assert.deepEqual(arrFlatten([1, 2, 3]), [1, 2, 3]);
        });

        it("handles empty arrays", () => {
            assert.deepEqual(arrFlatten([]), []);
        });

        it("handles null and undefined", () => {
            assert.deepEqual(arrFlatten(null), []);
            assert.deepEqual(arrFlatten(undefined), []);
        });

        it("handles array-like objects", () => {
            assert.deepEqual(arrFlatten({ length: 2, 0: 1, 1: [2, 3] }), [1, 2, 3]);
        });

        it("returns the type of the flattened elements", () => {
            const lists: Array<Array<{ amount: number }>> = [[{ amount: 1 }], [{ amount: 2 }]];
            const lines: Array<{ amount: number }> = arrFlatten(lists);
            assert.equal(lines[0].amount + lines[1].amount, 3, "The element type of the nested arrays");

            const deep: number[] = arrFlatten([[[1]], [[2, 3]]] as number[][][], 2);
            assert.deepEqual(deep, [1, 2, 3], "A depth of 2");

            const oneLevel: number[][] = arrFlatten([[[1]], [[2, 3]]] as number[][][]);
            assert.deepEqual(oneLevel, [[1], [2, 3]], "The default depth of 1");

            const noLevel: number[][] = arrFlatten([[1], [2]] as number[][], 0);
            assert.deepEqual(noLevel, [[1], [2]], "A depth of 0");

            const explicit: string[] = arrFlatten<string>([["a"], ["b"]]);
            assert.deepEqual(explicit, ["a", "b"], "The signature of earlier versions, with the element type");
        });
    });

    describe("arrGroupBy", () => {
        it("groups by simple criteria", () => {
            const numbers = [1, 2, 3, 4, 5, 6];
            const grouped = arrGroupBy(numbers, (n) => n % 2 === 0 ? "even" : "odd");
            assert.deepEqual(grouped["odd"], [1, 3, 5]);
            assert.deepEqual(grouped["even"], [2, 4, 6]);
        });

        it("groups objects by property", () => {
            const people = [
                { name: "Alice", age: 30 },
                { name: "Bob", age: 25 },
                { name: "Charlie", age: 30 }
            ];
            const byAge = arrGroupBy(people, (p) => p.age);
            assert.equal(byAge["25"].length, 1);
            assert.equal(byAge["30"].length, 2);
            assert.equal(byAge["25"][0].name, "Bob");
        });

        it("handles empty arrays", () => {
            const grouped = arrGroupBy([], (x) => x);
            assert.deepEqual(grouped, {});
        });

        it("handles null and undefined input", () => {
            assert.deepEqual(arrGroupBy(null as any, (x: any) => x), {});
            assert.deepEqual(arrGroupBy(undefined as any, (x: any) => x), {});
        });

        it("handles null callback", () => {
            assert.deepEqual(arrGroupBy([1, 2, 3], null as any), {});
        });

        it("supports thisArg parameter", () => {
            const context = { multiplier: 2 };
            const numbers = [1, 2, 3, 4];
            const grouped = arrGroupBy(numbers, function(n) {
                return (n * (this as any).multiplier) % 2 === 0 ? "even" : "odd";
            }, context);
            assert.ok(grouped["odd"] || grouped["even"]);
        });

        it("handles array-like objects", () => {
            const arrayLike = { length: 4, 0: 1, 1: 2, 2: 3, 3: 4 };
            const grouped = arrGroupBy(arrayLike, (n) => n % 2 === 0 ? "even" : "odd");
            assert.equal(grouped["odd"].length, 2);
            assert.equal(grouped["even"].length, 2);
        });

        it("should preserve unsafe group keys as safe own properties", () => {
            const grouped = arrGroupBy([1, 2, 3, 4], (n) => {
                if (n === 1) {
                    return "__proto__";
                }

                if (n === 2) {
                    return "constructor";
                }

                if (n === 3) {
                    return "prototype";
                }

                return "safe";
            });

            assert.isTrue(Object.prototype.hasOwnProperty.call(grouped, "__proto__"), "Unsafe __proto__ key should be preserved as own property");
            assert.isTrue(Object.prototype.hasOwnProperty.call(grouped, "constructor"), "Unsafe constructor key should be preserved as own property");
            assert.isTrue(Object.prototype.hasOwnProperty.call(grouped, "prototype"), "Unsafe prototype key should be preserved as own property");
            
            assert.deepEqual(grouped["__proto__"], [1]);
            assert.deepEqual(grouped["constructor"], [2] as any);
            assert.deepEqual(grouped["prototype"], [3]);
            assert.deepEqual(grouped["safe"], [4]);

            assert.strictEqual(Object.getPrototypeOf(grouped), Object.prototype, "The grouped result prototype should remain unchanged");
        });
    });

    describe("arrChunk", () => {
        it("chunks array into specified size", () => {
            assert.deepEqual(arrChunk([1, 2, 3, 4, 5, 6, 7], 2), [[1, 2], [3, 4], [5, 6], [7]]);
            assert.deepEqual(arrChunk([1, 2, 3, 4, 5], 3), [[1, 2, 3], [4, 5]]);
        });

        it("handles chunk size of 1", () => {
            assert.deepEqual(arrChunk([1, 2, 3], 1), [[1], [2], [3]]);
        });

        it("handles chunk size larger than array", () => {
            assert.deepEqual(arrChunk([1, 2, 3], 5), [[1, 2, 3]]);
        });

        it("handles empty arrays", () => {
            assert.deepEqual(arrChunk([], 2), []);
        });

        it("handles null and undefined", () => {
            assert.deepEqual(arrChunk(null, 2), []);
            assert.deepEqual(arrChunk(undefined, 2), []);
        });

        it("handles invalid chunk size", () => {
            assert.deepEqual(arrChunk([1, 2, 3], 0), []);
            assert.deepEqual(arrChunk([1, 2, 3], -1), []);
        });

        it("handles array-like objects", () => {
            const arrayLike = { length: 5, 0: "a", 1: "b", 2: "c", 3: "d", 4: "e" };
            assert.deepEqual(arrChunk(arrayLike, 2), [["a", "b"], ["c", "d"], ["e"]]);
        });

        it("preserves exact chunk boundaries", () => {
            const data = [10, 20, 30, 40, 50, 60];
            const chunks = arrChunk(data, 3);
            assert.equal(chunks.length, 2);
            assert.deepEqual(chunks[0], [10, 20, 30]);
            assert.deepEqual(chunks[1], [40, 50, 60]);
        });
    });

    function _expectThrow(cb: () => void): Error {
        try {
            cb();
        } catch (e) {
            assert.ok(true, "Expected an exception to be thrown");
            return e;
        }
    }
});

describe("arrAppend with a Map whose [Symbol.iterator] isn't a function", () => {
    function _map(iterFn: any): any {
        const map: any = new Map([["k", "v"]]);
        map[Symbol.iterator] = iterFn;
        return map;
    }

    it("appends a Map whose [Symbol.iterator] isn't null, undefined or a function (incl. a falsy one) as a single value (it isn't iterable, Array.from throws a TypeError)", function() {
        if (typeof Symbol !== "function" || !Symbol.iterator || typeof Map !== "function") {
            this.skip();
            return;
        }

        const nativeFrom = (Array as any).from;
        [5, 0, false, "", {}].forEach((iterFn) => {
            const details = "[Symbol.iterator] is " + JSON.stringify(iterFn);

            const map = _map(iterFn);
            assert.deepEqual(arrAppend([0], map), [0, map], details);
            if (nativeFrom) {
                assert.throws(() => nativeFrom(_map(iterFn)), TypeError, undefined, "Array.from: " + details);
            }
        });
    });

    it("appends a Map with a null or undefined [Symbol.iterator] (it isn't iterable) as a single value", function() {
        if (typeof Symbol !== "function" || !Symbol.iterator || typeof Map !== "function") {
            this.skip();
            return;
        }

        // A Map or Set which isn't iterable is also appended as a single value on a runtime without Symbol.iterator (eg.
        // IE 11), see iterator_no_symbol.test.ts
        [null, undefined].forEach((iterFn) => {
            const map = _map(iterFn);
            assert.deepEqual(arrAppend([0], map), [0, map], "[Symbol.iterator] is " + iterFn);
        });
    });
});

describe("arrFlatten of nested arrays with holes and a fractional depth", () => {
    it("skips the holes of a nested array, like Array.prototype.flat()", () => {
        // eslint-disable-next-line no-sparse-arrays
        assert.deepEqual(arrFlatten([[1, , 3], 4, , 5]), [1, 3, 4, 5]);
        // eslint-disable-next-line no-sparse-arrays
        assert.deepEqual(arrFlatten([[[1, , 2]], , [3]], Infinity), [1, 2, 3]);
    });

    it("truncates a fractional depth, like Array.prototype.flat()", () => {
        assert.deepEqual(arrFlatten([1, [2, [3, [4]]]], 1.5), [1, 2, [3, [4]]]);
        assert.deepEqual(arrFlatten([1, [2]], 0.5), [1, [2]]);
        assert.deepEqual(arrFlatten([1, [2]], NaN), [1, [2]]);
    });
});

describe("arrAppend of the string \"undefined\"", () => {
    it("appends the string like any other string, only an undefined value isn't appended", () => {
        // A string is appended by its characters where it is iterable, otherwise (eg. IE) as a single element
        const result = arrAppend(["a"], "undefined");
        assert.equal(result[0], "a");
        assert.equal(result.slice(1).join(""), "undefined", "The string was appended");
        assert.equal(result.length, arrAppend(["a"], "abcdefghi").length, "Like another string of the same length");
        assert.deepEqual(arrAppend(["a"], undefined), ["a"]);
    });
});
