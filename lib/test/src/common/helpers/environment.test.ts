/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { getGlobal, getInst, getProcess, hasDocument, hasHistory, hasNavigator, hasWindow, isNode, isWebWorker } from "../../../../src/helpers/environment";
import { setBypassLazyCache } from "../../../../src/helpers/lazy";
import * as indexExports from "../../../../src/index";
import { getProcessNextTick, hasProcessNextTick } from "../../../../src/timer/nextTick";

declare let global: Window;
declare let self: any;
declare let window: any;
declare let document: any;
declare let navigator: any;

function tryCatch(cb: () => void) {
    try {
        cb();
    } catch(e) {
        // Node Environment
    }
}

describe("environment helpers", () => {

    let theWindow: any = null;
    let theDocument: any = null;
    let theNavigator: any = null;
    let theHistory: any = null;

    tryCatch(() => theWindow = window);
    tryCatch(() => theDocument = document);
    tryCatch(() => theNavigator = navigator);
    tryCatch(() => theHistory = history);

    afterEach(() => {
        setBypassLazyCache(false);
    });

    it("getGlobal", () => {
        setBypassLazyCache(true);
        let gbl = getGlobal();
        if (hasWindow()) {
            assert.ok(gbl === window, "Global object should be window");
        } else if (isWebWorker()) {
            assert.ok(gbl === self, "Global object should be self");
        } else {
            assert.ok(gbl === global, "Global object should be window");
        }
    });

    it("hasWindow", () => {
        assert.equal(hasWindow(), !!theWindow, "Check if we have a window instance");
    });

    it("hasDocument", () => {
        assert.equal(hasDocument(), !!theDocument, "Check if we have a document instance");
    });

    it("hasNavigator", () => {
        assert.equal(hasNavigator(), !!theNavigator, "Check if we have a navigator instance");
    });

    it("hasHistory", () => {
        assert.equal(hasHistory(), !!theHistory, "Check if we have a history instance");
    });

    it("getInst", () => {
        assert.equal(getInst("window"), theWindow, "Check that the window is returned");
        assert.equal(getInst("document"), theDocument, "Check that the document is returned");
        assert.equal(getInst("navigator"), theNavigator, "Check that the navigator is returned");
        assert.equal(getInst("history"), theHistory, "Check that the history is returned");
    });
});

describe("getProcess", () => {
    let theGlobal: any = getGlobal();

    function _refresh() {
        getProcess(false);
        isNode(false);
        getProcessNextTick(false);
    }

    beforeEach(() => {
        setBypassLazyCache(false);
        _refresh();
    });

    afterEach(() => {
        setBypassLazyCache(false);
        _refresh();
    });

    /**
     * Returns the results of the function, which is called while the global process has the value
     */
    function _withProcess(value: any, theFn: () => any[]): any[] {
        let orgDescriptor = Object.getOwnPropertyDescriptor(theGlobal, "process");
        Object.defineProperty(theGlobal, "process", { value: value, configurable: true, enumerable: true, writable: true });
        try {
            return theFn();
        } finally {
            if (orgDescriptor) {
                Object.defineProperty(theGlobal, "process", orgDescriptor);
            } else {
                delete theGlobal.process;
            }
        }
    }

    it("is exported and returns the global process", () => {
        assert.ok(indexExports.getProcess === getProcess, "It is exported from the main index");
        assert.ok(getProcess() === (theGlobal.process || null), "The global process is returned, or null without one");
    });

    it("only uses a replaced process once the cached values are refreshed", () => {
        let ownProcess = getProcess();
        let ownIsNode = isNode();
        let ownNextTick = getProcessNextTick();
        let fakeNextTick = () => {
            // Not called
        };

        // The result of isNode changes for the first process and stays the same for the second one
        [!ownIsNode, ownIsNode].forEach((fakeIsNode) => {
            let fakeProcess = { versions: fakeIsNode ? { node: "22.0.0" } : {}, nextTick: fakeNextTick };
            let results = _withProcess(fakeProcess, () => {
                return [
                    [getProcess(), isNode(), getProcessNextTick()],
                    [getProcess(false), isNode(), getProcessNextTick()],
                    [getProcess(), isNode(false), getProcessNextTick()],
                    [getProcess(), isNode(), getProcessNextTick(false)],
                    [getProcess(), isNode(), getProcessNextTick(), hasProcessNextTick()]
                ];
            });
            let expectedNextTick = fakeIsNode ? fakeNextTick : null;

            assert.ok(results[0][0] === ownProcess && results[0][1] === ownIsNode && results[0][2] === ownNextTick, "The cached values are used");
            assert.ok(results[1][0] === fakeProcess, "getProcess(false) returns the new process");
            assert.ok(results[1][1] === ownIsNode && results[1][2] === ownNextTick, "The other results are still cached");
            assert.ok(results[2][0] === fakeProcess, "The new process is cached");
            assert.equal(results[2][1], fakeIsNode, "isNode(false) checks the new process");
            assert.ok(results[3][2] === expectedNextTick, "getProcessNextTick(false) uses the new process");
            assert.ok(results[4][0] === fakeProcess && results[4][1] === fakeIsNode && results[4][2] === expectedNextTick, "The new values are cached");
            assert.equal(results[4][3], fakeIsNode, "hasProcessNextTick uses the new value");

            _refresh();
            assert.ok(getProcess() === ownProcess && isNode() === ownIsNode && getProcessNextTick() === ownNextTick, "The runtime's own values are used again");
        });
    });

    it("returns null when there is no process", () => {
        let results = _withProcess(undefined, () => [getProcess(false), isNode(false), getProcessNextTick(false)]);

        assert.deepEqual(results, [null, false, null], "There is no process");
    });
});