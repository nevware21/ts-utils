/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { createArrayIterator } from "../../../../src/iterator/array";
import { _createIndexIterator, iterForOf } from "../../../../src/iterator/forOf";
import { createRangeIterator } from "../../../../src/iterator/range";
import { objKeys } from "../../../../src/object/object";
import { arrForEach } from "../../../../src/array/forEach";
import { getKnownSymbol } from "../../../../src/symbol/symbol";
import { WellKnownSymbols } from "../../../../src/symbol/well_known";
import { dumpObj } from "../../../../src/helpers/diagnostics";
import { iterToArray } from "../../../../src/iterator/iterToArray";
import { polyArrFrom } from "../../../../src/polyfills/array";
import { polyObjFromEntries } from "../../../../src/polyfills/object/objFromEntries";
import { arrAppend } from "../../../../src/array/append";
import { readArgs } from "../../../../src/funcs/readArgs";
import { STOP_ITERATION } from "../../../../src/helpers/stop_iteration";


describe("create iterator helpers", () => {
    describe("iterForOf", () => {
        it("null / undefined", () => {
            let cnt = 0;
            iterForOf(null as any, () => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });

            assert.equal(cnt, 0, "No iterators should have occurred");

            cnt = 0;
            iterForOf(undefined as any, () => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });
            assert.equal(cnt, 0, "No iterators should have occurred");

        });

        it("With iterable values", () => {
            let cnt = 0;
            iterForOf([], (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });

            assert.equal(cnt, 0, "No iterators should have occurred");

            cnt = 0;
            let values: number[] = [];
            iterForOf([1], (value) => {
                cnt++;
                values.push(value);
            });

            assert.equal(cnt, 1, "One iteration should have occurred");
            assert.equal(values[0], 1, "First value should be correct");

            cnt = 0;
            values = [];
            iterForOf([10, 20, 5, 15], (value) => {
                cnt++;
                values.push(value);
            });

            assert.equal(cnt, 4, "4 iterations should have occurred");
            assert.equal(values[0], 10);
            assert.equal(values[1], 20);
            assert.equal(values[2], 5);
            assert.equal(values[3], 15);

            cnt = 0;
            let testObj = {};
            iterForOf(objKeys(testObj), (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });
            assert.equal(cnt, 0, "No iterations should have occurred");

            cnt = 0;
            testObj = {
                item1: "value1",
                item2: "value2",
                item3: "value3"
            };
            
            let strValues: string[] = [];
            iterForOf(objKeys(testObj), (value) => {
                strValues.push(value);
                cnt++;
            });
            assert.equal(cnt, 3, "3 iterations should have occurred");
            assert.equal(strValues[0], "item1");
            assert.equal(strValues[1], "item2");
            assert.equal(strValues[2], "item3");

            cnt = 0;
            iterForOf({} as any, (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });
            assert.equal(cnt, 0, "No iterations should have occurred");
        });

        it("With iterator values", () => {
            let cnt = 0;
            iterForOf(createArrayIterator([]), (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });

            assert.equal(cnt, 0, "No iterations should have occurred");

            cnt = 0;
            iterForOf(createArrayIterator(null as any), (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });

            assert.equal(cnt, 0, "No iterations should have occurred");

            cnt = 0;
            iterForOf(createArrayIterator(undefined as any), (value) => {
                assert.ok(false, "There should be no elements")
                cnt++;
            });

            assert.equal(cnt, 0, "No iterations should have occurred");

            cnt = 0;
            let values: number[] = [];
            iterForOf(createArrayIterator([1]), (value) => {
                cnt++;
                values.push(value);
            });

            assert.equal(cnt, 1, "1 iterations should have occurred");
            assert.equal(values[0], 1, "First value should be correct");

            cnt = 0;
            values = [];
            iterForOf(createArrayIterator([10, 20, 5, 15]), (value) => {
                cnt++;
                values.push(value);
            });

            assert.equal(cnt, 4, "4 iterations should have occurred");
            assert.equal(values[0], 10);
            assert.equal(values[1], 20);
            assert.equal(values[2], 5);
            assert.equal(values[3], 15);
        });

        it("stop processing", () => {
            let cnt = 0;
            let values: number[] = [];
            iterForOf(createArrayIterator([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10]), (value) => {
                cnt++;
                values.push(value);
                if (cnt == 2) {
                    return -1;
                }
            });

            assert.equal(cnt, 2, "2 iterations should have occurred");
            assert.equal(values[0], 0);
            assert.equal(values[1], 1);

            cnt = 0;
            values = [];
            iterForOf(createRangeIterator(10, 2000, 10), (value) => {
                cnt++;
                values.push(value);
                if (cnt == 2) {
                    return -1;
                }
            });

            assert.equal(cnt, 2, "No iterations should have occurred");
            assert.equal(values[0], 10);
            assert.equal(values[1], 20);
        });

        it("omitting or passing null/undefined thisArg falls back to the iterator", () => {
            let capturedThis: any;

            // omitted thisArg → falls back to the iterator
            const iter1 = createArrayIterator([1]);
            iterForOf(iter1, function(this: any) {
                capturedThis = this;
            });
            assert.strictEqual(capturedThis, iter1, "omitting thisArg should use the iterator as this");

            // explicit undefined → same as omitted
            const iter2 = createArrayIterator([1]);
            iterForOf(iter2, function(this: any) {
                capturedThis = this;
            }, undefined);
            assert.strictEqual(capturedThis, iter2, "explicit undefined thisArg should use the iterator as this");

            // null → same as undefined, falls back to iterator
            const iter3 = createArrayIterator([1]);
            iterForOf(iter3, function(this: any) {
                capturedThis = this;
            }, null);
            assert.strictEqual(capturedThis, iter3, "null thisArg should use the iterator as this");
        });

        it("falsy-but-not-null/undefined thisArg values are used as-is", () => {
            let capturedThis: any;

            iterForOf(createArrayIterator([1]), function(this: any) {
                capturedThis = this;
            }, 0);
            assert.strictEqual(capturedThis, 0, "thisArg of 0 should be used as-is");

            iterForOf(createArrayIterator([1]), function(this: any) {
                capturedThis = this;
            }, "");
            assert.strictEqual(capturedThis, "", "thisArg of empty string should be used as-is");

            iterForOf(createArrayIterator([1]), function(this: any) {
                capturedThis = this;
            }, false);
            assert.strictEqual(capturedThis, false, "thisArg of false should be used as-is");
        });

        it("an iterable which also has a next() function is processed using its [Symbol.iterator]()", () => {
            // Like a jQuery collection, whose next() function returns the next sibling elements (another collection)
            // rather than an iterator result, so using it as the iterator never finishes
            let nextCalls = 0;
            let collection: any = {
                0: "a",
                1: "b",
                length: 2,
                next: function() {
                    nextCalls++;
                    return collection;
                }
            };

            collection[getKnownSymbol(WellKnownSymbols.iterator)] = function() {
                return createArrayIterator(["a", "b"]);
            };

            let values: string[] = [];
            iterForOf(collection, (value: string) => {
                values.push(value);
            });

            assert.deepEqual(values, ["a", "b"], "The values from the [Symbol.iterator]() iterator should be processed");
            assert.equal(nextCalls, 0, "The next() function of the iterable should not be called");
        });

        it("an iterator whose [Symbol.iterator]() returns itself is processed once", () => {
            let idx = 0;
            let iter: any = {
                next: function() {
                    idx++;
                    return idx > 3 ? { done: true, value: undefined } : { done: false, value: idx };
                }
            };

            iter[getKnownSymbol(WellKnownSymbols.iterator)] = function() {
                return iter;
            };

            let values: number[] = [];
            iterForOf(iter, (value: number) => {
                values.push(value);
            });

            assert.deepEqual(values, [1, 2, 3]);
        });

        it("throws a TypeError when next() returns a value which is not an object", () => {
            arrForEach([undefined, null, 1, true, "result"], (result) => {
                let returnCalls = 0;
                let callbackCalls = 0;
                let iter = {
                    next: () => result,
                    return: (): IteratorResult<number> => {
                        returnCalls++;
                        return { done: true, value: undefined };
                    }
                };

                assert.throws(() => {
                    iterForOf(iter as any, () => {
                        callbackCalls++;
                    });
                }, TypeError);

                assert.equal(callbackCalls, 0, "The callbackfn should not be called for a next() result of " + result);
                assert.equal(returnCalls, 0, "The iterator should not be closed for a next() result of " + result);
            });
        });

        it("closes the iterator by calling return() with no arguments when the callbackfn returns -1", () => {
            let idx = 0;
            let returnArgs: any[] = [];
            let iter: Iterator<number> = {
                next: () => {
                    return { done: false, value: idx++ };
                },
                return: function() {
                    returnArgs.push(arguments.length);
                    return { done: true, value: undefined };
                }
            };

            let values: number[] = [];
            iterForOf(iter, (value) => {
                values.push(value);
                if (values.length === 2) {
                    return -1;
                }
            });

            assert.deepEqual(values, [0, 1]);
            assert.equal(returnArgs.length, 1, "return() should be called once");
            assert.equal(returnArgs[0], 0, "return() should be called with no arguments");
        });

        it("closes the iterator by calling return() rather than throw() when the callbackfn throws", () => {
            let returnCalls = 0;
            let throwCalls = 0;
            let iter = {
                next: (): IteratorResult<number> => {
                    return { done: false, value: 1 };
                },
                return: (): IteratorResult<number> => {
                    returnCalls++;
                    return { done: true, value: undefined };
                },
                throw: (): IteratorResult<number> => {
                    throwCalls++;
                    return { done: true, value: undefined };
                }
            };

            let error = new Error("callbackfn failed");
            let caught: any;
            try {
                iterForOf(iter, () => {
                    throw error;
                });
            } catch (e) {
                caught = e;
            }

            assert.strictEqual(caught, error, "The error thrown by the callbackfn should be thrown");
            assert.equal(returnCalls, 1, "return() should be called once");
            assert.equal(throwCalls, 0, "throw() should not be called");
        });

        it("throws the error from the callbackfn rather than the error thrown by return()", () => {
            let iter = {
                next: () => {
                    return { done: false, value: 1 };
                },
                return: (): IteratorResult<number> => {
                    throw new Error("return failed");
                }
            };

            let error = new Error("callbackfn failed");
            let caught: any;
            try {
                iterForOf(iter, () => {
                    throw error;
                });
            } catch (e) {
                caught = e;
            }

            assert.strictEqual(caught, error, "The error thrown by the callbackfn should be thrown");
        });

        it("throws the error thrown by return() when the callbackfn returns -1", () => {
            let returnError = new Error("return failed");
            let iter = {
                next: () => {
                    return { done: false, value: 1 };
                },
                return: (): IteratorResult<number> => {
                    throw returnError;
                }
            };

            let caught: any;
            try {
                iterForOf(iter, () => {
                    return -1;
                });
            } catch (e) {
                caught = e;
            }

            assert.strictEqual(caught, returnError, "The error thrown by return() should be thrown");
        });

        it("does not close the iterator when next() throws", () => {
            let returnCalls = 0;
            let error = new Error("next failed");
            let iter = {
                next: (): IteratorResult<number> => {
                    throw error;
                },
                return: (): IteratorResult<number> => {
                    returnCalls++;
                    return { done: true, value: undefined };
                }
            };

            let caught: any;
            try {
                iterForOf(iter, () => {
                    assert.ok(false, "The callbackfn should not be called");
                });
            } catch (e) {
                caught = e;
            }

            assert.strictEqual(caught, error, "The error thrown by next() should be thrown");
            assert.equal(returnCalls, 0, "return() should not be called");
        });

        it("does not close the iterator when it is done", () => {
            let returnCalls = 0;
            let idx = 0;
            let iter: Iterator<number> = {
                next: (): IteratorResult<number> => {
                    idx++;
                    return idx > 2 ? { done: true, value: undefined } : { done: false, value: idx };
                },
                return: (): IteratorResult<number> => {
                    returnCalls++;
                    return { done: true, value: undefined };
                }
            };

            let values: number[] = [];
            iterForOf(iter, (value: number) => {
                values.push(value);
            });

            assert.deepEqual(values, [1, 2]);
            assert.equal(returnCalls, 0, "return() should not be called");
        });

        it("throws a TypeError when return() doesn't return an object after the callbackfn returns -1", () => {
            arrForEach([undefined, null, 1, "done", true], (returnValue: any) => {
                let returnCalls = 0;
                let iter: any = {
                    next: () => ({ done: false, value: 1 }),
                    return: () => {
                        returnCalls++;
                        return returnValue;
                    }
                };

                assert.throws(() => {
                    iterForOf(iter, () => -1);
                }, TypeError, undefined, "A return() result of " + dumpObj(returnValue));
                assert.equal(returnCalls, 1, "return() should be called once");
            });

            // An object (including an empty object) is a valid return() result
            let iter: any = {
                next: () => ({ done: false, value: 1 }),
                return: () => ({})
            };

            iterForOf(iter, () => -1);
        });

        it("throws the callbackfn's error rather than a TypeError when return() doesn't return an object", () => {
            const error = new Error("callbackfn error");
            let returnCalls = 0;
            let iter: any = {
                next: () => ({ done: false, value: 1 }),
                return: (): any => {
                    returnCalls++;
                    return undefined;
                }
            };

            let caught: any;
            try {
                iterForOf(iter, () => {
                    throw error;
                });
            } catch (e) {
                caught = e;
            }

            assert.strictEqual(caught, error, "The callbackfn's error should be thrown");
            assert.equal(returnCalls, 1, "return() should be called once");
        });

        it("throws a TypeError when [Symbol.iterator]() doesn't return an iterator", () => {
            const iteratorSymbol = getKnownSymbol(WellKnownSymbols.iterator);
            arrForEach([undefined, null, 1, "iterator", {}, { next: 1 }], (iterator: any) => {
                let calls = 0;
                const iterable: any = {};
                iterable[iteratorSymbol] = () => iterator;

                assert.throws(() => {
                    iterForOf(iterable, () => {
                        calls++;
                    });
                }, TypeError, undefined, "A [Symbol.iterator]() result of " + dumpObj(iterator));
                assert.equal(calls, 0, "The callbackfn should not be called");
            });
        });

        it("only reads [Symbol.iterator] once", () => {
            const iteratorSymbol = getKnownSymbol(WellKnownSymbols.iterator);
            let reads = 0;
            const iterable: any = {};
            Object.defineProperty(iterable, iteratorSymbol, {
                get: () => {
                    reads++;
                    return () => createArrayIterator([1, 2]);
                }
            });

            let values: number[] = [];
            iterForOf(iterable, (value: number) => {
                values.push(value);
            });

            assert.deepEqual(values, [1, 2]);
            assert.equal(reads, 1, "[Symbol.iterator] should only be read once");
        });

        it("reads return once and calls it with the iterator as this when it closes the iterator", () => {
            let reads = 0;
            let returnThis: any;
            const iter: any = {
                next: () => ({ done: false, value: 1 })
            };

            Object.defineProperty(iter, "return", {
                get: () => {
                    reads++;
                    return function(this: any) {
                        returnThis = this;
                        return { done: true };
                    };
                }
            });

            iterForOf(iter, () => -1);
            assert.equal(reads, 1, "return should only be read once");
            assert.strictEqual(returnThis, iter, "return() should be called with the iterator as this");
        });

        it("only reads next once for an iterator which isn't iterable", () => {
            let reads = 0;
            let idx = 0;
            const iter: any = {};
            Object.defineProperty(iter, "next", {
                get: () => {
                    reads++;
                    return () => idx < 3 ? { done: false, value: idx++ } : { done: true };
                }
            });

            let values: number[] = [];
            iterForOf(iter, (value: number) => {
                values.push(value);
            });

            assert.deepEqual(values, [0, 1, 2]);
            assert.equal(reads, 1, "next should only be read once");
        });

        it("stops when the callback returns STOP_ITERATION or -1, and closes the iterator", () => {
            let visited: number[] = [];
            iterForOf([1, 2, 3], (value) => {
                visited.push(value);
                if (value === 2) {
                    return STOP_ITERATION;
                }
            });

            assert.deepEqual(visited, [1, 2], "STOP_ITERATION stops the iteration");

            visited = [];
            iterForOf(createArrayIterator([1, 2, 3]), (value) => {
                visited.push(value);
                return value === 1 ? -1 : undefined;
            });

            assert.deepEqual(visited, [1], "-1 stops the iteration");

            let nextCalls = 0;
            let returnCalls = 0;
            const iter: any = {
                next: () => {
                    nextCalls++;
                    return { done: nextCalls > 3, value: nextCalls };
                },
                return: () => {
                    returnCalls++;
                    return { done: true };
                }
            };

            visited = [];
            iterForOf<number>(iter, (value) => {
                visited.push(value);
                if (value === 2) {
                    return STOP_ITERATION;
                }
            });

            assert.deepEqual(visited, [1, 2], "STOP_ITERATION stops the iteration of an iterator");
            assert.equal(returnCalls, 1, "The iterator is closed");
        });

        it("doesn't stop when the callback returns nothing or any other value", () => {
            let visited: number[] = [];
            iterForOf([1, 2, 3], (value) => {
                visited.push(value);
            });

            assert.deepEqual(visited, [1, 2, 3], "Returning nothing");

            const byValue = new Map<number, number>();
            iterForOf([1, 2, 3], (value) => byValue.set(value, value));
            assert.equal(byValue.size, 3, "Returning a Map");

            visited = [];
            iterForOf([1, 2, 3], (value) => visited.push(value) > 1);
            assert.deepEqual(visited, [1, 2, 3], "Returning a boolean");

            visited = [];
            iterForOf([1, 2, 3], (value) => {
                visited.push(value);
                return -2;
            });

            assert.deepEqual(visited, [1, 2, 3], "Returning -2");

            visited = [];
            iterForOf([1, 2, 3], (value) => {
                visited.push(value);
                return "-1";
            });

            assert.deepEqual(visited, [1, 2, 3], "Returning the string \"-1\"");
        });

        it("passes the count and the iterator to the callback, which may leave them out", () => {
            const theValues = ["a", "b", "c"];
            let idx = 0;
            const iter: Iterator<string> = {
                next: () => {
                    return idx < theValues.length ? { done: false, value: theValues[idx++] } : { done: true, value: undefined as any };
                }
            };

            const counts: number[] = [];
            const iters: Iterator<string>[] = [];
            iterForOf(iter, (value, count, it) => {
                counts.push(count + 1);
                iters.push(it);
            });

            assert.deepEqual(counts, [1, 2, 3], "The count is passed");
            assert.equal(iters.length, 3, "The iterator is passed for each value");
            assert.ok(iters[0] === iter && iters[1] === iter && iters[2] === iter, "The iterator which is processed is passed");

            const items: string[] = [];
            iterForOf(["a", "b"], (value) => {
                items.push(value);
            });

            assert.deepEqual(items, ["a", "b"], "A callback without the count and the iterator");

            const indexed: string[] = [];
            iterForOf(new Set(["a", "b"]), (value, count) => {
                indexed.push(count + ":" + value);
            });

            assert.deepEqual(indexed, ["0:a", "1:b"], "A callback with only the count");

            const typed: number[] = [];
            iterForOf(["a", "b"], (value: string, count: number, it: Iterator<string>) => {
                typed.push(count);
                assert.equal(typeof it.next, "function", "The iterator has a next()");
            });

            assert.deepEqual(typed, [0, 1], "A callback which declares the count and the iterator as required");
        });
    });
});

