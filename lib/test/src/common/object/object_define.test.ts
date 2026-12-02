/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { objDefineGet, objDefineAccessors, objDefine, objDefineProps, ObjDefinePropDescriptor, _pushOwnValue } from "../../../../src/object/define";
import { objGetOwnPropertyDescriptor } from "../../../../src/object/get_own_property";
import { objKeys } from "../../../../src/object/object";
import { getLazy, getWritableLazy } from "../../../../src/helpers/lazy";
import { isFunction } from "../../../../src/helpers/base";
import { safe } from "../../../../src/helpers/safe";
import { polyObjFromEntries } from "../../../../src/polyfills/object/objFromEntries";
import { polyArrFrom } from "../../../../src/polyfills/array";

describe("object define tests", () => {
    describe("objDefineGet tests", () => {
        it("should define a property with a value", () => {
            const obj: any = {};
            objDefineGet(obj, "testProp", 42);
            
            assert.equal(obj["testProp"], 42);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isTrue(descriptor?.configurable);
            assert.isTrue(descriptor.enumerable);
            assert.equal(descriptor.value, 42);
            assert.isUndefined(descriptor.get);
            assert.isUndefined(descriptor.set);
        });

        it("should define a getter function", () => {
            const obj: any = {};
            let value = 42;
            objDefineGet(obj, "testProp", () => value);
            
            assert.equal(obj["testProp"], 42);
            value = 100;
            assert.equal(obj["testProp"], 100);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isTrue(descriptor?.configurable);
            assert.isTrue(descriptor.enumerable);
            assert.isFunction(descriptor.get);
            assert.isUndefined(descriptor.set);
        });

        it("should respect configurable and enumerable flags", () => {
            const obj = {};
            objDefineGet(obj, "testProp", 42, false, false);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFalse(descriptor?.configurable);
            assert.isFalse(descriptor.enumerable);
            assert.equal(descriptor.value, 42);
        });

        it("should handle function values correctly", () => {
            const obj: any = {};
            const fn = function() {
                return "Hello darkness my old friend";
            };
            
            // When passing a function as value, it should be treated as a value,
            // not as a getter, because we specifically use the isFunction check
            objDefineGet(obj, "fnAsProp", fn);
            
            assert.isFalse(isFunction(obj["fnAsProp"]));
            assert.equal(obj["fnAsProp"], "Hello darkness my old friend");
            
            // When wrapped in another function, it becomes a getter
            objDefineGet(obj, "fnAsGetter", () => fn);
            
            assert.strictEqual(obj["fnAsGetter"], fn);
        });
    });

    describe("objDefineAccessors tests", () => {
        it("should define getter and setter", () => {
            const obj: any = {};
            let value = 42;
            
            objDefineAccessors(obj, "testProp",
                () => value,
                (v) => {
                    value = v;
                }
            );
            
            assert.equal(obj["testProp"], 42);
            obj["testProp"] = 100;
            assert.equal(value, 100);
            assert.equal(obj["testProp"], 100);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isTrue(descriptor?.configurable);
            assert.isTrue(descriptor.enumerable);
            assert.isFunction(descriptor.get);
            assert.isFunction(descriptor.set);
        });

        it("should define getter only", () => {
            const obj: any = {};
            let value = 42;
            
            objDefineAccessors(obj, "testProp", () => value, null);
            
            assert.equal(obj["testProp"], 42);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFunction(descriptor?.get);
            assert.isUndefined(descriptor?.set);
        });

        it("should define setter only", () => {
            const obj: any = {};
            let value = 42;
            
            objDefineAccessors(obj, "testProp", null, (v) => {
                value = v;
            });
            
            obj["testProp"] = 100;
            assert.equal(value, 100);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isUndefined(descriptor?.get);
            assert.isFunction(descriptor?.set);
        });

        it("should respect configurable and enumerable flags", () => {
            const obj = {};
            let value = 42;
            
            objDefineAccessors(obj, "testProp",
                () => value,
                (v) => {
                    value = v;
                },
                false,  // configurable
                false   // enumerable
            );
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFalse(descriptor?.configurable);
            assert.isFalse(descriptor.enumerable);
        });
    });

    describe("objDefine tests", () => {
        it("should define a data property with value", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", {
                v: 42
            });
            
            assert.equal(obj["testProp"], 42);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isTrue(descriptor?.configurable);
            assert.isTrue(descriptor.enumerable);
            assert.equal(descriptor.value, 42);
            assert.isUndefined(descriptor.get);
        });

        it("should define a writable data property", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", {
                v: 42,
                w: true
            });
            
            assert.equal(obj["testProp"], 42);
            obj["testProp"] = 100;
            assert.equal(obj["testProp"], 100);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isTrue(descriptor?.writable);
        });

        it("should define a non-enumerable property", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", {
                v: 42,
                e: false
            });
            
            assert.equal(obj["testProp"], 42);
            assert.deepEqual(objKeys(obj), []);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFalse(descriptor?.enumerable);
        });

        it("should define a non-configurable property", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", {
                v: 42,
                c: false
            });
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFalse(descriptor?.configurable);
            
            // Attempt to reconfigure should fail
            let didThrow = false;
            try {
                objDefine(obj, "testProp", {
                    v: 100
                });
            } catch (e) {
                didThrow = true;
            }
            
            assert.isTrue(didThrow, "Modifying a non-configurable property should throw");
            assert.equal(obj["testProp"], 42);
        });

        it("should define accessor properties", () => {
            const obj: any = {};
            let value = 42;
            
            objDefine(obj, "testProp", {
                g: () => value,
                s: (v) => {
                    value = v;
                }
            });
            
            assert.equal(obj["testProp"], 42);
            obj["testProp"] = 100;
            assert.equal(obj["testProp"], 100);
            assert.equal(value, 100);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFunction(descriptor?.get);
            assert.isFunction(descriptor?.set);
        });

        it("should handle lazy values", () => {
            const obj: any = {};
            let initCount = 0;
            
            const lazy = getLazy(() => {
                initCount++;
                return 42;
            });
            
            objDefine(obj, "testProp", {
                l: lazy
            });
            
            // Value should not be initialized yet
            assert.equal(initCount, 0);
            
            // Access should initialize it
            assert.equal(obj["testProp"], 42);
            assert.equal(initCount, 1);
            
            // Second access shouldn't re-initialize
            assert.equal(obj["testProp"], 42);
            assert.equal(initCount, 1);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFunction(descriptor?.get);
        });
        
        it("should handle lazy values with setters", () => {
            const obj: any = {};
            let value = 42;
            
            const lazy = getWritableLazy(() => value);
            
            objDefine(obj, "testProp", {
                l: lazy
            });
            
            assert.equal(obj["testProp"], 42);
            
            // Test if we can set the value
            obj["testProp"] = 100;
            assert.equal(obj["testProp"], 100);
            assert.equal(lazy.v, 100);
        });
    });

    describe("objDefineProps tests", () => {
        it("should define multiple data properties", () => {
            const obj: any = {};
            
            objDefineProps(obj, {
                "prop1": { v: 10 },
                "prop2": { v: 20 },
                "prop3": { v: 30 }
            });
            
            assert.equal(obj["prop1"], 10);
            assert.equal(obj["prop2"], 20);
            assert.equal(obj["prop3"], 30);
        });
        
        it("should define data and accessor properties together", () => {
            const obj: any = {};
            let value = 42;
            
            objDefineProps(obj, {
                "dataProp": {
                    v: 10,
                    w: true
                },
                "accessorProp": {
                    g: () => value,
                    s: (v) => {
                        value = v;
                    }
                }
            });
            
            // Test data property
            assert.equal(obj["dataProp"], 10);
            obj["dataProp"] = 20;
            assert.equal(obj["dataProp"], 20);
            
            // Test accessor property
            assert.equal(obj["accessorProp"], 42);
            obj["accessorProp"] = 100;
            assert.equal(obj["accessorProp"], 100);
            assert.equal(value, 100);
        });
        
        it("should set property attributes correctly", () => {
            const obj: any = {};
            
            objDefineProps(obj, {
                "normalProp": { v: 10 , w: true },
                "nonEnumProp": { v: 20, e: false },
                "nonConfProp": { v: 30, c: false },
                "nonWritableProp": { v: 40, w: false }
            });
            
            // Check enumerability
            assert.deepEqual(objKeys(obj).sort(), ["nonConfProp", "nonWritableProp", "normalProp"]);
            
            // Check configurability
            let didThrow = false;
            try {
                objDefine(obj, "nonConfProp", { v: 100 });
            } catch (e) {
                didThrow = true;
            }
            assert.isTrue(didThrow);
            
            // Check writability
            obj["normalProp"] = 100;
            assert.equal(obj["normalProp"], 100);
            
            safe(() => obj["nonWritableProp"] = 200);
            assert.equal(obj["nonWritableProp"], 40, "Non-writable property should not change");
        });
        
        it("should handle symbol properties", () => {
            // Skip if symbols aren't supported
            if (typeof Symbol !== "function") {
                return;
            }
            
            const obj: any = {};
            const symbolKey = Symbol("test");
            
            objDefineProps(obj, {
                [symbolKey]: { v: 42 }
            });
            
            assert.equal(obj[symbolKey], 42);
        });
        
        it("should handle lazy values in multiple properties", () => {
            const obj: any = {};
            let init1Count = 0;
            let init2Count = 0;
            const lazy1 = getLazy(() => {
                init1Count++;
                return "In restless dreams I walked alone";
            });
            
            const lazy2 = getLazy(() => {
                init2Count++;
                return "Narrow streets of cobblestone";
            });
            
            objDefineProps(obj, {
                "lazyProp1": { l: lazy1 },
                "lazyProp2": { l: lazy2 }
            });
            
            // Values should not be initialized yet
            assert.equal(init1Count, 0);
            assert.equal(init2Count, 0);
            // Access first property
            assert.equal(obj["lazyProp1"], "In restless dreams I walked alone");
            assert.equal(init1Count, 1);
            assert.equal(init2Count, 0);
            
            // Access second property
            assert.equal(obj["lazyProp2"], "Narrow streets of cobblestone");
            assert.equal(init1Count, 1);
            assert.equal(init2Count, 1);
        });
    });

    describe("edge cases and error handling", () => {
        it("should handle redefining properties when allowed", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", { v: 42 });
            assert.equal(obj["testProp"], 42);
            
            // Redefine with new value
            objDefine(obj, "testProp", { v: 100 });
            assert.equal(obj["testProp"], 100);
        });
        
        it("should handle undefined values correctly", () => {
            const obj: any = {};
            
            objDefine(obj, "testProp", { v: undefined });
            
            assert.isTrue("testProp" in obj);
            assert.isUndefined(obj["testProp"]);
        });
        
        it("should convert between property descriptor formats correctly", () => {
            const obj: any = {};
            
            // This tests the _createProp internal function
            const propDesc: ObjDefinePropDescriptor = {
                e: false,
                c: false,
                v: 42,
                w: true
            };
            
            objDefine(obj, "testProp", propDesc);
            
            const descriptor = objGetOwnPropertyDescriptor(obj, "testProp");
            assert.isFalse(descriptor?.enumerable);
            assert.isFalse(descriptor.configurable);
            assert.equal(descriptor.value, 42);
            assert.isTrue(descriptor.writable);
        });
    });
});

