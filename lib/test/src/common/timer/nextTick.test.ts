/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { getGlobal, isNode } from "../../../../src/helpers/environment";
import { setBypassLazyCache } from "../../../../src/helpers/lazy";
import { scheduleMicrotask, setMicroTaskFallbackOptions } from "../../../../src/timer/microtask";
import { getProcessNextTick, hasProcessNextTick, scheduleNextTick, setNextTickFallbackOptions } from "../../../../src/timer/nextTick";
import { _getMicrotaskQueueFn, _resetMicrotaskQueueFns } from "../../../../src/timer/microtasks/microtaskQueue";
import { scheduleTimeout, setTimeoutOverrides } from "../../../../src/timer/timeout";
import { _clearTaskQueues, _eTaskQueueType, _resetSharedTimer } from "../../../../src/timer/microtasks/taskQueue";
import { ITimerHandler } from "../../../../src/timer/handler";

describe("nextTick tests", () => {
    let orgProcess: any;
    let orgPromise: any;
    let orgQueueMicrotask: any;
    let orgSetTimeout: any;

    before(() => {
        let theGlobal: any = getGlobal();
        orgProcess = theGlobal.process;
        orgPromise = theGlobal.Promise;
        orgQueueMicrotask = theGlobal.queueMicrotask;
        orgSetTimeout = setTimeout;
    });

    beforeEach(() => {
        let theGlobal: any = getGlobal();
        setBypassLazyCache(true);
        setMicroTaskFallbackOptions();
        setNextTickFallbackOptions();
        _resetMicrotaskQueueFns();
        theGlobal.process = orgProcess;
        theGlobal.Promise = orgPromise;
        theGlobal.queueMicrotask = orgQueueMicrotask;
    });

    afterEach(() => {
        let theGlobal: any = getGlobal();
        theGlobal.process = orgProcess;
        theGlobal.Promise = orgPromise;
        theGlobal.queueMicrotask = orgQueueMicrotask;
        _clearTaskQueues();
        _resetSharedTimer();
        _resetMicrotaskQueueFns();
        setTimeoutOverrides();
        setMicroTaskFallbackOptions();
        setNextTickFallbackOptions();
        setBypassLazyCache(false);
    });

    it("hasProcessNextTick", () => {
        let hasNativeNextTick = !!(isNode() && orgProcess && orgProcess.nextTick);
        assert.equal(hasProcessNextTick(), hasNativeNextTick, "Check if we have process.nextTick support");
        assert.equal(!!getProcessNextTick(), hasNativeNextTick, "Check direct process.nextTick getter");
    });

    it("uses process.nextTick when available in Node runtimes", (done) => {
        let calls = 0;
        let theGlobal: any = getGlobal();
        let processInst: any = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions
        };
        theGlobal.process = processInst;

        processInst.nextTick = (callback: () => void) => {
            calls++;
            orgSetTimeout(callback, 0);
        };

        let handler = scheduleNextTick(() => {
            // no-op
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        orgSetTimeout(() => {
            assert.equal(calls, isNode() ? 1 : 0, "Expected process.nextTick usage only in Node runtimes");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("cancel prevents callback with native process.nextTick", (done) => {
        if (!isNode()) {
            done();
            return;
        }

        let theGlobal: any = getGlobal();
        let called = 0;
        let processCalls = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: (callback: () => void) => {
                processCalls++;
                orgSetTimeout(callback, 0);
            }
        };

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.cancel();
        assert.equal(handler.enabled, false, "Check that the handler is stopped");

        orgSetTimeout(() => {
            assert.equal(processCalls, 1, "Expected process.nextTick to be called once");
            assert.equal(called, 0, "Expected callback to not run after cancel");
            done();
        }, 10);
    });

    it("refresh reschedules callback with native process.nextTick", (done) => {
        if (!isNode()) {
            done();
            return;
        }

        let theGlobal: any = getGlobal();
        let called = 0;
        let processCalls = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: (callback: () => void) => {
                processCalls++;
                orgSetTimeout(callback, 0);
            }
        };

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.refresh();
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(processCalls, 2, "Expected refresh to enqueue a replacement process.nextTick callback");
            assert.equal(called, 1, "Expected callback to run once after refresh");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("supports callback arguments with native/fallback nextTick", (done) => {
        let calledName: string;
        let calledCount: number;

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["nextTick", 21]);

        assert.equal(handler.enabled, true, "Check that the handler is running");
        orgSetTimeout(() => {
            assert.equal(calledName, "nextTick", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 21, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("forwards callback arguments via native process.nextTick implementation", (done) => {
        let theGlobal: any = getGlobal();
        let processCalls = 0;
        let calledName: string;
        let calledCount: number;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: (callback: () => void) => {
                processCalls++;
                orgSetTimeout(callback, 0);
            }
        };

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["native", 33]);

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(processCalls, isNode() ? 1 : 0, "Expected process.nextTick usage only in Node runtimes");
            assert.equal(calledName, "native", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 33, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("executes nextTick before a previously scheduled native setTimeout", (done) => {
        let events: string[] = [];

        orgSetTimeout(() => {
            events.push("timer");
        }, 0);

        scheduleNextTick(() => {
            events.push("nextTick");
        });

        orgSetTimeout(() => {
            assert.deepEqual(events, ["nextTick", "timer"], "Expected nextTick before a previously scheduled native setTimeout");
            done();
        }, 10);
    });

    it("supports custom fallback scheduling function", (done) => {
        let theGlobal: any = getGlobal();
        let scheduleCalls = 0;
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };

        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                scheduleCalls++;
                orgSetTimeout(cb, 0);
            }
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        assert.equal(scheduleCalls, 1, "Custom fallback scheduler should be used");
        assert.equal(called, 0, "Callback should not be called yet");
        orgSetTimeout(() => {
            assert.equal(called, 1, "Callback should be called once via custom fallback scheduler");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("supports callback arguments via Promise fallback", (done) => {
        let theGlobal: any = getGlobal();
        let calledName: string;
        let calledCount: number;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["promise", 5]);

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(calledName, "promise", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 5, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("supports callback arguments via queueMicrotask fallback", (done) => {
        let theGlobal: any = getGlobal();
        let queueCalls = 0;
        let calledName: string;
        let calledCount: number;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.Promise = null;
        theGlobal.queueMicrotask = (callback: () => void) => {
            queueCalls++;
            orgQueueMicrotask(callback);
        };

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["queueMicrotask", 6]);

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(queueCalls, 1, "Expected native queueMicrotask to be used once");
            assert.equal(calledName, "queueMicrotask", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 6, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("uses the current queueMicrotask while the lazy cache is bypassed, and the runtime's one once it isn't (#738)", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];
        let batches: Array<() => void>[] = [];

        function _useFakeQueue() {
            let batch: Array<() => void> = [];
            batches.push(batch);
            theGlobal.queueMicrotask = (callback: () => void) => {
                batch.push(callback);
            };
        }

        // Like a browser, there is no process.nextTick
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };

        _useFakeQueue();
        scheduleNextTick(() => {
            events.push("first");
        });
        let firstBatches = batches[0].length;
        batches[0][0]();

        _useFakeQueue();
        scheduleNextTick(() => {
            events.push("second");
        });
        let secondBatches = batches[1].length;
        batches[1][0] && batches[1][0]();

        // Uses the queue directly, as a process.nextTick which was cached before the bypass is used again once it is off
        theGlobal.queueMicrotask = orgQueueMicrotask;
        theGlobal.process = orgProcess;
        setBypassLazyCache(false);
        (_getMicrotaskQueueFn(_eTaskQueueType.nextTick) as any)(() => {
            events.push("third");
        });

        orgSetTimeout(() => {
            try {
                assert.equal(firstBatches, 1, "The first queueMicrotask is used");
                assert.equal(secondBatches, 1, "The second queueMicrotask is used");
                assert.equal(batches[0].length, 1, "The first queueMicrotask is only used once");
                assert.equal(batches[1].length, 1, "The second queueMicrotask is only used once");
                assert.deepEqual(events, ["first", "second", "third"], "Each nextTick ran");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    it("uses the runtime's process.nextTick again once the lazy cache is no longer bypassed for a fake process (#738)", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];
        let fakeCalls = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: (callback: () => void) => {
                fakeCalls++;
                callback();
            }
        };

        scheduleNextTick(() => {
            events.push("first");
        });
        let bypassCalls = fakeCalls;

        theGlobal.process = orgProcess;
        setBypassLazyCache(false);
        scheduleNextTick(() => {
            events.push("second");
        });

        orgSetTimeout(() => {
            try {
                assert.equal(bypassCalls, isNode() ? 1 : 0, "The fake process.nextTick is only used in Node runtimes");
                assert.equal(fakeCalls, bypassCalls, "The fake process.nextTick isn't used once the bypass is off");
                assert.deepEqual(events, ["first", "second"], "Each nextTick ran");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    it("cancel prevents callback via Promise fallback", (done) => {
        let theGlobal: any = getGlobal();
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.cancel();
        assert.equal(handler.enabled, false, "Check that the handler is stopped");

        orgSetTimeout(() => {
            assert.equal(called, 0, "Expected callback to not run after cancel");
            done();
        }, 10);
    });

    it("cancel prevents callback via queueMicrotask fallback", (done) => {
        let theGlobal: any = getGlobal();
        let queueCalls = 0;
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.Promise = null;
        theGlobal.queueMicrotask = (callback: () => void) => {
            queueCalls++;
            orgQueueMicrotask(callback);
        };

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.cancel();
        assert.equal(handler.enabled, false, "Check that the handler is stopped");

        orgSetTimeout(() => {
            assert.equal(queueCalls, 1, "Expected native queueMicrotask to be used once");
            assert.equal(called, 0, "Expected callback to not run after cancel");
            done();
        }, 10);
    });

    it("refresh reschedules callback via Promise fallback", (done) => {
        let theGlobal: any = getGlobal();
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.refresh();
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(called, 1, "Expected callback to run once after refresh");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("refresh reschedules callback via queueMicrotask fallback", (done) => {
        let theGlobal: any = getGlobal();
        let queueCalls = 0;
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.Promise = null;
        theGlobal.queueMicrotask = (callback: () => void) => {
            queueCalls++;
            orgQueueMicrotask(callback);
        };

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.refresh();
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.isAtLeast(queueCalls, 1, "Expected native queueMicrotask to be used");
            assert.equal(called, 1, "Expected callback to run once after refresh");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("cancel prevents callback via timer-queue fallback", (done) => {
        let theGlobal: any = getGlobal();
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick(() => {
            called++;
        }, {
            useTimeout: true
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.cancel();
        assert.equal(handler.enabled, false, "Check that the handler is stopped");

        orgSetTimeout(() => {
            assert.equal(called, 0, "Expected callback to not run after cancel");
            done();
        }, 10);
    });

    it("refresh reschedules callback via timer-queue fallback", (done) => {
        let theGlobal: any = getGlobal();
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick(() => {
            called++;
        }, {
            useTimeout: true
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.refresh();
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(called, 1, "Expected callback to run once after refresh");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("runs a callback whose request runs the timer-queue fallback at once, and doesn't throw the error of another nextTick which that run runs before it", () => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        // The override runs the callback at once (eg. a test shim), so the queue is run (and a nextTick's error,
        // which is reported with a timeout, is thrown by the override) while a callback is being queued
        setTimeoutOverrides([
            (function (callback: () => void) {
                callback();
                return 1;
            }) as any,
            function () {
                // Nothing is pending
            }
        ]);

        // A runs inside the call which queued it, so its error (which stops the run) is thrown by that call
        assert.throws(() => scheduleNextTick(() => {
            events.push("A");

            // Queued while the queue is run, so it is left queued when A's error stops the run
            scheduleNextTick(() => {
                events.push("C");
                throw new Error("C failed");
            }, {
                useTimeout: true
            });

            throw new Error("A failed");
        }, {
            useTimeout: true
        }), Error, "A failed");

        // Its request resumes the run, which runs C (whose error is its own, so it doesn't stop the run or make this
        // call throw) and then B
        let handler = scheduleNextTick(() => {
            events.push("B");
        }, {
            useTimeout: true
        });

        assert.deepEqual(events, ["A", "C", "B"], "B ran when the run resumed, after C");
        assert.equal(handler.enabled, false, "B has run");
    });

    it("supports callback arguments via custom fallback scheduling function", (done) => {
        let theGlobal: any = getGlobal();
        let scheduleCalls = 0;
        let calledName: string;
        let calledCount: number;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["custom", 12], {
            scheduleFn: (cb) => {
                scheduleCalls++;
                orgSetTimeout(cb, 0);
            }
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(scheduleCalls, 1, "Custom fallback scheduler should be used");
            assert.equal(calledName, "custom", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 12, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("supports callback arguments with options in fallback mode", (done) => {
        let theGlobal: any = getGlobal();
        let calledName: string;
        let calledCount: number;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        let handler = scheduleNextTick((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["fallback", 8], {
            useTimeout: true
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        orgSetTimeout(() => {
            assert.equal(calledName, "fallback", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 8, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("supports global custom fallback scheduling function", (done) => {
        let theGlobal: any = getGlobal();
        let scheduleCalls = 0;
        let called = 0;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        setNextTickFallbackOptions({
            scheduleFn: (cb) => {
                scheduleCalls++;
                orgSetTimeout(cb, 0);
            }
        });

        let handler = scheduleNextTick(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        assert.equal(scheduleCalls, 1, "Global custom fallback scheduler should be used");
        assert.equal(called, 0, "Callback should not be called yet");
        orgSetTimeout(() => {
            assert.equal(called, 1, "Callback should be called once via global custom fallback scheduler");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("executes nextTick scheduled from first microtask before remaining microtasks and before timer", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Force the timer-backed fallback path for both microtask and nextTick behavior.
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;
        theGlobal.Promise = null;

        scheduleMicrotask(() => {
            events.push("microtask-1");
            scheduleNextTick(() => {
                events.push("nextTick");
            });
        });

        scheduleMicrotask(() => {
            events.push("microtask-2");
        });

        scheduleTimeout(() => {
            events.push("timer");
        }, 0);

        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["microtask-1", "nextTick", "microtask-2", "timer"], "Expected nested fallback order microtask-1 -> nextTick -> microtask-2 -> timer");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 20);
    });

    it("uses a single Promise task for mixed nextTick and microtask fallback queues", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];
        let resolveCalls = 0;
        let orgPromiseResolve = orgPromise && orgPromise.resolve;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        if (orgPromise && orgPromiseResolve) {
            theGlobal.Promise = orgPromise;
            theGlobal.Promise.resolve = function() {
                resolveCalls++;
                return orgPromiseResolve.call(orgPromise);
            };
        }

        scheduleNextTick(() => {
            events.push("nextTick");
        });

        scheduleMicrotask(() => {
            events.push("microtask");
        });

        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["nextTick", "microtask"], "Expected nextTick queue to flush before microtask queue");
                assert.equal(resolveCalls, 1, "Expected a single Promise.resolve() call for the mixed Promise fallback batch");
                done();
            } catch (e) {
                done(e as Error);
            } finally {
                if (orgPromise && orgPromiseResolve) {
                    orgPromise.resolve = orgPromiseResolve;
                }
            }
        }, 10);
    });

    it("does not use stale Promise cache after Promise becomes unavailable", (done) => {
        let theGlobal: any = getGlobal();
        let promiseResolveCalls = 0;
        let orgPromiseResolve = orgPromise && orgPromise.resolve;
        let called = 0;

        if (!orgPromise || !orgPromiseResolve) {
            done();
            return;
        }

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        theGlobal.Promise = orgPromise;
        theGlobal.Promise.resolve = function() {
            promiseResolveCalls++;
            return orgPromiseResolve.call(orgPromise);
        };

        scheduleNextTick(() => {
            called++;
        });

        orgSetTimeout(() => {
            try {
                assert.equal(promiseResolveCalls, 1, "Expected Promise fallback to be used for first callback");

                theGlobal.Promise = null;
                scheduleNextTick(() => {
                    called++;
                });

                orgSetTimeout(() => {
                    try {
                        assert.equal(promiseResolveCalls, 1, "Expected no additional Promise.resolve() calls once Promise is unavailable");
                        assert.equal(called, 2, "Expected both callbacks to execute");
                        done();
                    } catch (e) {
                        done(e as Error);
                    }
                }, 10);
            } catch (e) {
                done(e as Error);
            } finally {
                orgPromise.resolve = orgPromiseResolve;
            }
        }, 10);
    });

    it("throws RangeError when maxQueuedTasks is exceeded", () => {
        let theGlobal: any = getGlobal();
        let thrown: Error | undefined;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;
        theGlobal.Promise = {
            resolve: () => ({
                then: () => {
                    // Keep the queue pending so depth can be exceeded synchronously.
                }
            })
        };

        scheduleNextTick(() => {
            // no-op
        }, {
            maxQueuedTasks: 2
        });

        scheduleNextTick(() => {
            // no-op
        }, {
            maxQueuedTasks: 2
        });

        try {
            scheduleNextTick(() => {
                // no-op
            }, {
                maxQueuedTasks: 2
            });
        } catch (e) {
            thrown = e as Error;
        }

        assert.isOk(thrown, "Expected an error when maxQueuedTasks is exceeded");
        assert.equal(thrown && thrown.name, "RangeError", "Expected a RangeError");
        assert.equal(thrown && thrown.message, "scheduleNextTick() queue depth exceeded [2]", "Expected Node-like nextTick depth error message");
    });

    describe("without process.nextTick or queueMicrotask, with the fallback queue's maxQueuedTasks or a custom scheduleFn", () => {
        let flushes: Array<() => void>;
        let events: string[];

        beforeEach(() => {
            let theGlobal: any = getGlobal();
            flushes = [];
            events = [];
            theGlobal.process = {
                version: orgProcess && orgProcess.version,
                versions: orgProcess && orgProcess.versions,
                nextTick: null
            };
            theGlobal.queueMicrotask = null;

            // The queue is flushed when the test runs the captured callback
            theGlobal.Promise = {
                resolve: () => ({
                    then: (flushFn: () => void) => {
                        flushes.push(flushFn);
                    }
                })
            };
        });

        it("a refresh() of a pending callback when the queue is full replaces it (the callback it replaces isn't counted)", () => {
            let first = scheduleNextTick(() => {
                events.push("first");
            }, {
                maxQueuedTasks: 2
            });

            scheduleNextTick(() => {
                events.push("second");
            }, {
                maxQueuedTasks: 2
            });

            first.refresh();
            assert.equal(first.enabled, true, "The refreshed callback is pending");

            flushes[0]();
            assert.deepEqual(events, ["second", "first"], "Each callback ran once, the refreshed one after the other");
            assert.equal(first.enabled, false, "The refreshed callback has run");
        });

        it("a cancelled callback isn't counted against maxQueuedTasks", () => {
            scheduleNextTick(() => {
                events.push("cancelled-1");
            }, {
                maxQueuedTasks: 2
            }).cancel();

            scheduleNextTick(() => {
                events.push("cancelled-2");
            }, {
                maxQueuedTasks: 2
            }).cancel();

            let third = scheduleNextTick(() => {
                events.push("third");
            }, {
                maxQueuedTasks: 2
            });

            assert.equal(third.enabled, true, "The callback is pending");
            flushes[0]();
            assert.deepEqual(events, ["third"], "Only the callback which wasn't cancelled ran");
        });

        it("a refresh() which can't be scheduled (the scheduleFn throws) keeps the pending callback", () => {
            let queued: Array<() => void> = [];
            let calls = 0;
            let handler = scheduleNextTick(() => {
                events.push("pending");
            }, {
                scheduleFn: (callback: () => void) => {
                    if (calls++) {
                        throw new RangeError("full");
                    }

                    queued.push(callback);
                    return true;
                }
            });

            assert.throws(() => handler.refresh(), RangeError, "full");
            assert.equal(handler.enabled, true, "The callback which was pending is still pending");

            queued[0]();
            assert.deepEqual(events, ["pending"], "The pending callback ran");
            assert.equal(handler.enabled, false, "The callback has run");
        });

        it("a refresh() which a full queue rejects keeps the pending callback (eg. other callbacks were queued with a higher limit)", () => {
            let handler = scheduleNextTick(() => {
                events.push("pending");
            }, {
                maxQueuedTasks: 2
            });

            scheduleNextTick(() => {
                events.push("other-1");
            }, {
                maxQueuedTasks: 10
            });

            scheduleNextTick(() => {
                events.push("other-2");
            }, {
                maxQueuedTasks: 10
            });

            assert.throws(() => handler.refresh(), RangeError);
            assert.equal(handler.enabled, true, "The callback which was pending is still pending");

            flushes[0]();
            assert.deepEqual(events, ["pending", "other-1", "other-2"], "The pending callback still ran");
            assert.equal(handler.enabled, false, "The callback has run");
        });

        it("a refresh() whose scheduleFn runs the callback and then throws runs it once", () => {
            let queued: Array<() => void> = [];
            let calls = 0;
            let handler = scheduleNextTick(() => {
                events.push("ran");
            }, {
                scheduleFn: (callback: () => void) => {
                    if (calls++) {
                        // Runs the new callback, and then fails
                        callback();
                        throw new Error("failed after running it");
                    }

                    queued.push(callback);
                    return true;
                }
            });

            assert.throws(() => handler.refresh(), Error, "failed after running it");
            assert.deepEqual(events, ["ran"], "The callback of the refresh() ran");
            assert.equal(handler.enabled, false, "The callback has run");

            queued[0]();
            assert.deepEqual(events, ["ran"], "The callback which the refresh() replaced didn't run as well");
        });

        it("a maxQueuedTasks which isn't a number (eg. NaN) throws a RangeError, as it did before", () => {
            assert.throws(() => scheduleNextTick(() => {
                events.push("queued");
            }, {
                maxQueuedTasks: NaN
            }), RangeError);

            assert.deepEqual(flushes, [], "Nothing was queued");
        });

        it("a refresh() by a running callback, which a cancelled callback makes room for in a full queue, doesn't skip the pending callbacks", () => {
            let third: ITimerHandler;
            let first = scheduleNextTick(() => {
                events.push("first");
                if (events.length === 1) {
                    // The queue is full, so the cancelled callback is removed (and only it, as the running callback
                    // which this refresh() replaces has already run)
                    third.cancel();
                    first.refresh();
                }
            }, {
                maxQueuedTasks: 2
            });

            scheduleNextTick(() => {
                events.push("second");
            }, {
                maxQueuedTasks: 2
            });

            third = scheduleNextTick(() => {
                events.push("third");
            }, {
                maxQueuedTasks: 10
            });

            flushes[0]();
            assert.deepEqual(events, ["first", "second", "first"], "The pending callback ran, then the refreshed one");
            assert.equal(first.enabled, false, "The refreshed callback has run");
        });

        it("a cancel() made by the scheduleFn of a refresh() which then throws stops the pending callback", () => {
            let queued: Array<() => void> = [];
            let calls = 0;
            let handler: ITimerHandler;
            handler = scheduleNextTick(() => {
                events.push("pending");
            }, {
                scheduleFn: (callback: () => void) => {
                    if (calls++) {
                        handler.cancel();
                        throw new Error("failed after cancelling");
                    }

                    queued.push(callback);
                    return true;
                }
            });

            assert.throws(() => handler.refresh(), Error, "failed after cancelling");
            assert.equal(handler.enabled, false, "The handler was cancelled");

            queued[0]();
            assert.deepEqual(events, [], "The cancelled callback didn't run");
        });

        it("a cancel() made by the scheduleFn of a refresh() stops its callback", () => {
            let queued: Array<() => void> = [];
            let calls = 0;
            let handler: ITimerHandler;
            handler = scheduleNextTick(() => {
                events.push("ran");
            }, {
                scheduleFn: (callback: () => void) => {
                    queued.push(callback);
                    if (calls++) {
                        handler.cancel();
                    }

                    return true;
                }
            });

            handler.refresh();
            assert.equal(handler.enabled, false, "The handler was cancelled");

            queued.forEach((callback) => {
                callback();
            });

            assert.deepEqual(events, [], "The cancelled callbacks didn't run");
        });

        it("a cancel() made by the scheduleFn of a refresh() of a cancelled callback stops its callback", () => {
            let queued: Array<() => void> = [];
            let cancelIt = false;
            let handler: ITimerHandler;
            handler = scheduleNextTick(() => {
                events.push("ran");
            }, {
                scheduleFn: (callback: () => void) => {
                    queued.push(callback);
                    if (cancelIt) {
                        handler.cancel();
                    }

                    return true;
                }
            });

            handler.cancel();
            cancelIt = true;
            handler.refresh();
            assert.equal(handler.enabled, false, "The handler was cancelled");

            queued.forEach((callback) => {
                callback();
            });

            assert.deepEqual(events, [], "The cancelled callbacks didn't run");
        });
    });

    it("only counts the pending callbacks against maxQueuedTasks, so a callback can schedule another", (done) => {
        let theGlobal: any = getGlobal();
        let called = 0;
        let errors: any[] = [];

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        // Each callback schedules the next one, so only one callback is pending at a time, while more callbacks than
        // the maximum are run during the same flush of the queue
        function next() {
            called++;
            if (called < 5) {
                try {
                    scheduleNextTick(next, {
                        maxQueuedTasks: 2
                    });
                } catch (e) {
                    errors.push(e);
                }
            }
        }

        scheduleNextTick(next, {
            maxQueuedTasks: 2
        });

        scheduleTimeout(() => {
            try {
                assert.deepEqual(errors, [], "Expected no queue depth errors");
                assert.equal(called, 5, "Expected every callback in the chain to be called");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    it("doesn't count the callback which is running against maxQueuedTasks", () => {
        let theGlobal: any = getGlobal();
        let flushes: Array<() => void> = [];
        let called = 0;
        let errors: any[] = [];

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };

        // Keep the flush of the queue, so the test controls when the queued callbacks are run
        theGlobal.queueMicrotask = (cb: () => void) => {
            flushes.push(cb);
        };

        scheduleNextTick(() => {
            called++;

            // The callback which is running is not pending, so it can schedule the maximum number of callbacks
            for (let lp = 0; lp < 2; lp++) {
                try {
                    scheduleNextTick(() => {
                        called++;
                    }, {
                        maxQueuedTasks: 2
                    });
                } catch (e) {
                    errors.push(e);
                }
            }
        }, {
            maxQueuedTasks: 2
        });

        assert.equal(flushes.length, 1, "Expected one flush of the queue to be scheduled");
        flushes[0]();

        assert.deepEqual(errors, [], "Expected no queue depth errors");
        assert.equal(called, 3, "Expected the callback and both of the callbacks it scheduled to be called");
    });

    it("doesn't count the callbacks which ran in an earlier flush against maxQueuedTasks", () => {
        let theGlobal: any = getGlobal();
        let flushes: Array<() => void> = [];
        let called = 0;
        let thrown: Error | undefined;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };

        // Keep the flush of the queue, so the test controls when the queued callbacks are run
        theGlobal.queueMicrotask = (cb: () => void) => {
            flushes.push(cb);
        };

        function callback() {
            called++;
        }

        // Three callbacks which are run by the same flush of the queue
        scheduleNextTick(callback, { maxQueuedTasks: 3 });
        scheduleNextTick(callback, { maxQueuedTasks: 3 });
        scheduleNextTick(callback, { maxQueuedTasks: 3 });
        assert.equal(flushes.length, 1, "Expected one flush of the queue to be scheduled");
        flushes[0]();
        assert.equal(called, 3, "Expected the three callbacks to be called");

        // Only the new callbacks are pending, so the maximum is still enforced
        scheduleNextTick(callback, { maxQueuedTasks: 2 });
        scheduleNextTick(callback, { maxQueuedTasks: 2 });
        try {
            scheduleNextTick(callback, { maxQueuedTasks: 2 });
        } catch (e) {
            thrown = e as Error;
        }

        assert.equal(thrown && thrown.name, "RangeError", "Expected a RangeError for the third pending callback");
        assert.equal(flushes.length, 2, "Expected a second flush of the queue to be scheduled");
        flushes[1]();
        assert.equal(called, 5, "Expected the two pending callbacks to be called");
    });

    it("uses Node-compatible default maxQueuedTasks depth for nextTick fallback", () => {
        let theGlobal: any = getGlobal();
        let thrown: Error | undefined;

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;
        theGlobal.Promise = {
            resolve: () => ({
                then: () => {
                    // Keep the queue pending so depth can be exceeded synchronously.
                }
            })
        };

        for (let lp = 0; lp < 1000; lp++) {
            scheduleNextTick(() => {
                // no-op
            });
        }

        try {
            scheduleNextTick(() => {
                // no-op
            });
        } catch (e) {
            thrown = e as Error;
        }

        assert.isOk(thrown, "Expected an error when default nextTick depth is exceeded");
        assert.equal(thrown && thrown.name, "RangeError", "Expected a RangeError");
        assert.equal(thrown && thrown.message, "scheduleNextTick() queue depth exceeded [1000]", "Expected Node-like nextTick depth error message");
    });

    it("recovers Promise fallback when Promise implementation changes while previous batch is stuck", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        if (!orgPromise || !orgPromise.resolve) {
            done();
            return;
        }

        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        // Simulate a Promise implementation that never resolves callbacks, leaving pending state stuck.
        theGlobal.Promise = {
            resolve: () => ({
                then: () => {
                    // Never invoke callback
                }
            })
        };

        scheduleNextTick(() => {
            events.push("first");
        });

        // Switch to a working Promise implementation; scheduling again should recover and flush the queue.
        theGlobal.Promise = orgPromise;
        scheduleNextTick(() => {
            events.push("second");
        });

        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["first", "second"], "Expected queued nextTick callbacks to flush after Promise implementation change");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    it("executes nextTick before setTimeout when scheduled via Promise fallback - edge case", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Force Promise fallback (disable process.nextTick and queueMicrotask)
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        // Schedule direct setTimeout first - this gets queued as a macrotask
        orgSetTimeout(() => {
            events.push("setTimeout");
        }, 0);

        // Then schedule nextTick - this should run before setTimeout via Promise microtask
        scheduleNextTick(() => {
            events.push("nextTick");
        });

        // Verify that nextTick runs before setTimeout when using Promise fallback
        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["nextTick", "setTimeout"], "Promise fallback: Expected nextTick (microtask) to execute before direct setTimeout (macrotask)");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    it("handles interleaved nextTick and setTimeout scheduling with Promise fallback", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Force Promise fallback
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;

        // Rapidly interleave scheduling
        orgSetTimeout(() => {
            events.push("timer-1");
        }, 0);

        scheduleNextTick(() => {
            events.push("nextTick-1");
        });

        orgSetTimeout(() => {
            events.push("timer-2");
        }, 0);

        scheduleNextTick(() => {
            events.push("nextTick-2");
        });

        orgSetTimeout(() => {
            events.push("timer-3");
        }, 0);

        scheduleNextTick(() => {
            events.push("nextTick-3");
        });

        // With Promise fallback: all nextTicks (microtasks) execute before any setTimeout (macrotasks)
        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["nextTick-1", "nextTick-2", "nextTick-3", "timer-1", "timer-2", "timer-3"], "Promise fallback: all microtasks (nextTick) execute before macrotasks (setTimeout)");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 15);
    });

    it("executes queued nextTick callbacks through timer-queue fallback", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Force timer-queue fallback (disable all native microtask support)
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;
        theGlobal.Promise = null;

        // Schedule nextTick callbacks using timer-queue fallback
        scheduleNextTick(() => {
            events.push("nextTick-1");
        }, {
            useTimeout: true
        });

        scheduleNextTick(() => {
            events.push("nextTick-2");
        }, {
            useTimeout: true
        });

        scheduleTimeout(() => {
            events.push("timer");
        }, 0);

        // Verify that nextTick callbacks execute and eventually complete before test ends
        orgSetTimeout(() => {
            try {
                assert.isOk(events.includes("nextTick-1"), "Expected nextTick-1 to execute via timer-queue fallback");
                assert.isOk(events.includes("nextTick-2"), "Expected nextTick-2 to execute via timer-queue fallback");
                assert.isOk(events.includes("timer"), "Expected timer callback to execute");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 20);
    });

    it("nextTick should fail to execute before native setTimeout with no promise or microtask support", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Force timer-queue fallback (disable all native microtask support)
        // This simulates environments without Promise, queueMicrotask, or process.nextTick
        theGlobal.process = {
            version: orgProcess && orgProcess.version,
            versions: orgProcess && orgProcess.versions,
            nextTick: null
        };
        theGlobal.queueMicrotask = null;
        theGlobal.Promise = null;

        // User schedules their own setTimeout first
        orgSetTimeout(() => {
            events.push("user-setTimeout");
        }, 0);

        // Then user calls scheduleNextTick.
        // In timer-queue fallback mode this is also timer-backed, so it may run after the user timer.
        scheduleNextTick(() => {
            events.push("scheduleNextTick");
        }, {
            useTimeout: true
        });

        // Verify the execution order
        orgSetTimeout(() => {
            try {
                // This intentionally documents the known limitation of the timer-queue fallback:
                // direct user timers can run before scheduleNextTick when native microtask APIs are unavailable.
                assert.notDeepEqual(events, ["scheduleNextTick", "user-setTimeout"],
                    "Known limitation: with timer-queue fallback, scheduleNextTick may execute after a directly scheduled native setTimeout.");
                done();
            } catch (e) {
                // If this starts failing, fallback ordering behavior changed and this limitation may have been improved.
                done(e as Error);
            }
        }, 10);
    });

    it("scheduleNextTick should execute before direct setTimeout with defaults", (done) => {
        let events: string[] = [];

        // User schedules their own setTimeout first
        orgSetTimeout(() => {
            events.push("user-setTimeout");
        }, 0);

        // Then user calls scheduleNextTick expecting it to run first
        // This should hold true regardless of fallback implementation
        scheduleNextTick(() => {
            events.push("scheduleNextTick");
        });

        // Verify the execution order
        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["scheduleNextTick", "user-setTimeout"],
                    "CRITICAL: scheduleNextTick must always execute before user's direct setTimeout. " +
                    "This ensures consistent microtask-like semantics across all environments and fallbacks.");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });


    it("No Promise support scheduleNextTick should still execute before direct setTimeout with defaults", (done) => {
        let theGlobal: any = getGlobal();
        let events: string[] = [];

        // Disable Promise fallback to force timer-queue fallback, but scheduleNextTick should still execute before direct setTimeout
        theGlobal.Promise = null;

        // User schedules their own setTimeout first
        orgSetTimeout(() => {
            events.push("user-setTimeout");
        }, 0);

        // Then user calls scheduleNextTick expecting it to run first
        // This should hold true regardless of fallback implementation
        scheduleNextTick(() => {
            events.push("scheduleNextTick");
        });

        // Verify the execution order
        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["scheduleNextTick", "user-setTimeout"],
                    "CRITICAL: scheduleNextTick must always execute before user's direct setTimeout. " +
                    "This ensures consistent microtask-like semantics across all environments and fallbacks.");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });
});
