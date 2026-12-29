/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import {
    _getGlobalInstFn, getDocument, getGlobal, getHistory, getInst, getNavigator, getProcess, getQueueMicrotask, getWindow, isNode, isWebWorker
} from "../../../../src/helpers/environment";
import * as cacheHelpers from "../../../../src/helpers/cache";
import { setBypassLazyCache } from "../../../../src/helpers/lazy";
import { getPerformance } from "../../../../src/helpers/perf";
import { _createBuiltinIter } from "../../../../src/internal/builtin_iter";
import { getSymbol, symbolFor, symbolKeyFor } from "../../../../src/symbol/symbol";
import { getCancelIdleCallback, getIdleCallback } from "../../../../src/timer/idle";
import { _resolveScheduleFn } from "../../../../src/timer/microtasks/resolveScheduleFn";
import { _eTaskQueueType } from "../../../../src/timer/microtasks/taskQueue";
import { getProcessNextTick } from "../../../../src/timer/nextTick";

describe("global values which are read while the lazy cache is bypassed", () => {
    let theGlobal: any = getGlobal();

    /**
     * Returns the result of the function, which is called while the named global has the value
     */
    function _withGlobal<T>(name: string, value: any, theFn: () => T): T {
        let orgDescriptor = Object.getOwnPropertyDescriptor(theGlobal, name);
        Object.defineProperty(theGlobal, name, { value: value, configurable: true, enumerable: true, writable: true });
        try {
            return theFn();
        } finally {
            if (orgDescriptor) {
                Object.defineProperty(theGlobal, name, orgDescriptor);
            } else {
                // Not defined, or inherited by the global (eg. the navigator of a worker)
                delete theGlobal[name];
            }
        }
    }

    /**
     * Checks that the value is read for each call while the bypass is on, and that the value which was cached before it is
     * used again once it is off (not one which was read while it was on)
     * @param name - The name of the global which the value is read from
     * @param fakes - 3 different values for the global
     * @param readValue - Reads the value
     * @param expected - The value which is read from each of the fakes, defaults to the fakes
     */
    function _checkValue(name: string, fakes: any[], readValue: () => any, expected?: any[]) {
        let results: any[] = [];
        let theExpected = expected || fakes;

        // Cache the runtime's own value before the bypass is on
        setBypassLazyCache(false);
        let ownValue = readValue();

        for (let idx = 0; idx < fakes.length; idx++) {
            setBypassLazyCache(idx < 2);
            results.push(_withGlobal(name, fakes[idx], readValue));
        }

        assert.equal(results.length, 3, "Each value was read");
        assert.ok(results[0] === theExpected[0], "The current " + name + " is used while the bypass is on");
        assert.ok(results[1] === theExpected[1], "The replaced " + name + " is used while the bypass is on");
        assert.ok(results[2] === ownValue, "The " + name + " which was cached before the bypass is used once it is off");
        assert.ok(readValue() === ownValue, "The " + name + " is still cached");
    }

    function _createObjs() {
        return [{}, {}, {}];
    }

    function _createFns() {
        return _createObjs().map(() => function () {
            // Not called
        });
    }

    afterEach(() => {
        setBypassLazyCache(false);

        // Drop the global, as a fake one was cached when it was read while the bypass was off
        getGlobal(false);

        // The result for a fake self may be cached
        isWebWorker(false);
    });

    it("getWindow and getDocument", () => {
        [getWindow, getDocument].forEach((getValue: () => any) => {
            let fakes = _createObjs();

            // A browser doesn't allow its window or document to be replaced, so the global which has them is
            _checkValue("globalThis", fakes.map((fake) => {
                return { window: fake, document: fake };
            }), () => {
                getGlobal();
                return getValue();
            }, fakes);

            // The last fake global was read while the bypass was off, so it was cached
            assert.ok(getGlobal(false) === theGlobal, "The runtime's own global is used again");
        });
    });

    it("isWebWorker", () => {
        // Cache the runtime's own value, as the checks read it with a fake self
        let isWorker = isWebWorker();

        // The fake self is only an instance of Object, both orders are used as the runtime's own value is one of them
        [[Object, Array, Object], [Array, Object, Array]].forEach((fakes) => {
            _checkValue("WorkerGlobalScope", fakes, () => {
                return _withGlobal("self", {}, isWebWorker);
            }, fakes.map((fake) => fake === Object));
        });

        assert.equal(isWebWorker(), isWorker, "The runtime's own value is used again");
    });

    it("getNavigator", () => {
        _checkValue("navigator", _createObjs(), getNavigator);
    });

    it("getHistory", () => {
        _checkValue("history", _createObjs(), getHistory);
    });

    it("getPerformance", () => {
        _checkValue("performance", _createObjs(), getPerformance);
    });

    it("getQueueMicrotask", () => {
        _checkValue("queueMicrotask", _createFns(), getQueueMicrotask);
    });

    it("getIdleCallback and getCancelIdleCallback", () => {
        _checkValue("requestIdleCallback", _createFns(), getIdleCallback);
        _checkValue("cancelIdleCallback", _createFns(), getCancelIdleCallback);
    });

    it("getSymbol", () => {
        _checkValue("Symbol", _createFns(), getSymbol);
    });

    it("symbolFor and symbolKeyFor", () => {
        let aSymbol = symbolFor("key");
        let ids = ["a", "b", "c"];
        let fakes = ids.map((id) => {
            return {
                "for": () => id,
                keyFor: () => id
            };
        });

        _checkValue("Symbol", fakes, () => symbolFor("key"), ids);
        _checkValue("Symbol", fakes, () => symbolKeyFor(aSymbol), ids);
    });

    it("the global process", () => {
        _checkValue("process", _createObjs(), getProcess);
    });

    it("isNode and getProcessNextTick", () => {
        let nextTicks = _createFns();
        let fakes = nextTicks.map((nextTick, idx) => {
            // Every other process isn't a Node one
            return { versions: { node: idx % 2 ? "" : "22.0.0" }, nextTick: nextTick };
        });

        _checkValue("process", fakes, isNode, [true, false, true]);
        _checkValue("process", fakes.slice(1).concat(fakes[1]), isNode, [false, true, false]);

        fakes.forEach((fake) => {
            fake.versions.node = "22.0.0";
        });

        _checkValue("process", fakes, getProcessNextTick, nextTicks);

        assert.equal(!!getProcessNextTick(), isNode(), "Only Node has a process.nextTick once the fakes are removed");
    });

    it("a cached value is only replaced when useCached is false", () => {
        function _checkRefresh(name: string, fakeGlobal: any, fake: any, getValue: (useCached?: boolean) => any) {
            let ownValue = getValue(false);
            let refreshed: any;
            let results: any[];

            try {
                results = _withGlobal(name, fakeGlobal, () => {
                    getGlobal(false);
                    return [getValue(), getValue(true), getValue(false), getValue()];
                });
            } finally {
                // Always refresh them, so the fake one isn't still cached when this fails
                getGlobal(false);
                refreshed = getValue(false);
            }

            assert.ok(results[0] === ownValue && results[1] === ownValue, "The cached value is used " + name);
            assert.ok(results[2] === fake, "The replaced " + name + " is returned");
            assert.ok(results[3] === fake, "The replaced " + name + " is cached");
            assert.ok(refreshed === ownValue && getValue() === ownValue, "The runtime's own value is used again " + name);
        }

        let getters: { [name: string]: (useCached?: boolean) => any } = {
            navigator: getNavigator,
            history: getHistory,
            performance: getPerformance,
            process: getProcess,
            queueMicrotask: getQueueMicrotask,
            requestIdleCallback: getIdleCallback,
            cancelIdleCallback: getCancelIdleCallback,
            Symbol: getSymbol
        };

        Object.keys(getters).forEach((name) => {
            let fake = _createFns()[0];

            _checkRefresh(name, fake, fake, getters[name]);
        });

        // A browser doesn't allow its window or document to be replaced, so the global which has them is
        [getWindow, getDocument].forEach((getValue) => {
            let fake = {};

            _checkRefresh("globalThis", { window: fake, document: fake }, fake, getValue);
        });

        // The fake self is only an instance of Object, the runtime's own value is the same as one of them
        [Object, Array].forEach((fakeScope) => {
            _checkRefresh("WorkerGlobalScope", fakeScope, fakeScope === Object, (useCached) => {
                return _withGlobal("self", {}, () => isWebWorker(useCached));
            });
        });
    });

    it("the function is called once for a value which is cached, and once for each read while the bypass is on", () => {
        [{}, "", 0, false, null, undefined].forEach((value) => {
            let calls: any[][] = [];
            let _read = _getGlobalInstFn<any>((...args: any[]) => {
                calls.push(args);
                return value;
            }, ["a", 1]);

            assert.ok(_read() === value && _read() === value, "The value is returned " + value);
            assert.deepEqual(calls, [["a", 1]], "It was only called once, with the arguments " + value);

            setBypassLazyCache(true);
            assert.ok(_read() === value && _read() === value, "The value is returned while the bypass is on " + value);
            assert.equal(calls.length, 3, "It was called for each read " + value);

            setBypassLazyCache(false);
            assert.ok(_read() === value && _read() === value, "The value is returned once the bypass is off " + value);
            assert.equal(calls.length, 3, "It wasn't called again, as the value was cached before the bypass " + value);
        });
    });

    it("a value which is first read while the bypass is on is read again once it is off, and then cached", () => {
        let calls = 0;
        let _read = _getGlobalInstFn(() => ++calls);

        setBypassLazyCache(true);
        assert.deepEqual([_read(), _read()], [1, 2], "It is read each time while the bypass is on");

        setBypassLazyCache(false);
        assert.deepEqual([_read(), _read()], [3, 3], "It is read once more, and then cached");
    });

    it("a function which throws gives undefined, and isn't called again until the bypass is on", () => {
        let calls = 0;
        let _read = _getGlobalInstFn<any>(() => {
            calls++;
            throw new Error("Failed");
        });

        assert.ok(_read() === undefined && _read() === undefined, "The error isn't thrown");
        assert.equal(calls, 1, "It was only called once");

        setBypassLazyCache(true);
        assert.ok(_read() === undefined && _read() === undefined, "The error isn't thrown while the bypass is on");
        assert.equal(calls, 3, "It was called for each read");
    });

    it("a cached value is only created for a value which is kept, not for each read while the bypass is on", () => {
        let theCache: any = cacheHelpers;
        let orgCreateCachedValue = theCache.createCachedValue;
        let created = 0;

        theCache.createCachedValue = (value: any) => {
            created++;
            return orgCreateCachedValue(value);
        };

        try {
            [
                getGlobal, getNavigator, getPerformance, getSymbol,
                () => symbolFor("key"),
                () => _resolveScheduleFn(undefined, undefined, _eTaskQueueType.microtask),
                _getGlobalInstFn(() => "not read before")
            ].forEach((readValue: () => any, idx) => {
                setBypassLazyCache(true);
                created = 0;
                readValue();
                readValue();
                assert.equal(created, 0, "Nothing is created while the bypass is on " + idx);

                setBypassLazyCache(false);
                readValue();

                created = 0;
                readValue();
                assert.equal(created, 0, "The cached value is used once the bypass is off " + idx);
            });
        } finally {
            theCache.createCachedValue = orgCreateCachedValue;
        }
    });

    it("the WeakMap of the built-in iterators is only looked up once, not for each kind", () => {
        let orgWeakMap = theGlobal.WeakMap;
        let created = 0;

        function _isDone(tag: string) {
            return _createBuiltinIter(tag, { n: () => true }).next().done;
        }

        // Cache the runtime's own WeakMap
        assert.equal(_isDone("Test 1 Iterator"), true, "The first kind");

        _withGlobal("WeakMap", function () {
            created++;
            return new orgWeakMap();
        }, () => {
            assert.equal(_isDone("Test 2 Iterator"), true, "The second kind");
            assert.equal(created, 0, "The cached WeakMap is used for the second kind");

            setBypassLazyCache(true);
            assert.equal(_isDone("Test 2 Iterator"), true, "The second kind while the bypass is on");
            assert.equal(created, 1, "The current WeakMap is used while the bypass is on");
        });
    });

    it("getGlobal and getInst", () => {
        let fakes = [{ aValue: "a" }, { aValue: "b" }];

        // getInst() uses the global which getGlobal() has cached, but not one which was read during the bypass
        setBypassLazyCache(true);
        fakes.forEach((fake) => {
            _withGlobal("globalThis", fake, () => {
                assert.ok(getGlobal() === fake as any, "The current global is used while the bypass is on");
                assert.equal(getInst("aValue"), fake.aValue, "getInst() also uses the current global");
            });
        });

        setBypassLazyCache(false);
        assert.equal(getInst("aValue"), null, "The global which was read while the bypass was on isn't kept");
        assert.ok(getGlobal() === theGlobal, "The runtime's own global is used again");
    });
});