describe("objDefine with a polluted Object.prototype", () => {
    // Adds the properties to Object.prototype (like prototype pollution) while calling the function, and always removes them
    // again before any assert is used
    function _withPollution(props: { [key: string]: any }, fn: () => void) {
        const objProto: any = Object.prototype;
        const keys = objKeys(props);
        const previous: any = {};
        for (let lp = 0; lp < keys.length; lp++) {
            previous[keys[lp]] = Object.getOwnPropertyDescriptor(objProto, keys[lp]);
        }

        try {
            for (let lp = 0; lp < keys.length; lp++) {
                objProto[keys[lp]] = props[keys[lp]];
            }

            fn();
        } finally {
            for (let lp = 0; lp < keys.length; lp++) {
                if (previous[keys[lp]]) {
                    Object.defineProperty(objProto, keys[lp], previous[keys[lp]]);
                } else {
                    delete objProto[keys[lp]];
                }
            }
        }
    }

    it("defines the value rather than an inherited value, get, writable or lazy value", () => {
        const results: any = {};
        _withPollution({ value: "polluted" }, () => {
            const target: any = {};
            objDefine(target, "a", { v: undefined });
            results.a = Object.getOwnPropertyDescriptor(target, "a");
        });

        _withPollution({ get: () => "polluted" }, () => {
            const target: any = {};
            results.b = safe(() => {
                objDefine(target, "b", { v: 1 });
                return Object.getOwnPropertyDescriptor(target, "b");
            });
        });

        _withPollution({ writable: true }, () => {
            const target: any = {};
            objDefine(target, "c", { v: 1 });
            results.c = Object.getOwnPropertyDescriptor(target, "c");
        });

        _withPollution({ l: { v: "polluted" } }, () => {
            const target: any = {};
            results.d = safe(() => {
                objDefine(target, "d", { v: 1 });
                return Object.getOwnPropertyDescriptor(target, "d");
            });
        });

        assert.deepEqual(results.a, { value: undefined, writable: false, enumerable: true, configurable: true }, "An inherited value is not used");
        assert.isUndefined(results.b.e, "An inherited get should not make the descriptor invalid");
        assert.deepEqual(results.b.v, { value: 1, writable: false, enumerable: true, configurable: true });
        assert.deepEqual(results.c, { value: 1, writable: false, enumerable: true, configurable: true }, "An inherited writable is not used");
        assert.isUndefined(results.d.e, "An inherited lazy value should not make the descriptor invalid");
        assert.deepEqual(results.d.v, { value: 1, writable: false, enumerable: true, configurable: true });
        assert.isUndefined(({} as any).value, "Object.prototype is restored");
    });

    it("only uses the descriptor keys it knows, so an unexpected or polluted key doesn't change the property", () => {
        const results: any = {};

        // A key which isn't a descriptor key, but which Object.prototype maps to one (eg. by prototype pollution)
        _withPollution({ x: "get" }, () => {
            const target: any = {};
            results.a = safe(() => {
                objDefine(target, "a", { v: 1, x: () => "polluted" } as any);
                return Object.getOwnPropertyDescriptor(target, "a");
            });
        });

        assert.isUndefined(results.a.e, "A polluted key should not make the descriptor invalid");
        assert.deepEqual(results.a.v, { value: 1, writable: false, enumerable: true, configurable: true });

        // Own "__proto__" and "constructor" keys (eg. from JSON.parse) are not descriptor keys
        const target: any = {};
        objDefine(target, "b", JSON.parse("{ \"v\": 1, \"__proto__\": { \"get\": 1 }, \"constructor\": 2 }"));
        assert.deepEqual(Object.getOwnPropertyDescriptor(target, "b"), { value: 1, writable: false, enumerable: true, configurable: true });
    });

    it("a lazy value only has a setter when its \"v\" has an own setter, rather than an inherited set", () => {
        const results: any = {};
        const lazyValue = { v: 12 };
        _withPollution({ set: () => {
            // A polluted setter
        } }, () => {
            const target: any = {};
            objDefine(target, "a", { l: lazyValue as any });
            results.desc = Object.getOwnPropertyDescriptor(target, "a");
        });

        assert.isUndefined(results.desc.set, "The property should not have a setter");
        assert.equal(lazyValue.v, 12);
    });

    it("a lazy value keeps its setter when Object.prototype has an s", () => {
        const results: any = {};
        _withPollution({ s: 1 }, () => {
            const target: any = {};
            objDefine(target, "a", { l: getWritableLazy(() => 9) });
            target.a = 10;
            results.value = target.a;
            results.desc = Object.getOwnPropertyDescriptor(target, "a");
        });

        assert.ok(isFunction(results.desc.set), "The lazy value's setter should be defined");
        assert.equal(results.value, 10);
    });

    it("the polyfills which define values don't use an inherited value", () => {
        const results: any = {};
        _withPollution({ value: "polluted", 0: "inherited index" }, () => {
            results.fromEntries = polyObjFromEntries([["a", undefined]]);
            results.arrFrom = polyArrFrom([undefined]);
        });

        assert.isUndefined(results.fromEntries.a, "polyObjFromEntries");
        assert.isTrue(Object.prototype.hasOwnProperty.call(results.arrFrom, 0), "polyArrFrom defines an own value");
        assert.isUndefined(results.arrFrom[0], "polyArrFrom");
    });
});

