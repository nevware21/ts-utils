/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { _eTaskQueueType } from "../../../src/timer/microtasks/taskQueue";

// Only run with Node, where the module can be loaded again (using require), as the Promise which it uses is cached
describe("the global Promise which the schedule functions use", () => {
    const orgPromise = Promise;
    const modulePath = require.resolve("../../../src/timer/microtasks/resolveScheduleFn");
    const cachedModule = require.cache[modulePath];
    let theModule: any;

    beforeEach(() => {
        delete require.cache[modulePath];
        theModule = { m: require("../../../src/timer/microtasks/resolveScheduleFn") }.m;
    });

    afterEach(() => {
        (globalThis as any).Promise = orgPromise;
        require.cache[modulePath] = cachedModule;
    });

    function _usesPromise(promiseCls: any) {
        (globalThis as any).Promise = promiseCls;
        try {
            return !!theModule._resolveScheduleFn(undefined, undefined, _eTaskQueueType.microtask);
        } finally {
            (globalThis as any).Promise = orgPromise;
        }
    }

    it("is cached", () => {
        assert.equal(_usesPromise(orgPromise), true, "The Promise is used");
        assert.equal(_usesPromise(null), true, "The Promise is cached");
    });

    it("is cached when it is missing", () => {
        assert.equal(_usesPromise(null), false, "There is no Promise");
        assert.equal(_usesPromise(orgPromise), false, "A Promise which is added later isn't used");
    });

    it("isn't used when it has no resolve()", () => {
        assert.equal(_usesPromise({}), false, "The Promise can't be used");
        assert.equal(_usesPromise(orgPromise), false, "A Promise which is added later isn't used");
    });

    it("isn't used when its resolve() can't be read", () => {
        assert.equal(_usesPromise(Object.defineProperty({}, "resolve", {
            get: () => {
                throw new Error("Not readable");
            }
        })), false, "The Promise can't be used");
        assert.equal(_usesPromise(orgPromise), false, "A Promise which is added later isn't used");
    });
});
