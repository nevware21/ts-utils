/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { arrDrop } from "../../../../src/array/drop";
import { arrForEach } from "../../../../src/array/forEach";
import { arrGroupBy } from "../../../../src/array/groupBy";
import { arrIndexOf } from "../../../../src/array/indexOf";
import { arrPartition } from "../../../../src/array/partition";
import { arrTake } from "../../../../src/array/take";
import { arrTakeWhile } from "../../../../src/array/take_while";
import { objToString } from "../../../../src/helpers/base";
import { dumpObj } from "../../../../src/helpers/diagnostics";
import { safe } from "../../../../src/helpers/safe";
import { objDeepCopy } from "../../../../src/object/copy";
import { forEachOwnKey, forEachOwnKeySafe } from "../../../../src/object/forEachOwnKey";
import { objForEachKey, objForEachKeySafe } from "../../../../src/object/for_each_key";
import { objHasOwnProperty } from "../../../../src/object/has_own_prop";
import { isPlainObject } from "../../../../src/object/is_plain_object";
import { strEndsWith } from "../../../../src/string/ends_with";
import { scheduleTimeout } from "../../../../src/timer/timeout";

// Since 0.20.1 these helpers call a callback (or a native function) with the intrinsic Function.prototype.call and
// apply (fnCall / fnApply), like the native array methods, so they don't use a function's own call or apply property,
// or a replaced Function.prototype.call or apply

/**
 * Replaces the function's own call, apply and bind properties, which the helpers should not use
 */
function _withOwnCall<F extends Function>(fn: F): F {
    (fn as any).call = () => "own call";
    (fn as any).apply = () => "own apply";
    (fn as any).bind = () => () => "own bind";
    return fn;
}

/**
 * Runs the function while Function.prototype.call or apply is replaced, it is restored before any assertion
 */
function _withReplaced(name: "call" | "apply", fn: () => any): any {
    const funcProto: any = Function.prototype;
    const orig = funcProto[name];
    let result: any;

    funcProto[name] = function() {
        return "replaced";
    };
    try {
        result = fn();
    } finally {
        funcProto[name] = orig;
    }

    return result;
}

describe("helpers which call a callback with the intrinsic call", () => {
    it("arrForEach doesn't use the callback's own call property", () => {
        const values: any[] = [];
        const thisArg = { name: "thisArg" };

        arrForEach([1, 2], _withOwnCall(function(this: any, value: number) {
            values.push(value, this);
        }), thisArg);

        assert.deepEqual(values, [1, thisArg, 2, thisArg]);
    });

    it("arrForEach throws a TypeError for a callback which isn't a function, even with a call method", () => {
        assert.throws(() => arrForEach([1], { call: () => 1 } as any), TypeError);
        assert.throws(() => arrForEach([1], null as any), TypeError);
    });

    it("arrPartition, arrTakeWhile and arrGroupBy don't use the callback's own call property", () => {
        assert.deepEqual(arrPartition([1, 2, 3], _withOwnCall((value: number) => value > 1)), [[2, 3], [1]]);
        assert.deepEqual(arrTakeWhile([1, 2, 3], _withOwnCall((value: number) => value < 2)), [1]);
        assert.deepEqual(arrGroupBy([1, 2, 3], _withOwnCall((value: number) => value % 2 ? "odd" : "even")), { odd: [1, 3], even: [2] });
    });

    it("objForEachKey, objForEachKeySafe, forEachOwnKey and forEachOwnKeySafe don't use the callback's own call property", () => {
        const source = { a: 1, b: 2 };
        const results: any[] = [];

        [objForEachKey, objForEachKeySafe, forEachOwnKey, forEachOwnKeySafe].forEach((forEachFn: any) => {
            const keys: any[] = [];
            forEachFn(source, _withOwnCall((key: string, value: number) => {
                keys.push(key, value);
            }));
            results.push(keys);
        });

        assert.deepEqual(results, [["a", 1, "b", 2], ["a", 1, "b", 2], ["a", 1, "b", 2], ["a", 1, "b", 2]]);
    });

    it("objDeepCopy doesn't use the handler's own call property", () => {
        const source = { a: { b: 1 } };
        let calls = 0;

        // The handler doesn't handle any value, so every value is copied by the default handlers (its own call returns a
        // truthy value, which would have returned the source value)
        const copy: any = objDeepCopy(source, _withOwnCall(() => {
            calls++;
            return false;
        }));

        assert.isAbove(calls, 0, "The handler was called");
        assert.notStrictEqual(copy, source, "The source was copied");
        assert.notStrictEqual(copy.a, source.a, "The nested object was copied");
        assert.deepEqual(copy, source);
    });

    it("safe doesn't use the function's own apply property", () => {
        assert.deepEqual(safe(_withOwnCall((a: number, b: number) => a + b), [1, 2]), { v: 3 });

        // A value which isn't a function (even with an apply method) returns the TypeError
        const result = safe({ apply: () => "apply" } as any);
        assert.instanceOf(result.e, TypeError);
        assert.isFalse("v" in result, "There is no value");
    });
});

describe("helpers which call a native function with the intrinsic call or apply", () => {
    it("the unwrapped functions, arrDrop, arrTake and safe work with a replaced Function.prototype.apply", () => {
        const getResults = () => [
            strEndsWith("ab", "b"),
            arrIndexOf([1, 2], 2),
            arrDrop([1, 2, 3], 1),
            arrTake([1, 2, 3], 2),
            safe((a: number, b: number) => a + b, [1, 2]).v
        ];

        assert.deepEqual(_withReplaced("apply", getResults), [true, 1, [2, 3], [1, 2], 3]);
    });

    it("objToString, objHasOwnProperty, isPlainObject and dumpObj work with a replaced Function.prototype.call", () => {
        const getResults = () => [
            objToString([]),
            objHasOwnProperty({ a: 1 }, "a"),
            objHasOwnProperty({ a: 1 }, "b"),
            isPlainObject({ a: 1 }),
            isPlainObject(new Date()),
            dumpObj([1, "a"])
        ];
        const expected = getResults();

        assert.deepEqual(_withReplaced("call", getResults), expected);
        assert.deepEqual(expected.slice(0, 5), ["[object Array]", true, false, true, false]);
    });

    it("scheduleTimeout copies its arguments with a replaced Function.prototype.call", () => {
        let timer: any;
        const enabled = _withReplaced("call", () => {
            timer = scheduleTimeout(() => {}, 10000);
            return timer.enabled;
        });

        timer.cancel();
        assert.isTrue(enabled, "The timer was started");
        assert.isFalse(timer.enabled, "The timer was cancelled");
    });
});