describe("objDefine descriptor handling", () => {
    it("throws a TypeError for a null or undefined descriptor, like Object.defineProperty", () => {
        assert.throws(() => objDefine({} as any, "a", undefined as any), TypeError);
        assert.throws(() => objDefine({} as any, "a", null as any), TypeError);
        assert.throws(() => objDefineProps({}, { a: null as any }), TypeError);
        assert.throws(() => Object.defineProperty({}, "a", undefined as any), TypeError);
    });

    it("objDefineProps skips a string or symbol key whose getter throws", function() {
        if (typeof Symbol !== "function") {
            this.skip();
            return;
        }

        const throwSym = Symbol("throws");
        const okSym = Symbol("ok");
        const propDescMap: any = {
            a: { v: 1 },
            get b() {
                throw new Error("b");
            },
            [okSym]: { v: 2 }
        };

        Object.defineProperty(propDescMap, throwSym, {
            get: () => {
                throw new Error("symbol");
            },
            enumerable: true
        });

        const target: any = objDefineProps({}, propDescMap);
        assert.deepEqual([target.a, target[okSym]], [1, 2]);
        assert.isFalse("b" in target, "The string key whose getter throws is skipped");
        assert.isFalse(throwSym in target, "The symbol key whose getter throws is skipped");
    });

    it("objDefine throws the error of a getter of the descriptor and defines nothing, like Object.defineProperty", () => {
        ["v", "w", "e", "c", "g", "s", "l"].forEach((descKey) => {
            const target: any = {};
            const descriptor: any = {};
            Object.defineProperty(descriptor, descKey, {
                get: () => {
                    throw new Error("descriptor " + descKey);
                },
                enumerable: true
            });

            assert.throws(() => objDefine(target, "a", descriptor), "descriptor " + descKey);
            assert.isFalse("a" in target, "Nothing is defined when the " + descKey + " getter throws");
        });

        const native: any = {};
        assert.throws(() => Object.defineProperty(native, "a", {
            value: 1,
            get enumerable(): boolean {
                throw new Error("native");
            }
        }), "native");
        assert.isFalse("a" in native);
    });

    it("objDefineProps throws the error of a getter of one of its descriptors and defines none of the properties, like Object.defineProperties", () => {
        const target: any = {};
        assert.throws(() => objDefineProps(target, {
            a: { v: 1 },
            b: {
                get v(): any {
                    throw new Error("descriptor b");
                }
            },
            c: { v: 3 }
        }), "descriptor b");
        assert.deepEqual(Object.getOwnPropertyNames(target), [], "Nothing is defined");

        const native: any = {};
        assert.throws(() => Object.defineProperties(native, {
            a: { value: 1 },
            b: {
                get value(): any {
                    throw new Error("native");
                }
            },
            c: { value: 3 }
        }), "native");
        assert.deepEqual(Object.getOwnPropertyNames(native), []);
    });

    it("only reads the descriptor keys of a descriptor, the getter of any other key isn't called", () => {
        const reads: string[] = [];
        const descriptor: any = {
            get v() {
                reads.push("v");
                return 1;
            },
            get other(): any {
                reads.push("other");
                throw new Error("other");
            }
        };
        Object.defineProperty(descriptor, "constructor", {
            get: () => {
                reads.push("constructor");
                throw new Error("constructor");
            },
            enumerable: true
        });

        const target: any = {};
        objDefine(target, "a", descriptor);
        objDefineProps(target, { b: descriptor });

        assert.equal(target.a, 1);
        assert.equal(target.b, 1);
        assert.deepEqual(reads, ["v", "v"], "Only the v getter is read, once for each property");
    });

    it("objDefineProps throws a TypeError for a null or undefined propDescMap, like Object.defineProperties", () => {
        assert.throws(() => objDefineProps({}, null as any), TypeError);
        assert.throws(() => objDefineProps({}, undefined as any), TypeError);
        assert.throws(() => Object.defineProperties({}, null as any), TypeError);
    });

    it("objDefineProps doesn't throw for a falsy propDescMap which isn't null or undefined, like Object.defineProperties", () => {
        const target = {};
        assert.strictEqual(objDefineProps(target, 0 as any), target);
        assert.strictEqual(objDefineProps(target, "" as any), target);
        assert.strictEqual(Object.defineProperties(target, 0 as any), target);
    });

    it("objDefineProps defines each index of a primitive string propDescMap as a read-only undefined property, like a String object", () => {
        const target: any = objDefineProps({}, "ab" as any);
        const strTarget: any = objDefineProps({}, new String("ab") as any);
        const desc: any = Object.getOwnPropertyDescriptor(target, "0");

        assert.deepEqual(Object.keys(target), ["0", "1"]);
        assert.isUndefined(target[0]);
        assert.isFalse(desc.writable, "The index is read-only");
        assert.deepEqual(desc, Object.getOwnPropertyDescriptor(strTarget, "0"), "Like the index of a String object");
    });

    it("a getter (g) or setter (s) takes precedence over a lazy value (l)", () => {
        const target: any = {};
        objDefine(target, "a", { l: getLazy(() => "lazy"), g: () => "getter" } as any);
        objDefine(target, "b", { g: () => "getter", l: getLazy(() => "lazy") } as any);
        assert.equal(target.a, "getter");
        assert.equal(target.b, "getter");

        const sets: any[] = [];
        objDefine(target, "c", { l: getWritableLazy(() => "lazy"), s: (value: any) => sets.push(value) } as any);
        target.c = 5;
        assert.deepEqual(sets, [5], "The setter should be used");
        assert.equal(target.c, "lazy", "The lazy value is still the getter");
    });

    it("only uses the descriptor's own properties, an inherited lazy value (l) is ignored", () => {
        const target: any = {};
        objDefine(target, "a", Object.create({ l: getLazy(() => 42) }));
        objDefine(target, "b", { l: getLazy(() => 42) });
        assert.isUndefined(target.a, "An inherited lazy value should not be used");
        assert.equal(target.b, 42);
    });

    it("objDefineProps defines a \"__proto__\" key (eg. from JSON.parse) like Object.defineProperties", () => {
        const target: any = {};
        objDefineProps(target, JSON.parse("{ \"__proto__\": { \"v\": 1 } }"));
        const native: any = {};
        Object.defineProperties(native, JSON.parse("{ \"__proto__\": { \"value\": 1, \"enumerable\": true, \"configurable\": true } }"));

        assert.deepEqual(Object.getOwnPropertyDescriptor(target, "__proto__"), Object.getOwnPropertyDescriptor(native, "__proto__"));
        assert.strictEqual(Object.getPrototypeOf(target), Object.prototype, "The prototype should not be changed");
    });
});

