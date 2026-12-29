/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { setBypassLazyCache } from "../../../src/helpers/lazy";
import { _addToQueue, _clearTaskQueues, _ensureSharedTimer, _eTaskQueueType, _resetSharedTimer } from "../../../src/timer/microtasks/taskQueue";
import { setTimeoutOverrides } from "../../../src/timer/timeout";

// Only run with Node, where the modules can be loaded again (using require), as the state of the schedule functions is only
// created when they are first used
describe("the schedule functions when a property was added to Object.prototype", () => {
    const theGlobal: any = globalThis;
    const orgQueueMicrotask = theGlobal.queueMicrotask;
    const orgPromise = theGlobal.Promise;
    let requests: (() => void)[];

    beforeEach(() => {
        requests = [];
        setBypassLazyCache(true);
        theGlobal.queueMicrotask = _request;
        theGlobal.Promise = {
            resolve: () => {
                return { then: _request };
            }
        };
    });

    afterEach(() => {
        theGlobal.queueMicrotask = orgQueueMicrotask;
        theGlobal.Promise = orgPromise;
        setBypassLazyCache(false);
        _clearTaskQueues();
    });

    function _request(flushFn: () => void) {
        requests.push(flushFn);
    }

    /**
     * Checks that a new instance of the module returns a schedule function which requests a flush that runs the callback,
     * while Object.prototype has a read only property with the name of each property of its state (see _IQueueRunner). The
     * module is loaded first, as compiling it also uses objects
     */
    function _checkModule(modulePath: string, loadFn: () => any, getFn: (theModule: any) => any) {
        const objProto: any = Object.prototype;
        const cachedModule = require.cache[modulePath];

        ["r", "k", "i", "f"].forEach((name) => {
            [1, {}, undefined].forEach((value) => {
                let message = "with a read only Object.prototype." + name + " which is a " + typeof value;
                let called = 0;
                let error: any;

                requests = [];
                delete require.cache[modulePath];
                try {
                    const theModule = loadFn().m;

                    Object.defineProperty(objProto, name, { value: value, configurable: true });
                    getFn(theModule)(() => {
                        called++;
                    });
                } catch (e) {
                    error = e;
                } finally {
                    delete objProto[name];
                    require.cache[modulePath] = cachedModule;
                }

                assert.equal(error, undefined, "Nothing is thrown " + message);
                assert.equal(requests.length, 1, "The flush is requested " + message);
                requests[0]();
                assert.equal(called, 1, "The callback is called " + message);
            });
        });
    }

    it("queueMicrotask", () => {
        _checkModule(require.resolve("../../../src/timer/microtasks/microtaskQueue"), () => {
            return { m: require("../../../src/timer/microtasks/microtaskQueue") };
        }, (theModule) => theModule._getMicrotaskQueueFn(_eTaskQueueType.microtask));
    });

    it("Promise", () => {
        _checkModule(require.resolve("../../../src/timer/microtasks/resolveScheduleFn"), () => {
            return { m: require("../../../src/timer/microtasks/resolveScheduleFn") };
        }, (theModule) => theModule._resolveScheduleFn(undefined, undefined, _eTaskQueueType.microtask));
    });

    /**
     * Checks that the timer-backed queue runs its callbacks, while Object.prototype has a property with the name
     */
    function _checkTimerQueue(name: string, writable: boolean) {
        const objProto: any = Object.prototype;

        [_eTaskQueueType.microtask, _eTaskQueueType.nextTick].forEach((queueType) => {
            let message = "of queue " + queueType + " with a " + (writable ? "" : "read only ") + "Object.prototype." + name;
            let called: number[] = [];
            let error: any;

            // The state is created again when it is next used
            requests = [];
            _clearTaskQueues();
            _resetSharedTimer();
            setTimeoutOverrides([
                ((callback: () => void) => {
                    requests.push(callback);
                    return requests.length;
                }) as any,
                () => {
                    // Nothing to cancel
                }
            ]);

            try {
                Object.defineProperty(objProto, name, { value: 5, writable: writable, configurable: true });
                _addToQueue(queueType, () => {
                    called.push(1);
                }, undefined, _ensureSharedTimer);
                _addToQueue(queueType, () => {
                    called.push(2);
                }, undefined, _ensureSharedTimer);
                requests.length && requests[0]();
            } catch (e) {
                error = e;
            } finally {
                delete objProto[name];
                setTimeoutOverrides();
                _clearTaskQueues();
                _resetSharedTimer();
            }

            assert.equal(error, undefined, "Nothing is thrown " + message);
            assert.equal(requests.length, 1, "One timer is started " + message);
            assert.deepEqual(called, [1, 2], "The callbacks are called " + message);
        });
    }

    it("the shared timer", () => {
        ["s", "h", "r"].forEach((name) => {
            _checkTimerQueue(name, true);
            _checkTimerQueue(name, false);
        });
    });

    it("the queues", () => {
        // Not read only, as adding to any array then throws
        ["0", "1"].forEach((name) => {
            _checkTimerQueue(name, true);
        });
    });
});
