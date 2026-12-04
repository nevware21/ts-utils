/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { objForEachKey, objForEachKeySafe } from "../../../../src/object/for_each_key";
import { arrForEach } from "../../../../src/array/forEach";
import { dumpObj } from "../../../../src/helpers/diagnostics";
import { objExtend } from "../../../../src/helpers/extend";
import { objDeepCopy } from "../../../../src/object/copy";
import { STOP_ITERATION } from "../../../../src/helpers/stop_iteration";

describe("object for_each_key tests", () => {
    describe("objForEachKey", () => {
        it("should iterate over all own enumerable keys of an object", () => {
            const obj = { a: 1, b: 2, c: 3 };
            const visitedKeys: string[] = [];
            const values: number[] = [];

            objForEachKey(obj, (key, value) => {
                visitedKeys.push(key);
                values.push(value as number);
            });

            assert.deepEqual(visitedKeys.sort(), ["a", "b", "c"], "Should visit all keys");
            assert.deepEqual(values.sort(), [1, 2, 3], "Should pass the correct values");
        });

        it("should use the provided thisArg", () => {
            const obj = { a: 1, b: 2 };
            const thisObj = { test: "context" };
            let actualThis: any;

            objForEachKey(obj, function(this: any) {
                actualThis = this;
            }, thisObj);

            assert.strictEqual(actualThis, thisObj, "Should use the provided thisArg");
        });

        it("should use the object as this when thisArg is omitted, undefined, or null", () => {
            const obj = { a: 1 };
            let capturedThis: any;

            // omitted thisArg → falls back to the object
            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            });
            assert.strictEqual(capturedThis, obj, "omitting thisArg should use the object as this");

            // explicit undefined → same as omitted
            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            }, undefined);
            assert.strictEqual(capturedThis, obj, "explicit undefined thisArg should use the object as this");

            // null → same as undefined, falls back to object
            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            }, null);
            assert.strictEqual(capturedThis, obj, "null thisArg should use the object as this");
        });

        it("should use falsy-but-not-null/undefined thisArg values as-is", () => {
            const obj = { a: 1 };
            let capturedThis: any;

            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            }, 0);
            assert.strictEqual(capturedThis, 0, "thisArg of 0 should be used as-is");

            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            }, "");
            assert.strictEqual(capturedThis, "", "thisArg of empty string should be used as-is");

            objForEachKey(obj, function(this: any) {
                capturedThis = this;
            }, false);
            assert.strictEqual(capturedThis, false, "thisArg of false should be used as-is");
        });

        it("should break iteration when callback returns -1", () => {
            const obj = { a: 1, b: 2, c: 3, d: 4 };
            const visitedKeys: string[] = [];

            objForEachKey(obj, (key) => {
                visitedKeys.push(key);
                if (key === "b") {
                    return -1;
                }
            });

            // We can't guarantee the order of object properties in all JS implementations,
            // so we need to account for different scenarios
            assert.isTrue(
                visitedKeys.length <= 2,
                "Should stop iteration when callback returns -1"
            );
            assert.isFalse(
                visitedKeys.includes("c") || visitedKeys.includes("d"),
                "Should not visit keys after returning -1"
            );
        });

        it("should only iterate over own properties", () => {
            const parent = { parentProp: "value" };
            const child = Object.create(parent);
            child.childProp = "child value";
            
            const visitedKeys: string[] = [];
            
            objForEachKey(child, (key) => {
                visitedKeys.push(key);
            });

            assert.deepEqual(visitedKeys, ["childProp"], "Should only visit own properties");
        });

        it("should skip non-enumerable properties", () => {
            const obj = { enumProp: "value" };
            Object.defineProperty(obj, "nonEnumProp", {
                value: "hidden",
                enumerable: false
            });
            
            const visitedKeys: string[] = [];
            
            objForEachKey(obj, (key) => {
                visitedKeys.push(key);
            });

            assert.deepEqual(visitedKeys, ["enumProp"], "Should only visit enumerable properties");
        });

        it("should handle null or undefined objects", () => {
            let callCount = 0;
            
            objForEachKey(null, () => {
                callCount++;
            });
            
            objForEachKey(undefined, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for null or undefined objects");
        });

        it("should handle non-object values", () => {
            let callCount = 0;
            
            objForEachKey(42 as any, () => {
                callCount++;
            });
            
            objForEachKey("string" as any, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for non-object values");
        });

        it("should work with complex objects", () => {
            const complexObj = {
                num: 42,
                str: "hello",
                bool: true,
                arr: [1, 2, 3],
                nested: { a: 1, b: 2 },
                func: function() {
                    return "test";
                }
            };
            
            const keys: string[] = [];
            
            objForEachKey(complexObj, (key) => {
                keys.push(key);
            });

            assert.equal(keys.length, 6, "Should iterate over all keys in a complex object");
            assert.includeMembers(keys, ["num", "str", "bool", "arr", "nested", "func"],
                "Should include all expected keys");
        });

        it("should work with empty objects", () => {
            const emptyObj = {};
            let callCount = 0;
            
            objForEachKey(emptyObj, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for empty objects");
        });
        it("should continue iterating when a property getter throws", () => {
            const obj: any = { a: 1 };
            Object.defineProperty(obj, "b", {
                get: function() {
                    throw new Error("getter failed");
                },
                enumerable: true,
                configurable: true
            });
            obj.c = 3;

            const visited: { [key: string]: any } = {};
            assert.doesNotThrow(() => {
                objForEachKey(obj, (key, value) => {
                    visited[key] = value;
                });
            }, "Should not throw when a getter throws");

            assert.deepEqual(Object.keys(visited).sort(), ["a", "c"], "Should visit the other keys and skip the throwing getter");
            assert.equal(visited["a"], 1, "Should pass the value for a");
            assert.isFalse("b" in visited, "Should skip the key of the throwing getter");
            assert.equal(visited["c"], 3, "Should pass the value for c");
        });

        it("should still allow early exit with -1 when a property getter throws", () => {
            const obj: any = { a: 1 };
            Object.defineProperty(obj, "b", {
                get: function() {
                    throw new Error("getter failed");
                },
                enumerable: true,
                configurable: true
            });
            obj.c = 3;
            obj.d = 4;

            const visited: string[] = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
                if (key === "c") {
                    return -1;
                }
            });

            assert.deepEqual(visited, ["a", "c"], "Should skip the throwing getter key and stop after the c key");
        });

        it("should not swallow exceptions thrown by the callback", () => {
            const obj = { a: 1, b: 2 };
            assert.throws(() => {
                objForEachKey(obj, () => {
                    throw new Error("callback failed");
                });
            }, "callback failed");
        });

        it("stops when the callback returns STOP_ITERATION or -1", () => {
            const obj = { a: 1, b: 2, c: 3 };
            let visited: string[] = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
                if (key === "b") {
                    return STOP_ITERATION;
                }
            });

            assert.deepEqual(visited, ["a", "b"], "STOP_ITERATION stops the iteration");

            visited = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
                return key === "a" ? -1 : undefined;
            });

            assert.deepEqual(visited, ["a"], "-1 stops the iteration");
        });

        it("doesn't stop when the callback returns nothing or any other value", () => {
            const obj = { a: 1, b: 2, c: 3 };
            let visited: string[] = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning nothing");

            const byKey = new Map<string, number>();
            objForEachKey(obj, (key, value) => byKey.set(key, value));
            assert.equal(byKey.size, 3, "Returning a Map");

            visited = [];
            objForEachKey(obj, (key) => visited.push(key) > 1);
            assert.deepEqual(visited, ["a", "b", "c"], "Returning a boolean");

            visited = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
                return -2;
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning -2");

            visited = [];
            objForEachKey(obj, (key) => {
                visited.push(key);
                return "-1";
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning the string \"-1\"");
        });
    });

    describe("objForEachKeySafe", () => {
        it("should iterate over all own enumerable keys excluding unsafe keys", () => {
            const obj = { a: 1, b: 2, c: 3 };
            const visitedKeys: string[] = [];
            const values: number[] = [];

            objForEachKeySafe(obj, (key, value) => {
                visitedKeys.push(key);
                values.push(value as number);
            });

            assert.deepEqual(visitedKeys.sort(), ["a", "b", "c"], "Should visit all safe keys");
            assert.deepEqual(values.sort(), [1, 2, 3], "Should pass the correct values");
        });

        it("should filter out __proto__ key", () => {
            const obj = { "name": "Alice" } as { [key: string]: string };
            Object.defineProperty(obj, "__proto__", {
                configurable: true,
                enumerable: true,
                value: "attack",
                writable: true
            });
            const visitedKeys: string[] = [];

            objForEachKeySafe(obj, (key) => {
                visitedKeys.push(key);
            });

            assert.isFalse(visitedKeys.includes("__proto__"), "Should not include __proto__");
            assert.isTrue(visitedKeys.includes("name"), "Should include safe keys");
        });

        it("should filter out constructor key", () => {
            const obj = Object.assign({}, { "constructor": "attack", "name": "Bob" });
            const visitedKeys: string[] = [];

            objForEachKeySafe(obj, (key) => {
                visitedKeys.push(key);
            });

            assert.isFalse(visitedKeys.includes("constructor"), "Should not include constructor");
            assert.isTrue(visitedKeys.includes("name"), "Should include safe keys");
        });

        it("should filter out prototype key", () => {
            const obj = Object.assign({}, { "prototype": "attack", "name": "Charlie" });
            const visitedKeys: string[] = [];

            objForEachKeySafe(obj, (key) => {
                visitedKeys.push(key);
            });

            assert.isFalse(visitedKeys.includes("prototype"), "Should not include prototype");
            assert.isTrue(visitedKeys.includes("name"), "Should include safe keys");
        });

        it("should filter out multiple unsafe keys", () => {
            const obj = {
                "constructor": "attack",
                "prototype": "attack",
                "name": "Dave"
            } as { [key: string]: string };

            Object.defineProperty(obj, "__proto__", {
                configurable: true,
                enumerable: true,
                value: "attack",
                writable: true
            });

            const visitedKeys: string[] = [];

            objForEachKeySafe(obj, (key) => {
                visitedKeys.push(key);
            });

            assert.deepEqual(visitedKeys.sort(), ["name"], "Should only include safe keys");
        });

        it("should use the provided thisArg", () => {
            const obj = { a: 1, b: 2 };
            const thisObj = { test: "context" };
            let actualThis: any;

            objForEachKeySafe(obj, function(this: any) {
                actualThis = this;
            }, thisObj);

            assert.strictEqual(actualThis, thisObj, "Should use the provided thisArg");
        });

        it("should use the object as thisArg when not provided", () => {
            const obj = { a: 1, b: 2 };
            let actualThis: any;

            objForEachKeySafe(obj, function(this: any) {
                actualThis = this;
            });

            assert.strictEqual(actualThis, obj, "Should use the object as thisArg when not provided");
        });

        it("should use the object as this for null / undefined thisArg and falsy values as-is", () => {
            const obj = { a: 1, b: 2 };
            const thisValues: any[] = [];

            objForEachKeySafe(obj, function(this: any) {
                thisValues.push(this);
            }, null);
            objForEachKeySafe(obj, function(this: any) {
                thisValues.push(this);
            }, undefined);
            assert.deepEqual(thisValues, [obj, obj, obj, obj], "null and undefined thisArg should use the object for every key");

            arrForEach([0, "", false], (falsyValue) => {
                const seen: any[] = [];
                objForEachKeySafe(obj, function(this: any) {
                    seen.push(this);
                }, falsyValue);
                assert.equal(seen.length, 2, "Should call the callback for each key");
                assert.strictEqual(seen[0], falsyValue, "thisArg of " + dumpObj(falsyValue) + " should be used as-is");
                assert.strictEqual(seen[1], falsyValue, "thisArg of " + dumpObj(falsyValue) + " should be used as-is for every key");
            });
        });

        it("should break iteration when callback returns -1", () => {
            const obj = { a: 1, b: 2, c: 3, d: 4 };
            const visitedKeys: string[] = [];

            objForEachKeySafe(obj, (key) => {
                visitedKeys.push(key);
                if (key === "b") {
                    return -1;
                }
            });

            assert.isTrue(
                visitedKeys.length <= 2,
                "Should stop iteration when callback returns -1"
            );
            assert.isFalse(
                visitedKeys.includes("c") || visitedKeys.includes("d"),
                "Should not visit keys after returning -1"
            );
        });

        it("should handle null or undefined objects", () => {
            let callCount = 0;
            
            objForEachKeySafe(null, () => {
                callCount++;
            });
            
            objForEachKeySafe(undefined, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for null or undefined objects");
        });

        it("should handle non-object values", () => {
            let callCount = 0;
            
            objForEachKeySafe(42 as any, () => {
                callCount++;
            });
            
            objForEachKeySafe("string" as any, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for non-object values");
        });

        it("should work with complex objects and filter unsafe keys", () => {
            const complexObj = Object.assign({}, {
                num: 42,
                str: "hello",
                bool: true,
                arr: [1, 2, 3],
                nested: { a: 1, b: 2 },
                func: function() {
                    return "test";
                },
                "__proto__": "attack"
            });
            
            const keys: string[] = [];
            
            objForEachKeySafe(complexObj, (key) => {
                keys.push(key);
            });

            assert.isFalse(keys.includes("__proto__"), "Should not include __proto__");
            assert.equal(keys.length, 6, "Should iterate over all safe keys in a complex object");
            assert.includeMembers(keys, ["num", "str", "bool", "arr", "nested", "func"],
                "Should include all safe keys");
        });

        it("should work with empty objects", () => {
            const emptyObj = {};
            let callCount = 0;
            
            objForEachKeySafe(emptyObj, () => {
                callCount++;
            });

            assert.equal(callCount, 0, "Should not call callback for empty objects");
        });
        it("should continue iterating when a property getter throws", () => {
            const obj: any = { a: 1 };
            Object.defineProperty(obj, "b", {
                get: function() {
                    throw new Error("getter failed");
                },
                enumerable: true,
                configurable: true
            });
            obj.c = 3;

            const visited: { [key: string]: any } = {};
            assert.doesNotThrow(() => {
                objForEachKeySafe(obj, (key, value) => {
                    visited[key] = value;
                });
            }, "Should not throw when a getter throws");

            assert.deepEqual(Object.keys(visited).sort(), ["a", "c"], "Should visit the other keys and skip the throwing getter");
            assert.isFalse("b" in visited, "Should skip the key of the throwing getter");
            assert.equal(visited["c"], 3, "Should pass the value for c");
        });

        it("stops when the callback returns STOP_ITERATION or -1", () => {
            const obj = { a: 1, b: 2, c: 3 };
            let visited: string[] = [];
            objForEachKeySafe(obj, (key) => {
                visited.push(key);
                if (key === "b") {
                    return STOP_ITERATION;
                }
            });

            assert.deepEqual(visited, ["a", "b"], "STOP_ITERATION stops the iteration");

            visited = [];
            objForEachKeySafe(obj, (key) => {
                visited.push(key);
                return key === "a" ? -1 : undefined;
            });

            assert.deepEqual(visited, ["a"], "-1 stops the iteration");
        });

        it("doesn't stop when the callback returns nothing or any other value", () => {
            const obj = { a: 1, b: 2, c: 3 };
            let visited: string[] = [];
            objForEachKeySafe(obj, (key) => {
                visited.push(key);
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning nothing");

            const byKey = new Map<string, number>();
            objForEachKeySafe(obj, (key, value) => byKey.set(key, value));
            assert.equal(byKey.size, 3, "Returning a Map");

            visited = [];
            objForEachKeySafe(obj, (key) => visited.push(key) > 1);
            assert.deepEqual(visited, ["a", "b", "c"], "Returning a boolean");

            visited = [];
            objForEachKeySafe(obj, (key) => {
                visited.push(key);
                return -2;
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning -2");

            visited = [];
            objForEachKeySafe(obj, (key) => {
                visited.push(key);
                return "-1";
            });

            assert.deepEqual(visited, ["a", "b", "c"], "Returning the string \"-1\"");
        });
    });
});

describe("the helpers which copy values skip the key of a throwing getter", () => {
    function _createSource(): any {
        const source: any = { b: 2 };
        Object.defineProperty(source, "a", {
            get: () => {
                throw new Error("getter failed");
            },
            enumerable: true,
            configurable: true
        });

        return source;
    }

    it("objExtend keeps the existing value rather than copying undefined", () => {
        assert.deepEqual(objExtend({ a: "keep" }, _createSource()), { a: "keep", b: 2 });
    });

    it("objDeepCopy doesn't copy the key", () => {
        const copy = objDeepCopy(_createSource());
        assert.deepEqual(copy, { b: 2 });
        assert.isFalse("a" in copy, "The key should not be added");
    });
});