describe("_pushOwnValue", () => {
    it("adds the value as the last index", () => {
        const values: any[] = ["a"];
        _pushOwnValue(values, "b");

        assert.deepEqual(values, ["a", "b"]);
        assert.deepEqual(Object.getOwnPropertyDescriptor(values, "1"), { value: "b", writable: true, enumerable: true, configurable: true });
    });

    it("adds an own data property when Array.prototype has a setter or read-only value for the index", () => {
        const previous = Object.getOwnPropertyDescriptor(Array.prototype, "0");
        let setterCalls = 0;
        const kinds: { [name: string]: PropertyDescriptor } = {
            setter: {
                set: () => {
                    setterCalls++;
                },
                configurable: true
            },
            "read-only": {
                value: "RO",
                writable: false,
                configurable: true
            }
        };
        const results: { [name: string]: any[] } = {};

        Object.keys(kinds).forEach((kind) => {
            try {
                Object.defineProperty(Array.prototype, "0", kinds[kind]);
                results[kind] = [];
                _pushOwnValue(results[kind], kind);
            } finally {
                // Restore Array.prototype before any assert is used
                if (previous) {
                    Object.defineProperty(Array.prototype, "0", previous);
                } else {
                    delete (Array.prototype as any)[0];
                }
            }
        });

        assert.equal(setterCalls, 0, "The Array.prototype setter was not called");
        Object.keys(kinds).forEach((kind) => {
            assert.deepEqual(Object.getOwnPropertyDescriptor(results[kind], "0"), { value: kind, writable: true, enumerable: true, configurable: true }, kind);
            assert.equal(results[kind].length, 1, kind);
        });
    });

    it("adds an own data property when Object.prototype has a get or set property (which isn't used by the descriptor)", () => {
        const previous = Object.getOwnPropertyDescriptor(Array.prototype, "0");
        const values: any[] = [];
        let error: any;
        try {
            // Array.prototype first, as its descriptor would also use Object.prototype.get / set
            Object.defineProperty(Array.prototype, "0", {
                value: "RO",
                writable: false,
                configurable: true
            });
            (Object.prototype as any).get = function () {
                return "get";
            };
            (Object.prototype as any).set = function () {
                // Ignored
            };

            _pushOwnValue(values, "a");
        } catch (e) {
            error = e;
        } finally {
            // Restore Object.prototype first, before the Array.prototype descriptor is used
            delete (Object.prototype as any).get;
            delete (Object.prototype as any).set;
            if (previous) {
                Object.defineProperty(Array.prototype, "0", previous);
            } else {
                delete (Array.prototype as any)[0];
            }
        }

        assert.equal(error, undefined, "No exception was thrown");
        assert.deepEqual(Object.getOwnPropertyDescriptor(values, "0"), { value: "a", writable: true, enumerable: true, configurable: true });
    });

    it("checks the prototype of Array.prototype for every value, so a Proxy which a callback adds after the first value isn't used", function() {
        if (typeof Proxy !== "function") {
            this.skip();
            return;
        }

        const orgProto = Object.getPrototypeOf(Array.prototype);
        let traps = "";
        const proxy = new Proxy(orgProto, {
            has: (target, key) => {
                // A string rather than an array (whose push would call this Proxy's set trap)
                typeof key === "string" && /^[0-9]+$/.test(key) && (traps += " has(" + key + ")");
                return Reflect.has(target, key);
            },
            set: (target, key, value, receiver) => {
                typeof key === "string" && /^[0-9]+$/.test(key) && (traps += " set(" + key + ")");
                return Reflect.set(target, key, value, receiver);
            }
        });

        const values: any[] = [];
        try {
            _pushOwnValue(values, "a");

            // Like a mapFn (or a getter) which changes the prototype of Array.prototype between the values
            Object.setPrototypeOf(Array.prototype, proxy);
            _pushOwnValue(values, "b");
            _pushOwnValue(values, "c");
        } finally {
            // Restored before any assert is used
            Object.setPrototypeOf(Array.prototype, orgProto);
        }

        assert.equal(traps, "", "The Proxy's traps were not called");
        assert.deepEqual(values, ["a", "b", "c"]);
        assert.deepEqual(Object.getOwnPropertyDescriptor(values, "2"), { value: "c", writable: true, enumerable: true, configurable: true });
    });
});