describe("the index iterator (used for an array or array-like which isn't iterable) works like the native array iterator", () => {
    function _nativeValues(value: any): Iterator<any> | null {
        return (Array.prototype as any).values ? (Array.prototype as any).values.call(value) : null;
    }

    it("returns the same value from a next() whose length getter calls next()", () => {
        const getValues = (create: (value: any) => Iterator<any>) => {
            let iter: Iterator<any>;
            let reentered = false;
            let nested: any[] = [];
            let value: any = {
                0: "a",
                1: "b",
                get length() {
                    if (!reentered) {
                        reentered = true;
                        nested.push(iter.next().value);
                    }

                    return 2;
                }
            };

            iter = create(value);
            let outer: any[] = [];
            let next = iter.next();
            while (!next.done) {
                outer.push(next.value);
                next = iter.next();
            }

            return { nested, outer };
        };

        assert.deepEqual(getValues(_createIndexIterator), { nested: ["a"], outer: ["a", "b"] });
        if (_nativeValues([])) {
            assert.deepEqual(getValues(_nativeValues), { nested: ["a"], outer: ["a", "b"] }, "Array.prototype.values");
        }
    });

    it("moves the index before the value is read, so a getter which calls next() gets the next value", () => {
        const getValues = (create: (value: any) => Iterator<any>) => {
            let iter: Iterator<any>;
            let nested: any[] = [];
            let value: any = {
                length: 3,
                get 0() {
                    nested.push(iter.next().value);
                    return "a";
                },
                1: "b",
                2: "c"
            };

            iter = create(value);
            let outer: any[] = [];
            let next = iter.next();
            while (!next.done) {
                outer.push(next.value);
                next = iter.next();
            }

            return { nested, outer };
        };

        assert.deepEqual(getValues(_createIndexIterator), { nested: ["b"], outer: ["a", "c"] });
        if (_nativeValues([])) {
            assert.deepEqual(getValues(_nativeValues), { nested: ["b"], outer: ["a", "c"] }, "Array.prototype.values");
        }
    });

    it("stays done once it is done, even when the array grows", () => {
        const check = (create: (value: any) => Iterator<any>, name: string) => {
            let values = ["a"];
            let iter = create(values);
            assert.equal(iter.next().value, "a", name);
            assert.isTrue(!!iter.next().done, name + ": done");
            values.push("b");
            assert.isTrue(!!iter.next().done, name + ": stays done");
        };

        check(_createIndexIterator, "_createIndexIterator");
        if (_nativeValues([])) {
            check(_nativeValues, "Array.prototype.values");
        }
    });
});

