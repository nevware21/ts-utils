/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { getGlobal } from "../../../src/helpers/environment";

// Only run with Node, where globalThis can be removed (and restored) safely, as for IE 9 to 11 which have no globalThis
describe("getGlobal for a runtime without globalThis", () => {
    it("returns self, then window, then the Node global", () => {
        const theGlobal: any = global;
        const globalThisDescriptor = Object.getOwnPropertyDescriptor(theGlobal, "globalThis");
        const theSelf = { name: "self" };
        const theWindow = { name: "window" };
        const results: any[] = [];
        try {
            delete theGlobal.globalThis;
            theGlobal.self = theSelf;
            theGlobal.window = theWindow;
            results.push(getGlobal(false));
            delete theGlobal.self;
            results.push(getGlobal(false));
            delete theGlobal.window;
            results.push(getGlobal(false));
        } finally {
            Object.defineProperty(theGlobal, "globalThis", globalThisDescriptor);
            delete theGlobal.self;
            delete theGlobal.window;
            getGlobal(false);
        }

        assert.equal(results[0], theSelf, "self");
        assert.equal(results[1], theWindow, "window");
        assert.equal(results[2], theGlobal, "the Node global");
        assert.equal(getGlobal(), theGlobal, "globalThis is used again");
    });
});