describe("objDefine with a descriptor key whose value is undefined", () => {
    it("throws a TypeError for an undefined value with a getter (or an undefined getter with a value), like Object.defineProperty", () => {
        const target: any = {};
        assert.throws(() => objDefine(target, "a", { g: () => 1, v: undefined }), TypeError);
        assert.throws(() => objDefine(target, "b", { g: () => 2, w: undefined }), TypeError);
        assert.throws(() => objDefine(target, "c", { l: getLazy(() => 3), v: undefined } as any), TypeError);
        assert.throws(() => objDefine(target, "d", { v: 4, g: undefined }), TypeError);

        // A descriptor field is used when it is present, even when its value is undefined
        assert.throws(() => Object.defineProperty({}, "a", { get: () => 1, value: undefined }), TypeError);
        assert.throws(() => Object.defineProperty({}, "d", { value: 4, get: undefined }), TypeError);

        assert.deepEqual(objKeys(target), [], "nothing is defined");
    });

    it("keeps the defaults for an undefined enumerable or configurable", () => {
        const target: any = {};
        objDefine(target, "a", { v: 1, e: undefined, c: undefined });

        const desc = objGetOwnPropertyDescriptor(target, "a");
        assert.equal(desc.enumerable, true);
        assert.equal(desc.configurable, true);
    });
});

