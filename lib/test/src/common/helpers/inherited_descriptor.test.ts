/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { polyArrKeys } from "../../../../src/array/arrKeys";
import { createCachedValue, getDeferred, getWritableDeferred } from "../../../../src/helpers/cache";
import { createEnum, createEnumKeyMap, createEnumValueMap, createSimpleMap, createTypeMap } from "../../../../src/helpers/enum";
import { getGlobal } from "../../../../src/helpers/environment";
import { getLazy, getWritableLazy, setBypassLazyCache } from "../../../../src/helpers/lazy";
import { safeGetLazy } from "../../../../src/helpers/safe_lazy";
import { polyNewSymbol, polySymbolFor, polySymbolKeyFor } from "../../../../src/polyfills/symbol";
import { scheduleInterval } from "../../../../src/timer/interval";
import { createTimeout, scheduleTimeout } from "../../../../src/timer/timeout";

// Object.defineProperty() also reads the inherited properties of a descriptor, so a property which a page or another
// library adds to Object.prototype made it throw (get, set, value and writable) or changed the property (writable,
// enumerable and configurable)
describe("helpers which define a property with an inherited descriptor property", () => {
    const inherited: { [name: string]: any } = {
        get: () => "polluted",
        set: () => {
            // Ignored
        },
        value: "polluted",
        writable: true,
        enumerable: true,
        configurable: true
    };

    beforeEach(() => {
        // Another test may have left it set, when a lazy value isn't replaced with its result
        setBypassLazyCache(false);
    });

    /**
     * Calls the callback without and then with each of the properties added to Object.prototype and checks that it returns
     * the expected value. The values are compared after the property is removed (the assertions use Object.prototype)
     */
    function _checkEach(cb: () => any, expected: any) {
        const objProto: any = Object.prototype;

        assert.deepEqual(cb(), expected, "Without an inherited property");

        Object.keys(inherited).forEach((name) => {
            let result: any;
            objProto[name] = inherited[name];
            try {
                result = cb();
            } catch (e) {
                result = e;
            } finally {
                delete objProto[name];
            }

            assert.deepEqual(result, expected, "With Object.prototype." + name);
        });
    }

    /**
     * Returns the attributes of the property (not its getter or setter, only whether it has them)
     */
    function _getAttribs(target: any, key: string) {
        const desc = Object.getOwnPropertyDescriptor(target, key);
        const hasOwn = Object.prototype.hasOwnProperty;

        return [
            hasOwn.call(desc, "value") ? "value" : (desc.get ? "get" : "") + (desc.set ? "set" : ""),
            !!(hasOwn.call(desc, "writable") && desc.writable),
            desc.enumerable,
            desc.configurable
        ];
    }

    it("createCachedValue", () => {
        _checkEach(() => {
            const cached = createCachedValue(42);
            return [cached.v, _getAttribs(cached, "v")];
        }, [42, ["value", false, false, false]]);
    });

    it("getDeferred", () => {
        _checkEach(() => {
            const deferred = getDeferred((value: number) => value + 1, [41]);
            return [_getAttribs(deferred, "v"), deferred.v, deferred.v, _getAttribs(deferred, "v")];
        }, [["get", false, false, true], 42, 42, ["value", false, false, true]]);
    });

    it("getWritableDeferred", () => {
        _checkEach(() => {
            const deferred = getWritableDeferred(() => 42);
            const before = _getAttribs(deferred, "v");
            const value = deferred.v;
            deferred.v = 53;
            return [before, value, deferred.v, _getAttribs(deferred, "v")];
        }, [["getset", false, false, true], 42, 53, ["value", true, false, true]]);
    });

    it("getLazy and safeGetLazy", () => {
        _checkEach(() => {
            const lazy = getLazy((value: number) => value + 1, [41]);
            return [_getAttribs(lazy, "v"), lazy.v, lazy.v, _getAttribs(lazy, "v")];
        }, [["get", false, false, true], 42, 42, ["value", false, false, true]]);

        _checkEach(() => safeGetLazy(() => {
            throw new Error("Failed");
        }, 42).v, 42);
    });

    it("getWritableLazy", () => {
        _checkEach(() => {
            const lazy = getWritableLazy(() => 42);
            const before = _getAttribs(lazy, "v");
            const value = lazy.v;
            lazy.v = 53;
            return [before, value, lazy.v, _getAttribs(lazy, "v")];
        }, [["getset", false, false, true], 42, 53, ["value", true, false, true]]);
    });

    it("createEnum and the other maps", () => {
        const attribs = ["value", false, true, false];

        _checkEach(() => {
            const theEnum: any = createEnum({ A: 0, B: 1 });
            return [theEnum.A, theEnum[1], Object.keys(theEnum), _getAttribs(theEnum, "A")];
        }, [0, "B", ["0", "1", "A", "B"], attribs]);

        _checkEach(() => {
            const keyMap: any = createEnumKeyMap({ A: 0 });
            const valueMap: any = createEnumValueMap({ A: 0 });
            const simpleMap: any = createSimpleMap({ A: [0, "a"] } as any);
            const typeMap: any = createTypeMap({ A: [0, "a"] } as any);
            return [keyMap[0], valueMap.A, simpleMap.A, typeMap[0], _getAttribs(simpleMap, "A")];
        }, ["A", 0, "a", "a", attribs]);

        // The simple and type maps also have a property for each value
        [createSimpleMap, createTypeMap].forEach((createMap: any) => {
            _checkEach(() => {
                const theMap = createMap({ A: [0, "a"], B: ["b", "c"] });
                return [Object.keys(theMap), theMap[0], theMap.b, theMap.B, _getAttribs(theMap, "0"), _getAttribs(theMap, "b")];
            }, [["0", "A", "B", "b"], "a", "c", "c", attribs, attribs]);
        });
    });

    it("polyNewSymbol and polySymbolFor", () => {
        const attribs = ["value", false, false, true];

        _checkEach(() => {
            const sym: any = polyNewSymbol("a");
            return [sym.description, sym.v, sym.valueOf() === sym, Object.keys(sym)].concat(
                ["description", "toString", "valueOf", "v", "_uid"].map((name) => _getAttribs(sym, name)) as any);
        }, ["a", "Symbol(a)", true, [], attribs, attribs, attribs, attribs, attribs]);

        // A new key each time, as a symbol is only added to the registry for the first call
        let count = 0;
        _checkEach(() => {
            const key = "inherited descriptor " + count++;
            const sym = polySymbolFor(key);
            return [polySymbolFor(key) === sym, polySymbolKeyFor(sym) === key];
        }, [true, true]);
    });

    it("the built-in iterators", () => {
        const theGlobal: any = getGlobal();
        const weakMap = Object.getOwnPropertyDescriptor(theGlobal, "WeakMap");

        function _check() {
            _checkEach(() => {
                const iter = polyArrKeys(["a"]);
                const proto = Object.getPrototypeOf(iter);
                return [iter.next(), iter.next(), Object.keys(iter), Object.keys(proto), _getAttribs(proto, "next")];
            }, [{ value: 0, done: false }, { value: undefined, done: true }, [], [], ["value", true, false, true]]);
        }

        // The prototype of the iterators is only created once, unless the lazy caches are bypassed
        setBypassLazyCache(true);
        try {
            _check();

            if (weakMap) {
                // Like IE 9 and 10, where the iterator has a property for its next()
                delete theGlobal.WeakMap;
                try {
                    _check();
                } finally {
                    Object.defineProperty(theGlobal, "WeakMap", weakMap);
                }
            }
        } finally {
            setBypassLazyCache(false);
        }
    });

    it("the enabled property of a timer", () => {
        [createTimeout, scheduleTimeout, scheduleInterval].forEach((createTimer: any) => {
            _checkEach(() => {
                const timer = createTimer(() => {
                    // Never called, the timer is cancelled
                }, 100000);

                try {
                    timer.enabled = true;
                    const enabled = timer.enabled;
                    timer.enabled = false;

                    return [enabled, timer.enabled, _getAttribs(timer, "enabled")];
                } finally {
                    timer.cancel();
                }
            }, [true, false, ["getset", false, false, false]]);
        });
    });
});
