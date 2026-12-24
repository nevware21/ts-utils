/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";

// Only run with Node, where the module can be loaded again (using require), as the RegExp.prototype "source" getter is only
// read when it is first used
describe("_isRegExpObj on an ES5 runtime, where the source of a RegExp isn't a getter", () => {
    const modulePath = require.resolve("../../../src/internal/is_regexp");

    /**
     * Returns the results of a new instance of the module, while RegExp.prototype.source is a value (like ES5) and
     * Object.prototype has the get. The module is loaded first, as compiling it also defines properties
     */
    function _getResults(inheritedGet?: () => any) {
        const objProto: any = Object.prototype;
        const sourceDesc = Object.getOwnPropertyDescriptor(RegExp.prototype, "source");
        const cachedModule = require.cache[modulePath];
        const theRegEx = /a/;
        let results: any;

        delete require.cache[modulePath];
        try {
            const modules = { isRegExp: require("../../../src/internal/is_regexp") };
            const isRegExpObj = modules.isRegExp._isRegExpObj;

            Object.defineProperty(RegExp.prototype, "source", { value: "(?:)", configurable: true });
            inheritedGet && (objProto.get = inheritedGet);

            results = [isRegExpObj(theRegEx), isRegExpObj(["a"]), isRegExpObj({}), isRegExpObj(new String("a"))];
        } catch (e) {
            results = e;
        } finally {
            delete objProto.get;
            Object.defineProperty(RegExp.prototype, "source", sourceDesc);
            require.cache[modulePath] = cachedModule;
        }

        return results;
    }

    it("only identifies a RegExp", () => {
        assert.deepEqual(_getResults(), [true, false, false, false]);
    });

    it("only identifies a RegExp when a get was added to Object.prototype", () => {
        assert.deepEqual(_getResults(() => "polluted"), [true, false, false, false], "A get which returns a value");
        assert.deepEqual(_getResults(() => {
            throw new Error("Not a RegExp");
        }), [true, false, false, false], "A get which throws");
    });
});