describe("objDefine with an undefined descriptor key and an existing property", () => {
    it("replaces an existing value with an undefined value, like Object.defineProperty", () => {
        const getter = () => 7;
        const results: any[] = [
            objDefine({ x: 5 }, "x", { v: undefined }),
            objDefine({ x: null }, "x", { v: undefined }),
            objDefineProps({ x: 5 }, { x: { v: undefined } }),
            objDefineGet({ x: 5 }, "x", undefined),
            objDefine(Object.defineProperty({}, "x", { get: getter, configurable: true }) as any, "x", { v: undefined })
        ];

        const native: any = Object.defineProperty({ x: 5 }, "x", { value: undefined });
        assert.isUndefined(native.x, "native");

        for (let lp = 0; lp < results.length; lp++) {
            const desc = objGetOwnPropertyDescriptor(results[lp], "x");
            assert.isUndefined(results[lp].x, "result " + lp);
            assert.isTrue("value" in desc, "result " + lp + " is a data property");
            assert.isUndefined(desc.get, "result " + lp + " has no getter");
        }
    });

    it("uses an undefined writable, so an existing writable property becomes read-only", () => {
        const target: any = { a: 5, b: 6 };
        objDefine(target, "a", { v: 1, w: undefined });
        objDefine(target, "b", { w: undefined });

        const native: any = Object.defineProperty({ a: 5 }, "a", { value: 1, writable: undefined });
        assert.isFalse(objGetOwnPropertyDescriptor(native, "a").writable, "native");

        const descA = objGetOwnPropertyDescriptor(target, "a");
        assert.equal(descA.value, 1);
        assert.isFalse(descA.writable, "a is read-only");

        const descB = objGetOwnPropertyDescriptor(target, "b");
        assert.equal(descB.value, 6, "b keeps its value");
        assert.isFalse(descB.writable, "b is read-only");
    });

    it("uses an undefined getter or setter with a getter or setter, so it replaces the existing one", () => {
        const target: any = {};
        let setValue: any;
        const setter = (value: any) => {
            setValue = value;
        };

        objDefine(target, "a", { g: () => 7, s: setter });
        objDefine(target, "a", { g: () => 8, s: undefined });
        objDefine(target, "b", { g: () => 7 });
        objDefine(target, "b", { g: undefined, s: setter });

        const descA = objGetOwnPropertyDescriptor(target, "a");
        assert.equal(target.a, 8);
        assert.isUndefined(descA.set, "a's setter was removed");

        const descB = objGetOwnPropertyDescriptor(target, "b");
        assert.isUndefined(descB.get, "b's getter was removed");
        assert.equal(descB.set, setter);
        target.b = 3;
        assert.equal(setValue, 3);
    });

    it("uses an undefined getter or setter without a value, so it defines an accessor, like Object.defineProperty", () => {
        const target: any = { b: 5 };
        objDefine(target, "a", { g: undefined });
        objDefine(target, "b", { s: undefined });
        objDefine(target, "c", { g: () => 7 });
        objDefine(target, "c", { g: undefined, s: undefined });

        const native: any = Object.defineProperty({ b: 5 }, "b", { set: undefined });
        assert.isFalse("value" in objGetOwnPropertyDescriptor(native, "b"), "native is an accessor");

        // A new property and an existing value become an accessor without a getter or setter, and an existing
        // accessor loses its getter
        const keys = ["a", "b", "c"];
        for (let lp = 0; lp < keys.length; lp++) {
            const desc = objGetOwnPropertyDescriptor(target, keys[lp]);
            assert.isFalse("value" in desc, keys[lp] + " is an accessor");
            assert.isUndefined(desc.get, keys[lp] + " has no getter");
            assert.isUndefined(desc.set, keys[lp] + " has no setter");
            assert.isUndefined(target[keys[lp]], keys[lp]);
        }
    });

    it("throws a TypeError for an undefined key of the other kind of descriptor, also for an existing property, like Object.defineProperty", () => {
        const getter = () => 7;
        const setter = (value: any) => {
            throw new Error("The setter is not called: " + value);
        };
        const target: any = { a: 5 };
        const accessor: any = objDefine({} as any, "a", { g: getter, s: setter });
        const descriptors: any[] = [
            { v: undefined, g: getter },
            { v: undefined, l: getLazy(() => 7) },
            { v: undefined, w: undefined, s: setter },
            { w: undefined, g: getter },
            { v: 4, g: undefined },
            { v: 4, s: undefined }
        ];

        for (let lp = 0; lp < descriptors.length; lp++) {
            assert.throws(() => objDefine(target, "a", descriptors[lp]), TypeError);
            assert.throws(() => objDefine(accessor, "a", descriptors[lp]), TypeError);
        }

        assert.throws(() => Object.defineProperty({}, "a", { value: undefined, get: getter }), TypeError);
        assert.throws(() => Object.defineProperty({}, "a", { value: 4, set: undefined }), TypeError);

        // Neither property was changed
        assert.equal(target.a, 5);
        assert.equal(accessor.a, 7);
    });

    it("throws a TypeError when both kinds of descriptor key are undefined, like Object.defineProperty", () => {
        const target: any = { b: 5 };
        assert.throws(() => objDefine(target, "a", { v: undefined, g: undefined }), TypeError);
        assert.throws(() => objDefine(target, "b", { v: undefined, s: undefined }), TypeError);
        assert.throws(() => objDefine(target, "b", { w: undefined, g: undefined, s: undefined }), TypeError);
        assert.throws(() => Object.defineProperty({}, "a", { value: undefined, get: undefined }), TypeError);

        assert.isFalse("a" in target, "a isn't defined");
        assert.equal(target.b, 5, "b is unchanged");
    });

    it("keeps the lazy value's getter or setter for an undefined getter or setter, as in v0.16.0", () => {
        const target: any = {};
        objDefine(target, "a", { l: getLazy(() => 7), g: undefined });
        objDefine(target, "b", { l: getWritableLazy(() => 9), s: undefined });
        objDefine(target, "c", { l: getLazy(() => 7), g: () => 8 });

        assert.equal(target.a, 7, "a uses the lazy value");
        assert.equal(target.b, 9);
        target.b = 10;
        assert.equal(target.b, 10, "b uses the lazy value's setter");
        assert.equal(target.c, 8, "a getter takes precedence over the lazy value");
    });

    it("still throws a TypeError when both kinds of descriptor key have a value", () => {
        assert.throws(() => objDefine({} as any, "a", { v: 1, g: () => 7 }), TypeError);
        assert.throws(() => objDefine({} as any, "a", { v: undefined, w: true, g: () => 7 }), TypeError);
        assert.throws(() => objDefine({} as any, "a", { w: false, s: undefined, l: getLazy(() => 7) } as any), TypeError);
    });
});