describe("a value which is identified as a Map or Set (by its Symbol.toStringTag) but isn't iterable", () => {
    // Without a forEach() function it isn't processed as a Map or Set (which is only done for one that isn't iterable,
    // eg. on IE 11), so it's handled like any other value which isn't iterable, as the native functions do
    function _createTagged(tag: string, forEachFn?: any) {
        let value: any = {};
        value[Symbol.toStringTag] = tag;
        if (forEachFn !== undefined) {
            value.forEach = forEachFn;
        }

        return value;
    }

    it("iterForOf doesn't process it", function() {
        if (typeof Symbol !== "function" || !Symbol.toStringTag) {
            this.skip();
            return;
        }

        let values: any[] = [];
        iterForOf(_createTagged("Map"), (value) => {
            values.push(value);
        });
        iterForOf(_createTagged("Set", 1), (value) => {
            values.push(value);
        });

        assert.deepEqual(values, []);
    });

    it("iterToArray, polyArrFrom, readArgs and arrAppend handle it like a value which isn't iterable", function() {
        if (typeof Symbol !== "function" || !Symbol.toStringTag) {
            this.skip();
            return;
        }

        let tagged = _createTagged("Set");

        assert.deepEqual(iterToArray(_createTagged("Map")), []);
        assert.deepEqual(iterToArray(_createTagged("Set", "forEach")), []);
        assert.deepEqual(polyArrFrom(_createTagged("Map")), Array.from(_createTagged("Map")), "Like Array.from");
        assert.deepEqual(polyArrFrom(_createTagged("Map")), []);
        assert.deepEqual(readArgs(_createTagged("Map") as any), []);
        assert.deepEqual(arrAppend([1], tagged), [1, tagged], "The value itself is appended");
    });

    it("polyObjFromEntries throws a TypeError, like Object.fromEntries", function() {
        if (typeof Symbol !== "function" || !Symbol.toStringTag) {
            this.skip();
            return;
        }

        assert.throws(() => {
            polyObjFromEntries(_createTagged("Map"));
        }, TypeError);
    });

    it("arrAppend appends a function which is identified as a Map or Set (and has a forEach()) as-is", function() {
        if (typeof Symbol !== "function" || !Symbol.toStringTag) {
            this.skip();
            return;
        }

        let forEachCalls = 0;
        let taggedFn: any = function () {
            // Not called
        };
        taggedFn[Symbol.toStringTag] = "Map";
        taggedFn.forEach = (callback: (value: any, key: any) => void) => {
            forEachCalls++;
            callback(1, "a");
        };

        assert.deepEqual(arrAppend([1], taggedFn), [1, taggedFn], "The function itself is appended");
        assert.equal(forEachCalls, 0, "Its forEach() was not called");
    });
});

// Like on a runtime without Symbol.iterator (eg. IE, where an array isn't iterable and IE 11's Map / Set have no
// iterator functions), an own [Symbol.iterator] of undefined makes the value not iterable, so iterForOf uses its
// fallback. The node-only iterator_no_symbol tests also check the fallback with the modules loaded again without
// Symbol, but the code of a module which is loaded again isn't included in the coverage
describe("iterForOf with an array, Map or Set which isn't iterable", () => {
    function _notIterable<T>(value: T): T {
        (value as any)[Symbol.iterator] = undefined;
        return value;
    }

    it("processes an array by its indexes, including a value added by the callbackFn", function() {
        if (typeof Symbol !== "function" || !Symbol.iterator) {
            this.skip();
            return;
        }

        const values: number[] = [];
        const arr = _notIterable([1, 2, 3]);

        iterForOf(arr, (value) => {
            values.push(value);
            if (value === 1) {
                arr.push(4);
            }
        });

        assert.deepEqual(values, [1, 2, 3, 4], "Like the native array iterator, the values are read as they are iterated");
    });

    it("stops processing an array when the callbackFn returns -1", function() {
        if (typeof Symbol !== "function" || !Symbol.iterator) {
            this.skip();
            return;
        }

        const values: number[] = [];

        iterForOf(_notIterable([1, 2, 3]), (value) => {
            values.push(value);
            if (value === 2) {
                return -1;
            }
        });

        assert.deepEqual(values, [1, 2]);
    });

    it("processes the entries of a Map and the values of a Set using their forEach()", function() {
        if (typeof Symbol !== "function" || !Symbol.iterator) {
            this.skip();
            return;
        }

        const mapValues: any[] = [];
        const setValues: string[] = [];
        const set = _notIterable(new Set(["x", "y"]));

        iterForOf(_notIterable(new Map<string, number>([["a", 1], ["b", 2]])), (value) => {
            mapValues.push(value);
        });

        iterForOf(set, (value) => {
            setValues.push(value);
            if (value === "x") {
                set.add("z");
            }
        });

        assert.deepEqual(mapValues, [["a", 1], ["b", 2]], "The [key, value] entries of the Map");
        assert.deepEqual(setValues, ["x", "y"], "The values of the Set, a value added while it is processed isn't processed (a copy of the values is used)");
    });
});
