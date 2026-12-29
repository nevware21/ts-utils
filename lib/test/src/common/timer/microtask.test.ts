/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import * as sinon from "sinon";
import { assert } from "@nevware21/tripwire-chai";
import { getGlobal, getQueueMicrotask, hasQueueMicrotask } from "../../../../src/helpers/environment";
import { setBypassLazyCache } from "../../../../src/helpers/lazy";
import { scheduleMicrotask, setMicroTaskFallbackOptions } from "../../../../src/timer/microtask";
import { _getMicrotaskQueueFn, _resetMicrotaskQueueFns } from "../../../../src/timer/microtasks/microtaskQueue";
import { _addMicrotaskQueue } from "../../../../src/timer/microtasks/timerQueue";
import { _resolveScheduleFn } from "../../../../src/timer/microtasks/resolveScheduleFn";
import { _runMicroTask } from "../../../../src/timer/microtasks/runMicrotask";
import { createTimeout, scheduleTimeout, scheduleTimeoutWith, setTimeoutOverrides } from "../../../../src/timer/timeout";
import { _clearTaskQueues, _eTaskQueueType, _resetSharedTimer } from "../../../../src/timer/microtasks/taskQueue";
import { scheduleInterval } from "../../../../src/timer/interval";
import { ITimerHandler } from "../../../../src/timer/handler";

describe("microtask tests", () => {
    let orgPromise: any;
    let orgQueueMicrotask: any;
    let orgSetTimeout: any;

    before(() => {
        orgPromise = (<any>getGlobal()).Promise;
        orgQueueMicrotask = (<any>getGlobal()).queueMicrotask;
        orgSetTimeout = setTimeout;
    });

    beforeEach(() => {
        setBypassLazyCache(true);
        setMicroTaskFallbackOptions();
        (<any>getGlobal()).Promise = orgPromise;
        (<any>getGlobal()).queueMicrotask = orgQueueMicrotask;
    });

    afterEach(() => {
        (<any>getGlobal()).Promise = orgPromise;
        (<any>getGlobal()).queueMicrotask = orgQueueMicrotask;
        _clearTaskQueues();
        _resetSharedTimer();
        setTimeoutOverrides();
        setMicroTaskFallbackOptions();
        setBypassLazyCache(false);
    });

    it("hasQueueMicrotask", () => {
        assert.equal(hasQueueMicrotask(), !!orgQueueMicrotask, "Check if we have queueMicrotask support");
        assert.equal(!!getQueueMicrotask(), !!orgQueueMicrotask, "Check direct queueMicrotask getter");
    });

    it("surfaces exceptions thrown by a microtask", (done) => {
        let thrownError: Error | undefined;
        let expectedError = new Error("microtask failure");
        let testTimeoutOverride = ((callback: () => void) => {
            orgSetTimeout(() => {
                try {
                    callback();
                } catch (e) {
                    thrownError = e as Error;
                }
            }, 0);

            return 0;
        }) as any;

        setTimeoutOverrides(testTimeoutOverride);

        _runMicroTask(() => {
            throw expectedError;
        });

        orgSetTimeout(() => {
            assert.equal(thrownError, expectedError, "Expected the microtask error to be re-thrown on a new task");
            done();
        }, 10);
    });

    it("throws the error of a microtask whose report can't be started, rather than the setTimeout's error", () => {
        let expectedError = new Error("microtask failure");
        setTimeoutOverrides((function () {
            throw new Error("setTimeout failed");
        }) as any);

        assert.throws(() => {
            _runMicroTask(() => {
                throw expectedError;
            });
        }, Error, "microtask failure");
    });

    it("reports the error of a microtask once when its setTimeout starts the report and then throws", () => {
        let expectedError = new Error("microtask failure");
        let pending: Array<() => void> = [];
        setTimeoutOverrides((function (callback: () => void) {
            pending.push(callback);
            throw new Error("setTimeout failed");
        }) as any);

        assert.throws(() => {
            _runMicroTask(() => {
                throw expectedError;
            });
        }, Error, "microtask failure");

        assert.equal(pending.length, 1, "The setTimeout started the report");
        pending[0]();
    });

    it("doesn't throw the error of a microtask whose report can't be started when it runs inside a call of other code, and a report which the setTimeout started still throws it", () => {
        let expectedError = new Error("microtask failure");
        let pending: Array<() => void> = [];
        let start = false;
        setTimeoutOverrides((function (callback: () => void) {
            if (start) {
                pending.push(callback);
            }

            throw new Error("setTimeout failed");
        }) as any);

        // Isolated (eg. the scheduleMicrotask() of another callback runs the queue), so the error isn't thrown
        _runMicroTask(() => {
            throw expectedError;
        }, true);

        // Its report, which the setTimeout started, throws it
        start = true;
        _runMicroTask(() => {
            throw expectedError;
        }, true);

        assert.equal(pending.length, 1, "The setTimeout started the report");
        assert.throws(() => pending[0](), Error, "microtask failure");
    });

    it("scheduleMicroTask with available microtask queue", (done) => {
        let events: string[] = [];
        let handler = scheduleMicrotask(() => {
            events.push("micro");
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        events.push("sync");

        orgSetTimeout(() => {
            events.push("timeout");
            assert.deepEqual(events, ["sync", "micro", "timeout"], "Expected microtask ordering");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 0);
    });

    it("cancel prevents callback with available microtask queue", (done) => {
        let called = 0;
        let handler = scheduleMicrotask(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.cancel();
        assert.equal(handler.enabled, false, "Check that the handler is stopped");

        orgSetTimeout(() => {
            assert.equal(called, 0, "Expected callback to not run after cancel");
            done();
        }, 0);
    });

    it("refresh reschedules callback with available microtask queue", (done) => {
        let called = 0;
        let handler = scheduleMicrotask(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.refresh();
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(called, 1, "Expected callback to run once after refresh");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 0);
    });

    it("supports callback arguments with available microtask queue", (done) => {
        let calledName: string;
        let calledCount: number;

        let handler = scheduleMicrotask((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["micro", 42]);

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(calledName, "micro", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 42, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 0);
    });

    it("forwards callback arguments via native queueMicrotask implementation", (done) => {
        let theGlobal: any = getGlobal();
        let queueCalls = 0;
        let calledName: string;
        let calledCount: number;

        theGlobal.queueMicrotask = (callback: () => void) => {
            queueCalls++;
            orgSetTimeout(callback, 0);
        };

        let handler = scheduleMicrotask((name: string, count: number) => {
            calledName = name;
            calledCount = count;
        }, ["native", 101]);

        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(queueCalls, 1, "Expected native queueMicrotask implementation to be used once");
            assert.equal(calledName, "native", "Expected callback argument 'name' to be passed");
            assert.equal(calledCount, 101, "Expected callback argument 'count' to be passed");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 10);
    });

    it("enabled=false then enabled=true re-schedules with available microtask queue", (done) => {
        let called = 0;
        let handler = scheduleMicrotask(() => {
            called++;
        });

        assert.equal(handler.enabled, true, "Check that the handler is running");
        handler.enabled = false;
        assert.equal(handler.enabled, false, "Check that the handler is stopped");
        handler.enabled = true;
        assert.equal(handler.enabled, true, "Check that the handler is running");

        orgSetTimeout(() => {
            assert.equal(called, 1, "Expected callback to run once after enabled toggle");
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            done();
        }, 0);
    });

    it("uses the runtime's queueMicrotask again once the lazy cache is no longer bypassed for a fake clock (#738)", (done) => {
        let events: string[] = [];
        let clock = sinon.useFakeTimers({ toFake: ["queueMicrotask"] });
        try {
            scheduleMicrotask(() => {
                events.push("first");
            });

            assert.deepEqual(events, [], "The fake clock hasn't run the microtask");
            clock.tick(1);
            assert.deepEqual(events, ["first"], "The fake clock ran the microtask");
        } finally {
            clock.restore();
        }

        setBypassLazyCache(false);
        scheduleMicrotask(() => {
            events.push("second");
        });

        orgSetTimeout(() => {
            try {
                assert.deepEqual(events, ["first", "second"], "The microtask isn't queued with the fake clock which was restored");
                done();
            } catch (e) {
                done(e as Error);
            }
        }, 10);
    });

    describe("without queueMicrotask", () => {
        beforeEach(() => {
            (<any>getGlobal()).queueMicrotask = null;
        });

        afterEach(() => {
            setMicroTaskFallbackOptions();
        });

        it("uses the current Promise while the lazy cache is bypassed, and the runtime's one once it isn't (#738)", (done) => {
            let theGlobal: any = getGlobal();
            let events: string[] = [];
            let batches: Array<() => void>[] = [];

            function _useFakePromise() {
                let batch: Array<() => void> = [];
                batches.push(batch);
                theGlobal.Promise = {
                    resolve: () => {
                        return {
                            then: (callback: () => void) => {
                                batch.push(callback);
                            }
                        };
                    }
                };
            }

            _useFakePromise();
            scheduleMicrotask(() => {
                events.push("first");
            });
            let firstBatches = batches[0].length;
            batches[0][0]();

            _useFakePromise();
            scheduleMicrotask(() => {
                events.push("second");
            });
            let secondBatches = batches[1].length;
            batches[1][0] && batches[1][0]();

            // Uses the Promise directly, as a queueMicrotask which was cached before the bypass is used again once it is off
            theGlobal.Promise = orgPromise;
            setBypassLazyCache(false);
            (_resolveScheduleFn(undefined, undefined, _eTaskQueueType.microtask) as any)(() => {
                events.push("third");
            });

            orgSetTimeout(() => {
                try {
                    assert.equal(firstBatches, 1, "The first Promise is used");
                    assert.equal(secondBatches, 1, "The second Promise is used");
                    assert.equal(batches[0].length, 1, "The first Promise is only used once");
                    assert.equal(batches[1].length, 1, "The second Promise is only used once");
                    assert.deepEqual(events, ["first", "second", "third"], "Each microtask ran");
                    done();
                } catch (e) {
                    done(e as Error);
                }
            }, 10);
        });

        it("runs the callback with a timeout when reading the global Promise throws", (done) => {
            let theGlobal: any = getGlobal();
            let orgDescriptor = Object.getOwnPropertyDescriptor(theGlobal, "Promise");
            let called = 0;

            Object.defineProperty(theGlobal, "Promise", {
                configurable: true,
                get: () => {
                    throw new Error("No Promise");
                }
            });

            try {
                scheduleMicrotask(() => {
                    called++;
                });
            } finally {
                Object.defineProperty(theGlobal, "Promise", orgDescriptor as PropertyDescriptor);
            }

            assert.equal(called, 0, "The callback isn't called at once");
            orgSetTimeout(() => {
                try {
                    assert.equal(called, 1, "The callback was called");
                    done();
                } catch (e) {
                    done(e as Error);
                }
            }, 10);
        });

        it("refresh reschedules Promise fallback callback", (done) => {
            let called = 0;
            let handler = scheduleMicrotask(() => {
                called++;
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            handler.refresh();
            assert.equal(handler.enabled, true, "Check that the handler is running");

            orgSetTimeout(() => {
                assert.equal(called, 1, "Expected callback to run once after refresh");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 0);
        });

        it("enabled=false then enabled=true re-schedules Promise fallback callback", (done) => {
            let called = 0;
            let handler = scheduleMicrotask(() => {
                called++;
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            handler.enabled = false;
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            handler.enabled = true;
            assert.equal(handler.enabled, true, "Check that the handler is running");

            orgSetTimeout(() => {
                assert.equal(called, 1, "Expected callback to run once after enabled toggle");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 0);
        });

        it("uses Promise fallback", (done) => {
            let events: string[] = [];
            let handler = scheduleMicrotask(() => {
                events.push("micro");
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            events.push("sync");

            orgSetTimeout(() => {
                events.push("timeout");
                assert.deepEqual(events, ["sync", "micro", "timeout"], "Expected Promise microtask ordering");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 0);
        });

        it("cancel prevents Promise fallback callback", (done) => {
            let called = false;
            let handler = scheduleMicrotask(() => {
                called = true;
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            handler.cancel();
            assert.equal(handler.enabled, false, "Check that the handler is stopped");

            orgSetTimeout(() => {
                assert.equal(called, false, "Expected callback to not run after cancel");
                done();
            }, 0);
        });

        it("supports callback arguments via Promise fallback", (done) => {
            let calledName: string;
            let calledCount: number;

            let handler = scheduleMicrotask((name: string, count: number) => {
                calledName = name;
                calledCount = count;
            }, ["promise", 6]);

            assert.equal(handler.enabled, true, "Check that the handler is running");

            orgSetTimeout(() => {
                assert.equal(calledName, "promise", "Expected callback argument 'name' to be passed");
                assert.equal(calledCount, 6, "Expected callback argument 'count' to be passed");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 10);
        });

        it("uses timeout fallback when Promise fallback is disabled", () => {
            let clock = sinon.useFakeTimers();
            try {
                setMicroTaskFallbackOptions({ useTimeout: true });
                let called = 0;
                let handler = scheduleMicrotask(() => {
                    called++;
                });

                assert.equal(handler.enabled, true, "Check that the handler is running");
                assert.equal(called, 0, "Callback should not be called yet");
                clock.tick(0);
                assert.equal(called, 1, "Callback should be called once via timeout fallback");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
            } finally {
                clock.restore();
            }
        });

        it("supports per-call custom fallback scheduling function", (done) => {
            let scheduleCalls = 0;
            let called = 0;
            let handler = scheduleMicrotask(() => {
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

        it("supports callback arguments via custom fallback scheduling function", (done) => {
            let scheduleCalls = 0;
            let calledName: string;
            let calledCount: number;

            let handler = scheduleMicrotask((name: string, count: number) => {
                calledName = name;
                calledCount = count;
            }, ["custom", 9], {
                scheduleFn: (cb) => {
                    scheduleCalls++;
                    orgSetTimeout(cb, 0);
                }
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");

            orgSetTimeout(() => {
                assert.equal(scheduleCalls, 1, "Custom fallback scheduler should be used");
                assert.equal(calledName, "custom", "Expected callback argument 'name' to be passed");
                assert.equal(calledCount, 9, "Expected callback argument 'count' to be passed");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 10);
        });

        it("supports callback arguments with options in fallback mode", (done) => {
            let calledName: string;
            let calledCount: number;

            let handler = scheduleMicrotask((name: string, count: number) => {
                calledName = name;
                calledCount = count;
            }, ["fallback", 7], {
                useTimeout: true
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");

            orgSetTimeout(() => {
                assert.equal(calledName, "fallback", "Expected callback argument 'name' to be passed");
                assert.equal(calledCount, 7, "Expected callback argument 'count' to be passed");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 10);
        });

        it("supports global custom fallback scheduling function", (done) => {
            let scheduleCalls = 0;
            setMicroTaskFallbackOptions({
                scheduleFn: (cb) => {
                    scheduleCalls++;
                    orgSetTimeout(cb, 0);
                }
            });

            let called = 0;
            let handler = scheduleMicrotask(() => {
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

        it("executes microtasks before previously scheduled timers", () => {
            let clock = sinon.useFakeTimers();
            try {
                let events: string[] = [];

                scheduleTimeout(() => {
                    events.push("timer");
                }, 0);

                scheduleMicrotask(() => {
                    events.push("microtask");
                }, {
                    useTimeout: true
                });

                clock.tick(0);

                assert.deepEqual(events, ["microtask", "timer"], "Expected the microtask to run before the existing timer");
            } finally {
                clock.restore();
            }
        });

        it("executes microtasks before a previously scheduled interval", (done) => {
            let events: string[] = [];
            let theInterval = scheduleInterval(() => {
                events.push("interval");
                theInterval.cancel();
            }, 0);

            // Scheduled after the interval, which is due at the same time as the fallback queue's timer
            scheduleMicrotask(() => {
                events.push("microtask");
            }, {
                useTimeout: true
            });

            setTimeout(() => {
                try {
                    assert.deepEqual(events, ["microtask", "interval"], "Expected the microtask to run before the interval");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("a microtask run before an interval's callback which cancels the interval stops the callback", (done) => {
            let calls = 0;
            let theInterval = scheduleInterval(() => {
                calls++;
            }, 0);

            // Run (by the fallback queue) when the interval's callback is about to be called
            scheduleMicrotask(() => {
                theInterval.cancel();
            }, {
                useTimeout: true
            });

            setTimeout(() => {
                try {
                    assert.equal(calls, 0, "The callback of the cancelled interval was not called");
                    assert.equal(theInterval.enabled, false, "The interval is not enabled");
                    done();
                } catch (e) {
                    theInterval.cancel();
                    done(e);
                }
            }, 20);
        });

        it("a microtask run before an interval's callback which refreshes the interval stops that call of the callback", () => {
            let theGlobal: any = getGlobal();
            let orgSetInterval = theGlobal.setInterval;
            let orgClearInterval = theGlobal.clearInterval;
            let intervals: { [id: number]: () => void } = {};
            let nextId = 1;
            let calls = 0;
            let enabled = false;
            let runningIntervals = -1;

            // The fallback queue's own timer doesn't run, so the microtask is run by the interval's callback
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            theGlobal.setInterval = function (callback: () => void) {
                let id = nextId++;
                intervals[id] = callback;
                return id;
            };

            theGlobal.clearInterval = function (id: number) {
                delete intervals[id];
            };

            try {
                let theInterval = scheduleInterval(() => {
                    calls++;
                }, 10);

                scheduleMicrotask(() => {
                    theInterval.refresh();
                }, {
                    useTimeout: true
                });

                // The interval is due, so the pending microtask runs first and refreshes it
                intervals[1]();
                enabled = theInterval.enabled;
                runningIntervals = Object.keys(intervals).length;
                theInterval.cancel();
            } finally {
                theGlobal.setInterval = orgSetInterval;
                theGlobal.clearInterval = orgClearInterval;
            }

            assert.equal(calls, 0, "Like a native microtask, the refresh() stopped that call of the callback");
            assert.equal(enabled, true, "The refreshed interval is running");
            assert.equal(runningIntervals, 1, "Only the refreshed interval is running");
        });

        it("executes nested microtasks before previously scheduled timers", () => {
            let clock = sinon.useFakeTimers();
            try {
                let events: string[] = [];

                scheduleTimeout(() => {
                    events.push("timer");
                }, 0);

                scheduleMicrotask(() => {
                    events.push("microtask-1");
                    scheduleMicrotask(() => {
                        events.push("microtask-2");
                    }, {
                        useTimeout: true
                    });
                }, {
                    useTimeout: true
                });

                clock.tick(0);

                assert.deepEqual(events, ["microtask-1", "microtask-2", "timer"], "Expected nested microtasks to complete before the existing timer");
            } finally {
                clock.restore();
            }
        });

        it("a microtask run before a timer's callback which refreshes that timer keeps the new timer, which runs the callback once", () => {
            let clock = sinon.useFakeTimers();
            try {
                let calls = 0;
                let enabledInCallback: boolean[] = [];
                let theTimer = scheduleTimeout(() => {
                    calls++;
                    enabledInCallback.push(theTimer.enabled);

                    // Stops the timer started by the microtask's refresh()
                    theTimer.cancel();
                }, 0);

                // Run (by the fallback queue) when the timer's callback is about to be called
                scheduleMicrotask(() => {
                    theTimer.refresh();
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                clock.tick(10);

                assert.deepEqual(enabledInCallback, [false], "The callback was run by the timer started by the microtask's refresh() (like a native microtask, the refresh stopped the timer which was due)");
                assert.equal(calls, 1, "The callback was only called once");
            } finally {
                clock.restore();
            }
        });

        it("a microtask run before a timer's callback sees the timer as enabled, so enabling it doesn't run it again", () => {
            let clock = sinon.useFakeTimers();
            try {
                let calls = 0;
                let enabledInMicrotask: boolean[] = [];
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 0);

                // Run (by the fallback queue) when the timer's callback is about to be called
                scheduleMicrotask(() => {
                    enabledInMicrotask.push(theTimer.enabled);

                    // Does nothing, as the timer is still pending
                    theTimer.enabled = true;
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                clock.tick(10);

                assert.deepEqual(enabledInMicrotask, [true], "The timer is still enabled while the microtask runs");
                assert.equal(calls, 1, "The callback was only called once");
                assert.equal(theTimer.enabled, false, "The timer is not enabled once its callback has run");
            } finally {
                clock.restore();
            }
        });

        it("a microtask run before a timer's callback which cancels that timer stops the callback, like a native microtask", () => {
            let clock = sinon.useFakeTimers();
            try {
                let calls = 0;
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 0);

                // Run (by the fallback queue) when the timer's callback is about to be called
                scheduleMicrotask(() => {
                    theTimer.cancel();
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                clock.tick(10);

                assert.equal(calls, 0, "The callback of the cancelled timer was not called");
                assert.equal(theTimer.enabled, false, "The timer is not enabled");
            } finally {
                clock.restore();
            }
        });

        it("a microtask run before a timer's callback which disables that timer stops the callback", () => {
            let clock = sinon.useFakeTimers();
            try {
                let calls = 0;
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 0);

                // Run (by the fallback queue) when the timer's callback is about to be called
                scheduleMicrotask(() => {
                    if (theTimer.enabled) {
                        theTimer.enabled = false;
                    }
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                clock.tick(10);

                assert.equal(calls, 0, "The callback of the disabled timer was not called");
                assert.equal(theTimer.enabled, false, "The timer is not enabled");
            } finally {
                clock.restore();
            }
        });

        it("a microtask run before a timer's callback which cancels and then restarts that timer runs the callback once, from the restarted timer", () => {
            let clock = sinon.useFakeTimers();
            try {
                let calls = 0;
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 0);

                // Run (by the fallback queue) when the timer's callback is about to be called
                scheduleMicrotask(() => {
                    theTimer.cancel();
                    theTimer.refresh();
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                assert.equal(calls, 0, "The microtask's cancel() stopped the due call of the callback");

                clock.tick(10);
                assert.equal(calls, 1, "Only the timer restarted by the microtask called the callback");
                assert.equal(theTimer.enabled, false, "The timer is not enabled once the restarted timer has run");
            } finally {
                clock.restore();
            }
        });

        it("cancel() stops the timer which a pending microtask refreshed while a synchronous setTimeout override ran the callback", () => {
            let pending: number[] = [];
            let timers: { [id: number]: { cb: () => void, live: boolean } } = {};
            let nextId = 1;
            let runNow = false;
            let calls = 0;

            setTimeoutOverrides([
                (function (callback: () => void) {
                    let id = nextId++;
                    if (runNow) {
                        // Runs the callback synchronously (before the id is returned)
                        runNow = false;
                        callback();
                    } else {
                        timers[id] = { cb: callback, live: true };
                        pending.push(id);
                    }

                    return id;
                }) as any,
                function (id: any) {
                    timers[id] && (timers[id].live = false);
                }
            ]);

            let theTimer = createTimeout(() => {
                calls++;
            }, 10);

            // Queued, so the fallback queue is run before the next timer's callback
            scheduleMicrotask(() => {
                theTimer.refresh();
            }, {
                useTimeout: true
            });

            // The override runs the callback synchronously, which first runs the pending microtask (refreshing
            // the timer, so like a native microtask it stops this call, and the refreshed timer runs the callback
            // once when it is due)
            runNow = true;
            theTimer.refresh();
            assert.equal(calls, 0, "The callback wasn't run by the timer which the microtask refreshed");
            assert.equal(theTimer.enabled, true, "The timer started by the microtask's refresh() is kept");

            theTimer.cancel();

            // Run all of the pending timers
            let due = pending;
            pending = [];
            for (let idx = 0; idx < due.length; idx++) {
                let timer = timers[due[idx]];
                if (timer.live) {
                    timer.live = false;
                    timer.cb();
                }
            }

            assert.equal(calls, 0, "cancel() stopped the timer started by the microtask's refresh()");
        });

        it("later microtasks still run after a flush of the fallback queue throws (when reporting a microtask's error throws)", () => {
            let pending: Array<() => void> = [];
            let failNext = false;
            let failed = false;
            let mt2Calls = 0;
            let mt3Calls = 0;

            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failNext) {
                        failNext = false;
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            function _runPending() {
                let due = pending;
                pending = [];
                for (let idx = 0; idx < due.length; idx++) {
                    try {
                        due[idx]();
                    } catch (e) {
                        // The error of the flush which failed
                    }
                }
            }

            scheduleMicrotask(() => {
                if (!failed) {
                    // Its error is reported (re-thrown) using a timeout, which fails
                    failed = true;
                    failNext = true;
                    throw new Error("microtask failed");
                }
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                mt2Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            _runPending();

            scheduleMicrotask(() => {
                mt3Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            _runPending();

            assert.equal(failed, true, "The first microtask failed");
            assert.equal(mt2Calls, 1, "The microtask queued after the one which failed was run");
            assert.equal(mt3Calls, 1, "A microtask scheduled after the failed flush was run");
        });

        it("doesn't run a microtask which failed again when the flush which it stopped resumes", () => {
            let pending: Array<() => void> = [];
            let failNext = false;
            let failed = false;
            let mt1Calls = 0;
            let mt2Calls = 0;
            let mt3Calls = 0;

            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failNext) {
                        failNext = false;
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            function _runPending() {
                let due = pending;
                pending = [];
                for (let idx = 0; idx < due.length; idx++) {
                    try {
                        due[idx]();
                    } catch (e) {
                        // The error of the flush which failed
                    }
                }
            }

            scheduleMicrotask(() => {
                mt1Calls++;
                if (!failed) {
                    // Its error is reported (re-thrown) using a timeout, which fails
                    failed = true;
                    failNext = true;
                    throw new Error("microtask failed");
                }
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                mt2Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            _runPending();

            scheduleMicrotask(() => {
                mt3Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            _runPending();

            assert.equal(mt1Calls, 1, "The microtask which failed didn't run again");
            assert.equal(mt2Calls, 1, "The microtask queued after the one which failed was run once");
            assert.equal(mt3Calls, 1, "A microtask scheduled after the failed flush was run");
        });

        it("runs the callback of the timer whose microtasks' flush throws, and then throws that error", () => {
            let pending: Array<() => void> = [];
            let failNext = false;
            let failed = false;
            let errors: any[] = [];
            let mt1Calls = 0;
            let mt2Calls = 0;
            let mt3Calls = 0;
            let timerCalls = 0;

            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failNext) {
                        failNext = false;
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            function _runPending() {
                let due = pending;
                pending = [];
                for (let idx = 0; idx < due.length; idx++) {
                    try {
                        due[idx]();
                    } catch (e) {
                        errors.push(e);
                    }
                }
            }

            // A timer started before the microtasks, so its callback runs them first
            scheduleTimeout(() => {
                timerCalls++;
            }, 0);

            scheduleMicrotask(() => {
                mt1Calls++;
                if (!failed) {
                    // Its error is reported (re-thrown) using a timeout, which fails
                    failed = true;
                    failNext = true;
                    throw new Error("microtask failed");
                }
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                mt2Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            assert.equal(mt1Calls, 1, "The microtask which failed ran once");
            assert.equal(mt2Calls, 0, "The microtask queued after the one which failed is left for the next flush");
            assert.equal(timerCalls, 1, "The timer's callback ran after the microtasks");
            assert.equal(errors.length, 1, "The error which escaped the flush was thrown");
            assert.equal(errors[0] && errors[0].message, "microtask failed", "The microtask's error (as its report couldn't be started) was thrown after the timer's callback");

            _runPending();

            // The next microtask which is queued requests the flush which resumes after the failed one
            scheduleMicrotask(() => {
                mt3Calls++;
            }, {
                useTimeout: true
            });

            _runPending();
            _runPending();

            assert.equal(mt1Calls, 1, "The microtask which failed didn't run again");
            assert.equal(mt2Calls, 1, "The microtask queued after the one which failed ran once");
            assert.equal(mt3Calls, 1, "The microtask scheduled after the failed flush ran");
            assert.equal(timerCalls, 1, "The timer's callback ran once");
        });

        it("a microtask run before a timer's callback whose refresh() of that timer throws doesn't stop the callback", () => {
            let pending: Array<() => void> = [];
            let failNext = false;
            let calls = 0;
            let refreshError: any;

            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failNext) {
                        failNext = false;
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            let theTimer = scheduleTimeout(() => {
                calls++;
            }, 0);

            // Run (by the fallback queue) when the timer's callback is about to be called
            scheduleMicrotask(() => {
                failNext = true;
                try {
                    theTimer.refresh();
                } catch (e) {
                    refreshError = e;
                }
            }, {
                useTimeout: true
            });

            pending[0]();
            assert.equal(refreshError && refreshError.message, "setTimeout failed", "The microtask's refresh() threw");
            assert.equal(calls, 1, "The timer wasn't changed, so its callback was called");
            assert.equal(theTimer.enabled, false, "The timer is not enabled once its callback has run");
        });

        it("throws the error of a microtask which a synchronous setTimeout override runs while it is scheduled", () => {
            let calls = 0;

            // The override runs the callback at once (eg. a test shim), so the queue is run (and the microtask's error
            // is reported, which then throws) while the microtask is being scheduled
            setTimeoutOverrides([
                (function (callback: () => void) {
                    callback();
                    return 0;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            assert.throws(() => scheduleMicrotask(() => {
                calls++;
                throw new Error("microtask failed");
            }, {
                useTimeout: true
            }), Error, "microtask failed");
            assert.equal(calls, 1, "The microtask ran once");
        });

        it("runs the callback of a refresh() whose run request runs the queue at once, and doesn't throw the error of another microtask which that run runs after the callback which the refresh() replaced", () => {
            let pending: Array<() => void> = [];
            let runNow = false;
            let errors: string[] = [];
            let xFailed = false;
            let bFailed = false;
            let calls = 0;
            let refreshError: any;

            // While runNow is set the override runs the callback at once (eg. a test shim), so a microtask's error
            // (which is reported using a timeout) is thrown and stops the run of the queue
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (runNow) {
                        callback();
                        return 0;
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            function _runPending() {
                let due = pending;
                pending = [];
                for (let idx = 0; idx < due.length; idx++) {
                    try {
                        due[idx]();
                    } catch (e) {
                        errors.push(e.message);
                    }
                }
            }

            scheduleMicrotask(() => {
                if (!xFailed) {
                    xFailed = true;
                    throw new Error("X failed");
                }
            }, {
                useTimeout: true
            });

            let theTask = scheduleMicrotask(() => {
                calls++;
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                if (!bFailed) {
                    bFailed = true;
                    throw new Error("B failed");
                }
            }, {
                useTimeout: true
            });

            // The first microtask's error stops the run, so the others are left queued
            runNow = true;
            _runPending();
            assert.deepEqual(errors, ["X failed"], "The run was stopped by the first microtask's error");

            // The refresh() requests the run, which the override runs at once: it passes the callback which the
            // refresh() replaced and then runs the third microtask, whose error (reported by the override, which
            // throws it) is that microtask's own, so it doesn't stop the run or make the refresh() throw
            try {
                theTask.refresh();
            } catch (e) {
                refreshError = e;
            }

            runNow = false;
            assert.equal(refreshError, undefined, "The refresh() didn't throw the other microtask's error");
            assert.equal(calls, 1, "The callback of the refresh() ran in that run");
            assert.equal(theTask.enabled, false, "The callback has run");

            // The next microtask which is queued requests the run, which doesn't run the callback again
            scheduleMicrotask(() => {
                // Nothing to do
            }, {
                useTimeout: true
            });

            _runPending();
            assert.equal(calls, 1, "The callback of the refresh() ran once");
            assert.equal(theTask.enabled, false, "The callback has run");
            assert.deepEqual(errors, ["X failed"], "Only the first run's error was thrown by a pending timeout");
        });

        it("runs a callback whose first start's request runs the queue at once, and doesn't throw the error of another microtask which that run runs before it", () => {
            let events: string[] = [];

            // The override runs the callback at once (eg. a test shim), so the queue is run (and a microtask's error,
            // which is reported with a timeout, is thrown) while a callback is being queued
            setTimeoutOverrides([
                (function (callback: () => void) {
                    callback();
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            assert.throws(() => scheduleMicrotask(() => {
                events.push("A");

                // Queued while the queue is run, so it is left queued when A's error stops the run
                scheduleMicrotask(() => {
                    events.push("C");
                    throw new Error("C failed");
                }, {
                    useTimeout: true
                });

                throw new Error("A failed");
            }, {
                useTimeout: true
            }), Error, "A failed");

            // Queued, and its request resumes the run, which runs C (whose error is its own, so it doesn't stop the run
            // or make this call throw) and then B
            let handler = scheduleMicrotask(() => {
                events.push("B");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["A", "C", "B"], "B ran when the run resumed, after C");
            assert.equal(handler.enabled, false, "B has run");

            scheduleMicrotask(() => {
                events.push("D");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["A", "C", "B", "D"], "D ran");
        });

        it("runs the callback of a refresh() of a pending callback whose request runs the queue at once, and doesn't throw the error of another microtask which that run runs before it", () => {
            let events: string[] = [];
            let handler: ITimerHandler = null as any;

            // The override runs the callback at once (eg. a test shim), so the queue is run (and a microtask's error,
            // which is reported with a timeout, is thrown) while a callback is being queued
            setTimeoutOverrides([
                (function (callback: () => void) {
                    callback();
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            assert.throws(() => scheduleMicrotask(() => {
                handler = scheduleMicrotask(() => {
                    events.push("H");
                }, {
                    useTimeout: true
                });

                scheduleMicrotask(() => {
                    throw new Error("X failed");
                }, {
                    useTimeout: true
                });

                throw new Error("A failed");
            }, {
                useTimeout: true
            }), Error, "A failed");

            // H and X were left queued when A's error stopped the run, the refresh() replaces H and its request resumes
            // the run, which runs X (whose error is its own, so it doesn't stop the run or make the refresh() throw)
            // and then the refreshed H
            handler.refresh();
            assert.deepEqual(events, ["H"], "The callback of the refresh() ran once, after X");
            assert.equal(handler.enabled, false, "The callback has run");

            // So cancel() has nothing to stop
            handler.cancel();
            scheduleMicrotask(() => {
                events.push("D");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["H", "D"], "The callback which the refresh() replaced didn't run");
        });

        it("runs the callback of a refresh() of a callback which has run, when its request runs the queue at once, and doesn't throw the error of another microtask which that run runs before it", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runNow = true;
            let handler: ITimerHandler = null as any;

            // While runNow is set the override runs the callback at once (eg. a test shim), so the queue is run (and a
            // microtask's error, which is reported with a timeout, is thrown) while a callback is being queued
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (runNow) {
                        callback();
                        return 1;
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            assert.throws(() => scheduleMicrotask(() => {
                handler = scheduleMicrotask(() => {
                    events.push("H");
                }, {
                    useTimeout: true
                });

                throw new Error("A failed");
            }, {
                useTimeout: true
            }), Error, "A failed");

            // H was queued during A's run, which A's error stopped, so B's request resumes the run, which runs H and
            // then B, whose error stops it again
            assert.throws(() => scheduleMicrotask(() => {
                events.push("B");

                // Queued during this run, so it is left queued when B's error stops it
                scheduleMicrotask(() => {
                    throw new Error("X failed");
                }, {
                    useTimeout: true
                });

                throw new Error("B failed");
            }, {
                useTimeout: true
            }), Error, "B failed");

            assert.deepEqual(events, ["H", "B"], "H ran, and then B, whose error stopped the run");
            assert.equal(handler.enabled, false, "H has run");

            // The refresh() queues H again and its request resumes the run, which runs X (whose error is its own, so it
            // doesn't stop the run or make the refresh() throw) and then H
            handler.refresh();
            assert.deepEqual(events, ["H", "B", "H"], "The callback of the refresh() ran, after X");
            assert.equal(handler.enabled, false, "The callback has run");

            runNow = false;
            scheduleMicrotask(() => {
                events.push("D");
            }, {
                useTimeout: true
            });

            pending.forEach((callback) => {
                callback();
            });

            assert.deepEqual(events, ["H", "B", "H", "D"], "The callback of the refresh() ran once");
            assert.equal(handler.enabled, false, "The handler isn't enabled");
        });

        it("doesn't throw the error of a microtask which a timer runs before its callback, when a setTimeout runs the timer at once while scheduleTimeout() starts it", () => {
            let events: string[] = [];
            let fail = true;

            // While fail is set the override throws, then it runs the callback at once (eg. a test shim), so a
            // microtask's error (which is reported with a timeout) is thrown by the override
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (fail) {
                        throw new Error("setTimeout failed");
                    }

                    callback();
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            // The queue's timeout can't be started, so the microtask stays queued for the next ts-utils timer
            let handler = scheduleMicrotask(() => {
                events.push("C");
                throw new Error("C failed");
            }, {
                useTimeout: true
            });

            assert.equal(handler.enabled, true, "C is queued");

            // The timer which the override runs at once first runs C, whose error is its own, so scheduleTimeout()
            // doesn't throw it
            fail = false;
            let theTimer = scheduleTimeout(() => {
                events.push("T");
            }, 0);

            assert.deepEqual(events, ["C", "T"], "C ran before the timer's callback");
            assert.equal(handler.enabled, false, "C has run");
            assert.equal(theTimer.enabled, false, "The timer has run");
        });

        it("doesn't throw a microtask's error into a scheduleMicrotask() which a setTimeout override makes while the queue's timeout is started", () => {
            let events: string[] = [];
            let nested = false;
            let nestedError: any;

            // The override first queues another callback (once), and then runs the callback at once (eg. a test shim),
            // so a microtask's error (which is reported with a timeout) is thrown by the override
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (!nested) {
                        nested = true;
                        try {
                            scheduleMicrotask(() => {
                                events.push("X");
                            }, {
                                useTimeout: true
                            });
                        } catch (e) {
                            nestedError = e;
                        }
                    }

                    callback();
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            // Y's start starts the queue's timeout, whose override queues X, and X's request runs the queue at once:
            // Y's error isn't X's, so X's call doesn't throw it and the run continues with X
            let handler = scheduleMicrotask(() => {
                events.push("Y");
                throw new Error("Y failed");
            }, {
                useTimeout: true
            });

            assert.equal(nestedError, undefined, "The override's scheduleMicrotask() didn't throw Y's error");
            assert.deepEqual(events, ["Y", "X"], "Y and then X ran in the run which X's request ran");
            assert.equal(handler.enabled, false, "Y has run");
        });

        it("throws the error of a microtask which a Promise fallback whose then() runs at once runs while it is scheduled", () => {
            let calls = 0;

            // A then() which runs the callback at once (eg. a test shim), so the queue is run while the microtask is
            // being scheduled
            (<any>getGlobal()).Promise = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        callback();
                    }
                })
            };

            // The microtask's error is reported (re-thrown) using a timeout, which this override runs at once
            setTimeoutOverrides([
                (function (callback: () => void) {
                    callback();
                    return 0;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            assert.throws(() => scheduleMicrotask(() => {
                calls++;
                throw new Error("microtask failed");
            }), Error, "microtask failed");
            assert.equal(calls, 1, "The microtask ran once");
        });

        it("doesn't throw the error of a Promise fallback whose then() runs the microtasks at once and then throws", () => {
            let calls = 0;

            (<any>getGlobal()).Promise = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        callback();
                        throw new Error("then failed");
                    }
                })
            };

            // The timeout which is then started for the queue isn't run (the override only returns an id)
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            let handler = scheduleMicrotask(() => {
                calls++;
            });

            assert.equal(calls, 1, "The microtask ran");
            assert.equal(handler.enabled, false, "The microtask has run, so its handler isn't enabled");
        });

        it("restarts the timeout which a Promise fallback whose then() runs the microtasks at once and then throws started, as the queue's first timeout", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the array
            };

            (<any>getGlobal()).Promise = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        callback();
                        throw new Error("then failed");
                    }
                })
            };

            // The timeout which is started for the queue when then() throws stays pending (the queue has already run)
            setTimeoutOverrides([(function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            });

            firstTimeouts[0]();

            // Promise.resolve() throws, and another setTimeout which never calls back is used (eg. a fake clock which
            // is removed without being ticked)
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides([(function () {
                return 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            });

            assert.equal(firstTimeouts.length, 2, "The first timeout was restarted");
            firstTimeouts[1]();
            assert.deepEqual(events, ["m1", "m2"], "The first timeout ran the microtask");
        });

        it("runs the microtasks after the current code (by a timeout) when the Promise fallback throws", (done) => {
            let events: string[] = [];
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            scheduleMicrotask(() => {
                events.push("microtask");
            });

            events.push("after-schedule");
            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["after-schedule", "microtask"], "The microtask didn't run inside scheduleMicrotask()");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("starts one timeout for the microtasks which are queued while the Promise fallback throws", (done) => {
            let timeouts = 0;
            let events: string[] = [];
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides(((callback: () => void, ms: number) => {
                timeouts++;
                return orgSetTimeout(callback, ms);
            }) as any);

            scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            scheduleMicrotask(() => {
                events.push("microtask-3");
            });

            assert.equal(timeouts, 1, "One timeout runs the queue");
            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["microtask-1", "microtask-2", "microtask-3"], "The timeout ran every microtask");
                    assert.equal(timeouts, 1, "No other timeout was started");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("runs the microtasks before a ts-utils timer which is already due when the Promise fallback throws", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides([
                (function (callback: () => void) {
                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleTimeout(() => {
                events.push("timeout");
            }, 0);

            scheduleMicrotask(() => {
                events.push("microtask");
            });

            events.push("after");
            let due = pending;
            pending = [];
            due.forEach((callback) => {
                callback();
            });

            assert.deepEqual(events, ["after", "microtask", "timeout"], "Like a native microtask, it ran before the timer which was due");
        });

        it("doesn't start another timeout for the microtasks once a ts-utils timer which was due ran the earlier ones, when the Promise fallback throws", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides([
                (function (callback: () => void) {
                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleTimeout(() => {
                events.push("timeout");
            }, 0);

            scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            // The timer which is due runs the first microtask, the timeout which was started for it is still pending
            pending[0]();
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            assert.equal(pending.length, 2, "The second microtask didn't start another timeout");
            pending[1]();
            assert.deepEqual(events, ["microtask-1", "timeout", "microtask-2"], "The pending timeout ran the second microtask");
        });

        it("runs the microtasks before a ts-utils timer which is already due when the Promise fallback and the timeout which replaces it both throw", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let failTimeout = false;
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failTimeout) {
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleTimeout(() => {
                events.push("timeout");
            }, 0);

            // Neither the Promise fallback nor the timeout which replaces it can run the queue, so the microtask stays
            // queued
            failTimeout = true;
            scheduleMicrotask(() => {
                events.push("microtask");
            });

            failTimeout = false;
            events.push("after");
            pending[0]();
            assert.deepEqual(events, ["after", "microtask", "timeout"], "Like a native microtask, it ran before the timer which was due");
        });

        it("runs a microtask which a ts-utils timer's callback queues before the next timer which is due, when the Promise fallback throws", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    throw new Error("Promise.resolve failed");
                }
            };

            setTimeoutOverrides([
                (function (callback: () => void) {
                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleTimeout(() => {
                events.push("timeout-1");
                scheduleMicrotask(() => {
                    events.push("microtask-2");
                });
            }, 0);

            scheduleTimeout(() => {
                events.push("timeout-2");
            }, 0);

            scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            let due = pending;
            pending = [];
            due.forEach((callback) => {
                callback();
            });

            assert.deepEqual(events, ["microtask-1", "timeout-1", "microtask-2", "timeout-2"], "Like native microtasks, each ran before the next timer which was due");
        });

        it("starts one timeout for the microtasks of a Promise fallback whose then() runs them at once and then throws", () => {
            let timeouts = 0;
            let calls = 0;
            (<any>getGlobal()).Promise = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        callback();
                        throw new Error("then failed");
                    }
                })
            };

            // The timeouts aren't run (the override only returns an id)
            setTimeoutOverrides([
                (function () {
                    timeouts++;
                    return timeouts;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                calls++;
            });

            scheduleMicrotask(() => {
                calls++;
            });

            scheduleMicrotask(() => {
                calls++;
            });

            assert.equal(calls, 3, "Each microtask ran");
            assert.equal(timeouts, 1, "One timeout was started");
        });

        it("doesn't throw once the microtask is queued when the Promise fallback and the timeout which replaces it both throw, and still runs it", (done) => {
            let failPromise = true;
            let failTimeout = true;
            let firstError: any;
            let firstRan = 0;
            let laterRan = 0;

            (<any>getGlobal()).Promise = {
                resolve: () => {
                    if (failPromise) {
                        failPromise = false;
                        throw new Error("Promise.resolve failed");
                    }

                    return orgPromise.resolve();
                }
            };

            setTimeoutOverrides(((callback: () => void, ms: number) => {
                if (failTimeout) {
                    failTimeout = false;
                    throw new Error("setTimeout failed");
                }

                return orgSetTimeout(callback, ms);
            }) as any);

            try {
                scheduleMicrotask(() => {
                    firstRan++;
                });
            } catch (e) {
                firstError = e;
            }

            assert.equal(firstError, undefined, "The microtask was queued, so failing to request its flush isn't thrown");

            // Both work again, so a later microtask requests a flush
            scheduleMicrotask(() => {
                laterRan++;
            });

            orgSetTimeout(() => {
                try {
                    assert.equal(firstRan, 1, "The first microtask ran (it was queued)");
                    assert.equal(laterRan, 1, "The later microtask ran (the queue wasn't left waiting for a flush which never runs)");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 50);
        });

        it("runs the microtasks which were queued while the Promise fallback threw once it works again, when their timeout never runs", (done) => {
            let events: string[] = [];
            let failPromise = true;
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    if (failPromise) {
                        throw new Error("Promise.resolve failed");
                    }

                    return orgPromise.resolve();
                }
            };

            // The timeout isn't run (eg. a test which stops the timers), the override only returns an id
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            failPromise = false;
            setTimeoutOverrides();
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["microtask-1", "microtask-2"], "The Promise fallback ran both microtasks");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("runs the microtasks which were queued while the Promise fallback threw once it works again, when a fake clock is restored without running their timeout", (done) => {
            let events: string[] = [];
            let failPromise = true;
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    if (failPromise) {
                        throw new Error("Promise.resolve failed");
                    }

                    return orgPromise.resolve();
                }
            };

            let clock = sinon.useFakeTimers();
            try {
                scheduleMicrotask(() => {
                    events.push("microtask-1");
                });
            } finally {
                clock.restore();
            }

            failPromise = false;
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["microtask-1", "microtask-2"], "The Promise fallback ran both microtasks");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("runs a microtask whose Promise fallback request runs a due ts-utils timer which runs the queue, and doesn't throw the error of another microtask which that run runs before it", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let thens: Array<() => void> = [];
            let runDue = false;
            let failTimeout = false;

            // While runDue is set Promise.resolve() first runs the due timers (eg. a fake clock), so a ts-utils timer
            // runs the queue while the Promise fallback requests its run
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    if (runDue) {
                        runDue = false;
                        let due = pending;
                        pending = [];
                        due.forEach((callback) => {
                            callback();
                        });
                    }

                    return {
                        then: (callback: () => void) => {
                            thens.push(callback);
                        }
                    };
                }
            };

            // While failTimeout is set the timeout which reports a microtask's error can't be started, so the error
            // escapes the run of the queue
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failTimeout) {
                        failTimeout = false;
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            // Queued with the timer-backed queue, whose timer is then pending
            scheduleMicrotask(() => {
                events.push("failed");
                throw new Error("microtask failed");
            }, {
                useTimeout: true
            });

            // Promise.resolve() runs the queue's timer, which runs the queue inside this call, and the microtask's error
            // can't be reported, but it isn't this call's microtask, so it isn't thrown and the run continues with
            // microtask-1 (the error is lost, as there is no other way to report it)
            runDue = true;
            failTimeout = true;
            let handler = scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            assert.deepEqual(events, ["failed", "microtask-1"], "The run continued after the other microtask's error");
            assert.equal(handler.enabled, false, "microtask-1 has run");

            // A later microtask uses the run which the Promise fallback requested for microtask-1
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            assert.equal(thens.length, 1, "The Promise fallback's run is still pending");
            thens[0]();
            assert.deepEqual(events, ["failed", "microtask-1", "microtask-2"], "The Promise fallback ran the later microtask");
            assert.equal(pending.length, 0, "No timeout reports the lost error");
        });

        it("requests a run for a later microtask after the Promise fallback throws the error of its own microtask, which a due ts-utils timer that its request runs runs", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let thens: Array<() => void> = [];
            let runDue = false;
            let failTimeout = false;

            // While runDue is set Promise.resolve() first runs the due timers (eg. a fake clock), so a ts-utils timer
            // runs the queue while the Promise fallback requests its run
            (<any>getGlobal()).Promise = {
                resolve: () => {
                    if (runDue) {
                        runDue = false;
                        let due = pending;
                        pending = [];
                        due.forEach((callback) => {
                            callback();
                        });
                    }

                    return {
                        then: (callback: () => void) => {
                            thens.push(callback);
                        }
                    };
                }
            };

            // While failTimeout is set the timeout which reports a microtask's error can't be started, so the error
            // escapes the run of the queue
            setTimeoutOverrides([
                (function (callback: () => void) {
                    if (failTimeout) {
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            // Queued with the timer-backed queue, whose timer is then pending
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            // Promise.resolve() runs the queue's timer, which runs this call's microtask, whose error can't be
            // reported, so it escapes the run and this call throws it (it is the call's own)
            runDue = true;
            failTimeout = true;
            assert.throws(() => scheduleMicrotask(() => {
                events.push("own");
                throw new Error("own failed");
            }), Error, "own failed");

            failTimeout = false;
            assert.deepEqual(events, ["first", "own"], "The due timer ran the microtasks");

            // No run is pending for the Promise fallback (it threw), so a later microtask requests one
            scheduleMicrotask(() => {
                events.push("later");
            });

            assert.equal(thens.length, 1, "The later microtask requested a run");
            thens[0]();
            assert.deepEqual(events, ["first", "own", "later"], "The Promise fallback ran the later microtask");
        });

        it("requests a run for each microtask of a Promise fallback whose then() runs them at once", () => {
            let calls = 0;
            let thens = 0;
            (<any>getGlobal()).Promise = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        thens++;
                        callback();
                    }
                })
            };

            scheduleMicrotask(() => {
                calls++;
            });

            scheduleMicrotask(() => {
                calls++;
            });

            assert.equal(calls, 2, "Each microtask ran");
            assert.equal(thens, 2, "The second microtask requested its own run, as the first one had run");
        });

        it("requests a run from a Promise which is restored after it was removed while a run was pending", () => {
            let events: string[] = [];
            let thens: Array<() => void> = [];
            let promiseLike = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        thens.push(callback);
                    }
                })
            };

            // The timer-backed queue's timeout (used while there is no Promise) isn't run
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            (<any>getGlobal()).Promise = promiseLike;
            scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            // Without a Promise the fallback's pending run is reset
            (<any>getGlobal()).Promise = undefined;
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            (<any>getGlobal()).Promise = promiseLike;
            scheduleMicrotask(() => {
                events.push("microtask-3");
            });

            assert.equal(thens.length, 2, "The restored Promise was asked for a new run");
            thens[1]();
            assert.deepEqual(events, ["microtask-1", "microtask-2", "microtask-3"], "Its run ran every microtask");
        });

        it("requests a run from a Promise which is restored after it was removed while a run was pending, for the refresh() of a handler which was created before", () => {
            let events: string[] = [];
            let thens: Array<() => void> = [];
            let promiseLike = {
                resolve: () => ({
                    then: (callback: () => void) => {
                        thens.push(callback);
                    }
                })
            };

            // The timer-backed queue's timeout (used while there is no Promise) isn't run
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            (<any>getGlobal()).Promise = promiseLike;
            let handler = scheduleMicrotask(() => {
                events.push("microtask-1");
            });

            // Without a Promise the fallback's pending run is reset
            (<any>getGlobal()).Promise = undefined;
            scheduleMicrotask(() => {
                events.push("microtask-2");
            });

            (<any>getGlobal()).Promise = promiseLike;
            handler.refresh();

            assert.equal(thens.length, 2, "The restored Promise was asked for a new run");
            thens[1]();
            assert.deepEqual(events, ["microtask-2", "microtask-1"], "Its run ran every microtask");
        });

        it("uses a fake clock which is installed after the timer-backed queue has run", (done) => {
            let events: string[] = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                let clock = sinon.useFakeTimers();
                try {
                    scheduleMicrotask(() => {
                        events.push("second");
                    }, {
                        useTimeout: true
                    });

                    clock.tick(0);
                    events.push("ticked");
                } finally {
                    clock.restore();
                }

                try {
                    assert.deepEqual(events, ["first", "second", "ticked"], "The fake clock ran the second microtask");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 10);
        });

        it("uses a setTimeoutOverrides() which is set after the timer-backed queue has run", (done) => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                setTimeoutOverrides([
                    (function (callback: () => void) {
                        pending.push(callback);
                        return pending.length;
                    }) as any,
                    function () {
                        // The callbacks which have run are removed from pending
                    }
                ]);

                scheduleMicrotask(() => {
                    events.push("second");
                }, {
                    useTimeout: true
                });

                try {
                    assert.equal(pending.length, 1, "The override started the timeout");
                    pending[0]();
                    assert.deepEqual(events, ["first", "second"], "The override's timeout ran the second microtask");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 10);
        });

        it("runs the microtasks once a fake clock which was installed after the timer-backed queue has run is removed without being ticked", (done) => {
            let events: string[] = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                let clock = sinon.useFakeTimers();
                try {
                    scheduleMicrotask(() => {
                        events.push("second");
                    }, {
                        useTimeout: true
                    });
                } finally {
                    clock.restore();
                }

                scheduleMicrotask(() => {
                    events.push("third");
                }, {
                    useTimeout: true
                });

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(events, ["first", "second", "third"], "The real timers ran the microtasks");
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 20);
            }, 10);
        });

        it("runs the microtasks once a setTimeoutOverrides() which doesn't call back is reset", (done) => {
            let events: string[] = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                setTimeoutOverrides([
                    (function () {
                        // Paused, the callback is never called
                        return 1;
                    }) as any,
                    function () {
                        // Nothing to clear
                    }
                ]);

                scheduleMicrotask(() => {
                    events.push("second");
                }, {
                    useTimeout: true
                });

                setTimeoutOverrides();
                scheduleMicrotask(() => {
                    events.push("third");
                }, {
                    useTimeout: true
                });

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(events, ["first", "second", "third"], "The native setTimeout ran the microtasks");
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 20);
            }, 10);
        });

        it("runs the microtasks once a setTimeoutOverrides() which threw starts their timeout, after a fake clock was removed without being ticked", (done) => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let failTimeout = true;
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                // The queue's timeout is started by the clock, which is then removed without being ticked
                let clock = sinon.useFakeTimers();
                try {
                    scheduleMicrotask(() => {
                        events.push("second");
                    }, {
                        useTimeout: true
                    });
                } finally {
                    clock.restore();
                }

                // The override's first start of the queue's timeout throws (the microtask stays queued), the next one
                // works
                setTimeoutOverrides([
                    (function (callback: () => void) {
                        if (failTimeout) {
                            failTimeout = false;
                            throw new Error("setTimeout failed");
                        }

                        pending.push(callback);
                        return pending.length;
                    }) as any,
                    function () {
                        // The callbacks which have run are removed from pending
                    }
                ]);

                scheduleMicrotask(() => {
                    events.push("third");
                }, {
                    useTimeout: true
                });

                scheduleMicrotask(() => {
                    events.push("fourth");
                }, {
                    useTimeout: true
                });

                try {
                    assert.equal(pending.length, 1, "The override started the queue's timeout");
                    pending[0]();
                    assert.deepEqual(events, ["first", "second", "third", "fourth"], "The override's timeout ran the microtasks");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 10);
        });

        it("runs the microtasks with the timer-backed queue's pending timeout when a fake clock which was installed after it started is removed without being ticked", (done) => {
            let events: string[] = [];

            // The queue's timeout is pending (real timers)
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            // The clock starts its own timeout for the queue, which is removed without being ticked
            let clock = sinon.useFakeTimers();
            try {
                scheduleMicrotask(() => {
                    events.push("second");
                }, {
                    useTimeout: true
                });
            } finally {
                clock.restore();
            }

            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["first", "second"], "The pending real timeout ran both microtasks");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("runs a microtask queued under a fake clock which is removed without being ticked with the real setTimeout, once the timer-backed queue has run", (done) => {
            let events: string[] = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                // The queue's timeout has run (real timers), then the clock starts its own, which is removed without
                // being ticked
                let clock = sinon.useFakeTimers();
                try {
                    scheduleMicrotask(() => {
                        events.push("second");
                    }, {
                        useTimeout: true
                    });
                } finally {
                    clock.restore();
                }

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(events, ["first", "second"], "The real setTimeout ran the microtask");
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 20);
            }, 10);
        });

        it("also starts the timer-backed queue's first timeout while another setTimeout is used, and uses it again once that one is removed", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let otherTimeouts: Array<() => void> = [];
            let firstSetTimeout = function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            };

            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            assert.equal(firstTimeouts.length, 1, "The queue's timeout was started");
            firstTimeouts[0]();

            // Another setTimeout (eg. a fake clock) whose timeout isn't run
            setTimeoutOverrides([(function (callback: () => void) {
                otherTimeouts.push(callback);
                return otherTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(otherTimeouts.length, 1, "The other setTimeout started the queue's timeout");
            assert.equal(firstTimeouts.length, 2, "The first timeout was started as well");

            // Once the other setTimeout is removed, the timeout which is still pending is used (rather than another)
            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(firstTimeouts.length, 2, "No other timeout was started");
            firstTimeouts[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The pending timeout ran the microtasks");
        });

        it("starts the timer-backed queue's timeout once for each batch when a setTimeout override runs it at once", () => {
            let events: string[] = [];
            let calls = 0;
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    callback();
                    return calls;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1", "m2"], "Each microtask ran inside its call");
            assert.equal(calls, 2, "One timeout was started for each batch");
        });

        it("runs a microtask after the current code once a setTimeout override which ran the timer-backed queue's first timeout at once is reset", (done) => {
            let events: string[] = [];
            let calls = 0;
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    callback();
                    return calls;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            setTimeoutOverrides();
            scheduleMicrotask(() => {
                events.push("second");
            }, {
                useTimeout: true
            });

            events.push("after");
            orgSetTimeout(() => {
                try {
                    assert.deepEqual(events, ["first", "after", "second"], "The second microtask ran after the current code");
                    assert.equal(calls, 1, "The override which ran the first timeout at once wasn't used again");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 20);
        });

        it("runs a microtask with the timer-backed queue's first timeout when a setTimeout override which throws is set after the queue ran", (done) => {
            let events: string[] = [];
            scheduleMicrotask(() => {
                events.push("first");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                // The current setTimeout throws (which isn't thrown, as the microtask is queued), the queue's first
                // timeout runs it
                setTimeoutOverrides([
                    (function () {
                        throw new Error("setTimeout failed");
                    }) as any,
                    function () {
                        // Nothing is pending
                    }
                ]);

                scheduleMicrotask(() => {
                    events.push("second");
                }, {
                    useTimeout: true
                });

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(events, ["first", "second"], "The first timeout ran the microtask");
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 20);
            }, 10);
        });

        it("runs a microtask with the timer-backed queue's first timeout on a runtime without a global setTimeout, once the setTimeoutOverrides() which started it is reset", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let theGlobal: any = getGlobal();
            setTimeoutOverrides([
                (function (callback: () => void) {
                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            let globalSetTimeout = theGlobal.setTimeout;
            delete theGlobal.setTimeout;
            try {
                scheduleMicrotask(() => {
                    events.push("first");
                }, {
                    useTimeout: true
                });

                pending[0]();

                // There is no setTimeout to resolve (which isn't thrown, as the microtask is queued), the queue's
                // first timeout is started again
                setTimeoutOverrides();
                scheduleMicrotask(() => {
                    events.push("second");
                }, {
                    useTimeout: true
                });
            } finally {
                theGlobal.setTimeout = globalSetTimeout;
            }

            assert.equal(pending.length, 2, "The first timeout was started again");
            pending[1]();
            assert.deepEqual(events, ["first", "second"], "The first timeout ran the microtasks");
        });

        it("runs a microtask queued under a fake clock which is removed without being ticked with the real setTimeout, when the timer-backed queue's first timeout couldn't be started", (done) => {
            let events: string[] = [];

            // The queue's first timeout can't be started
            setTimeoutOverrides([
                (function () {
                    throw new Error("setTimeout failed");
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            try {
                scheduleMicrotask(() => {
                    events.push("first");
                }, {
                    useTimeout: true
                });
            } catch (e) {
                // Before 0.20.0 the setTimeout's error was thrown, the microtask is still queued
            } finally {
                setTimeoutOverrides();
            }

            // The real setTimeout starts the queue's timeout
            scheduleMicrotask(() => {
                events.push("second");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                // The queue's timeout has run (real timers), then the clock starts its own, which is removed without
                // being ticked
                let clock = sinon.useFakeTimers();
                try {
                    scheduleMicrotask(() => {
                        events.push("third");
                    }, {
                        useTimeout: true
                    });
                } finally {
                    clock.restore();
                }

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(events, ["first", "second", "third"], "The real setTimeout ran the microtask");
                        done();
                    } catch (e) {
                        done(e);
                    }
                }, 20);
            }, 10);
        });

        it("doesn't restart the timer-backed queue's first timeout while it is pending, when another setTimeout runs each batch", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let otherTimeouts: Array<() => void> = [];
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            setTimeoutOverrides([(function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout (eg. a fake clock which is ticked) runs each batch, the first timeout stays pending
            setTimeoutOverrides([(function (callback: () => void) {
                otherTimeouts.push(callback);
                return otherTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            otherTimeouts[0]();
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            otherTimeouts[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The other setTimeout ran each batch");
            assert.equal(otherTimeouts.length, 2, "The other setTimeout started a timeout for each batch");
            assert.equal(firstTimeouts.length, 2, "The first timeout was restarted once, as it is still pending");
        });

        it("doesn't restart the timer-backed queue's first timeout when another setTimeout runs the batch at once", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the array
            };
            let firstSetTimeout = function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            };

            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout which runs its timeouts at once (eg. a test shim), so it completes the batch
            setTimeoutOverrides([(function (callback: () => void) {
                callback();
                return 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1", "m2"], "The other setTimeout ran the batch at once");
            assert.equal(firstTimeouts.length, 1, "The first timeout wasn't restarted, as the batch was completed");

            // The first timeout is used again once its setTimeout is
            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(firstTimeouts.length, 2, "The first timeout was restarted");
            firstTimeouts[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The first timeout ran the microtask");
        });

        it("doesn't restart the timer-backed queue's first timeout when another timer which the current setTimeout runs while the queue's timeout is started runs the queue, and an error stops that run", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let due: Array<() => void> = [];
            let failNext = false;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            // The queue's first timeout, which its setTimeout then leaves pending (eg. a fake clock)
            setTimeoutOverrides([(function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout which first runs the timeouts of its earlier calls (eg. a clock which advances on each
            // call), and which throws once failNext is set
            setTimeoutOverrides([(function (callback: () => void) {
                if (failNext) {
                    failNext = false;
                    throw new Error("setTimeout failed");
                }

                let toRun = due;
                due = [];
                for (let lp = 0; lp < toRun.length; lp++) {
                    toRun[lp]();
                }

                due.push(callback);
                return due.length;
            }) as any, noClearTimeout]);

            // A timer which the next call runs, so it runs the queue (and m1) while the queue's timeout is started
            scheduleTimeout(() => {
                events.push("u1");
            }, 0);

            // m1's error can't be reported (the setTimeout throws), so it stops the run, which is thrown
            assert.throws(() => scheduleMicrotask(() => {
                events.push("m1");
                failNext = true;
                throw new Error("m1 failed");
            }, {
                useTimeout: true
            }), Error, "m1 failed");

            assert.deepEqual(events, ["m0", "m1", "u1"], "The timer ran the queue before its callback");
            assert.equal(firstTimeouts.length, 1, "The first timeout wasn't restarted, as the stopped run took the microtask callback");
        });

        it("runs a callback queued while the current setTimeout throws with the timer-backed queue's first timeout, also after its restart ran it at once", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let runAtOnce = false;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the array
            };

            // The first setTimeout leaves its timeouts pending, until runAtOnce is set (eg. a test shim which is
            // switched to run its timeouts at once)
            setTimeoutOverrides([(function (callback: () => void) {
                if (runAtOnce) {
                    callback();
                    return 1;
                }

                firstTimeouts.push(callback);
                return firstTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout which throws, so only the first timeout can run the microtasks
            runAtOnce = true;
            setTimeoutOverrides([(function () {
                throw new Error("setTimeout failed");
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m0", "m1"], "The first timeout's restart ran m1 at once");
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m0", "m1", "m2"], "The first timeout's restart also ran m2, as no other timeout can");
        });

        it("starts the timer-backed queue's first timeout once for a batch when its setTimeout throws", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let calls = 0;
            let failTimeout = false;
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    if (failTimeout) {
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            pending[0]();

            // The first timeout's setTimeout throws (which isn't thrown, as the microtask is queued)
            failTimeout = true;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(calls, 2, "The setTimeout was called once for the batch");

            failTimeout = false;
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(calls, 3, "The next callback started the first timeout again");
            pending[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The first timeout ran the microtasks");
        });

        it("uses the timer-backed queue's timeout as its first timeout once it stays pending, after its setTimeout threw and then ran it at once", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let calls = 0;

            // The override's first call throws, its second one runs the callback at once, the later ones are pending
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    if (calls === 1) {
                        throw new Error("setTimeout failed");
                    }

                    if (calls === 2) {
                        callback();
                        return 0;
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            try {
                scheduleMicrotask(() => {
                    events.push("m1");
                }, {
                    useTimeout: true
                });
            } catch (e) {
                // Before 0.20.0 the setTimeout's error was thrown, the microtask is still queued
            }

            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            pending[0]();

            // Another setTimeout which never calls back (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([
                (function () {
                    return 1;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m4");
            }, {
                useTimeout: true
            });

            assert.equal(pending.length, 2, "The first timeout was started again");
            pending[1]();
            assert.deepEqual(events, ["m1", "m2", "m3", "m4"], "The first timeout ran the microtasks");
        });

        it("uses the timer-backed queue's timeout as its first timeout once it stays pending, after its setTimeout ran it at once and threw a microtask's error", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runNow = true;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from pending
            };

            // While runNow is set the override runs the callback at once (eg. a test shim), so the microtask's error
            // (which is reported using a timeout) is thrown by the start of the queue's timeout
            setTimeoutOverrides([(function (callback: () => void) {
                if (runNow) {
                    callback();
                    return 0;
                }

                pending.push(callback);
                return pending.length;
            }) as any, noClearTimeout]);
            assert.throws(() => {
                scheduleMicrotask(() => {
                    events.push("m1");
                    throw new Error("m1 failed");
                }, {
                    useTimeout: true
                });
            }, /m1 failed/, "The microtask's error is thrown");

            // The override's timeout now stays pending, so it is the queue's first timeout
            runNow = false;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            pending[0]();

            // Another setTimeout which never calls back (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([(function () {
                return 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(pending.length, 2, "The first timeout was started again");
            pending[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The first timeout ran the microtasks");
        });

        it("uses the timer-backed queue's timeout as its first timeout once it stays pending without an id, after its setTimeout ran it at once and threw a microtask's error", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runNow = true;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from pending
            };

            // While runNow is set the override runs the callback at once (eg. a test shim), so the microtask's error
            // (which is reported using a timeout) is thrown by the start of the queue's timeout
            setTimeoutOverrides([(function (callback: () => void) {
                if (runNow) {
                    callback();
                    return 0;
                }

                // A pending timeout without an id (eg. an override without a return)
                pending.push(callback);
            }) as any, noClearTimeout]);
            assert.throws(() => {
                scheduleMicrotask(() => {
                    events.push("m1");
                    throw new Error("m1 failed");
                }, {
                    useTimeout: true
                });
            }, /m1 failed/, "The microtask's error is thrown");

            // The override's timeout now stays pending, so it is the queue's first timeout
            runNow = false;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            pending[0]();

            // Another setTimeout which never calls back (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([(function () {
                return 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(pending.length, 2, "The first timeout was started again");
            pending[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The first timeout ran the microtasks");
        });

        it("uses the timer-backed queue's timeout as its first timeout once it stays pending without an id, after its setTimeout ran it at once", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let calls = 0;

            // The override's first call runs the callback at once, the later ones leave it pending (without returning
            // an id)
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    if (calls === 1) {
                        callback();
                    } else {
                        pending.push(callback);
                    }
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            pending[0]();

            // Another setTimeout which never calls back (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([
                (function (callback: () => void) {
                    others.push(callback);
                    return others.length;
                }) as any,
                function () {
                    // Nothing is pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(others.length, 1, "The other setTimeout started a timeout");
            assert.equal(pending.length, 2, "The first timeout was restarted");
            pending[1]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The first timeout ran the microtasks");
        });

        it("doesn't use the timer-backed queue's timeout as its first timeout when its restart throws, after its setTimeout ran it at once", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let calls = 0;

            // The override's first call runs the callback at once, its second one throws, the later ones are pending
            setTimeoutOverrides([
                (function (callback: () => void) {
                    calls++;
                    if (calls === 1) {
                        callback();
                        return 0;
                    }

                    if (calls === 2) {
                        throw new Error("setTimeout failed");
                    }

                    pending.push(callback);
                    return pending.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from pending
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            // The restart of the timeout throws, the microtask stays queued
            try {
                scheduleMicrotask(() => {
                    events.push("m2");
                }, {
                    useTimeout: true
                });
            } catch (e) {
                // Before 0.20.0 the setTimeout's error was thrown, the microtask is still queued
            }

            // Another setTimeout, whose timeout stays pending, so it is the queue's first timeout
            setTimeoutOverrides([
                (function (callback: () => void) {
                    others.push(callback);
                    return others.length;
                }) as any,
                function () {
                    // The callbacks which have run are removed from others
                }
            ]);

            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(calls, 2, "The timeout whose restart threw isn't started again as the first timeout");
            assert.equal(others.length, 1, "The other setTimeout started one timeout");
            others[0]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The other timeout ran the microtasks");
        });

        it("doesn't use a setTimeout override which ran the timer-backed queue's timeout at once for each batch as its first timeout", () => {
            let events: string[] = [];
            let calls = 0;
            let others: Array<() => void> = [];
            let noClearTimeout = function () {
                // Nothing is pending
            };

            setTimeoutOverrides([(function (callback: () => void) {
                calls++;
                callback();
                return calls;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            // The restart of the queue's timeout for the second batch is also run at once
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            // Another setTimeout which never calls back by itself (eg. a fake clock)
            setTimeoutOverrides([(function (callback: () => void) {
                others.push(callback);
                return others.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1", "m2"], "The microtask runs after the current code");
            assert.equal(calls, 2, "The override which ran the timeout at once for each batch wasn't used again");
            others[0]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The other setTimeout's timeout ran the microtask");
        });

        it("doesn't use a timeout which a microtask resets (with _resetSharedTimer()) while its restart runs it at once as the timer-backed queue's first timeout", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let runNow = false;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            // The override leaves its timeouts pending, or runs them at once once runNow is set
            setTimeoutOverrides([(function (callback: () => void) {
                if (runNow) {
                    callback();
                } else {
                    pending.push(callback);
                }

                return pending.length + 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            pending[0]();

            // The restart of the queue's timeout runs at once, and the microtask resets the shared timer
            runNow = true;
            scheduleMicrotask(() => {
                events.push("m2");
                _resetSharedTimer();
            }, {
                useTimeout: true
            });

            // Another setTimeout which never calls back by itself (eg. a fake clock)
            setTimeoutOverrides([(function (callback: () => void) {
                others.push(callback);
                return others.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1", "m2"], "The microtask runs after the current code");
            others[0]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The other setTimeout's timeout ran the microtask");
        });

        it("doesn't use a timeout which a microtask resets (with _resetSharedTimer()) while its restart runs it at once as the timer-backed queue's first timeout, while another setTimeout's timeout is the first timeout", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            // The first timeout's setTimeout leaves its timeouts pending
            setTimeoutOverrides([(function (callback: () => void) {
                pending.push(callback);
                return pending.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            pending[0]();

            // Another setTimeout which runs its timeouts at once (eg. a test shim), so the second batch's restart of
            // its timeout runs the microtask which resets the shared timer
            setTimeoutOverrides([(function (callback: () => void) {
                callback();
                return 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            scheduleMicrotask(() => {
                events.push("m3");
                _resetSharedTimer();
            }, {
                useTimeout: true
            });

            // A third setTimeout which never calls back by itself (eg. a fake clock)
            setTimeoutOverrides([(function (callback: () => void) {
                others.push(callback);
                return others.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m4");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1", "m2", "m3"], "The microtask runs after the current code");
            assert.equal(pending.length, 1, "The first timeout wasn't restarted, as the other setTimeout ran the batches at once, nor started again once the reset cleared it");
            others[0]();
            assert.deepEqual(events, ["m1", "m2", "m3", "m4"], "The third setTimeout's timeout ran the microtask");
        });

        it("_resetSharedTimer() clears the timer-backed queue's pending first timeout and the timeout of the current setTimeout", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let cleared: number[] = [];
            let othersCleared: number[] = [];

            // The first timeout's setTimeout, and another one, leave their timeouts pending (eg. fake clocks)
            setTimeoutOverrides([(function (callback: () => void) {
                pending.push(callback);
                return pending.length;
            }) as any, function (id: number) {
                cleared.push(id);
            }]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            pending[0]();
            setTimeoutOverrides([(function (callback: () => void) {
                others.push(callback);
                return 100 + others.length;
            }) as any, function (id: number) {
                othersCleared.push(id);
            }]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(pending.length, 2, "The first timeout was started again");
            assert.equal(others.length, 1, "The other setTimeout started a timeout");
            _resetSharedTimer();
            assert.deepEqual(cleared, [2], "The first timeout was cleared");
            assert.deepEqual(othersCleared, [101], "The other setTimeout's timeout was cleared");
            assert.deepEqual(events, ["m1"], "The second microtask is still queued");
        });

        it("doesn't use the first timeout which a microtask resets (with _resetSharedTimer()) while a nested start restarts it at once as the timer-backed queue's first timeout", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let others: Array<() => void> = [];
            let depth = 0;
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            // The override runs its pending timeouts before it queues the callback, and a nested call (made by a
            // callback which it runs) runs the callback at once
            setTimeoutOverrides([(function (callback: () => void) {
                depth++;
                try {
                    if (depth > 1) {
                        callback();
                    } else {
                        let due = pending;
                        pending = [];
                        for (let lp = 0; lp < due.length; lp++) {
                            due[lp]();
                        }

                        pending.push(callback);
                    }
                } finally {
                    depth--;
                }

                return pending.length + 1;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            pending.shift()();

            // A timeout whose callback switches to another setTimeout (which never calls back by itself, eg. a fake
            // clock) and queues a microtask which resets the shared timer
            scheduleTimeout(() => {
                events.push("t1");
                setTimeoutOverrides([(function (callback: () => void) {
                    others.push(callback);
                    return others.length;
                }) as any, noClearTimeout]);
                scheduleMicrotask(() => {
                    events.push("m2");
                    _resetSharedTimer();
                }, {
                    useTimeout: true
                });
            }, 0);

            // The restart of the queue's first timeout runs t1 first, whose microtask's start restarts the first
            // timeout (its setTimeout runs it at once), and m2 resets the shared timer
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });
            assert.deepEqual(events, ["m0", "m1", "t1", "m2"], "The timeout and the microtasks ran");

            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });
            assert.deepEqual(events, ["m0", "m1", "t1", "m2"], "The microtask runs after the current code");
            others[others.length - 1]();
            assert.deepEqual(events, ["m0", "m1", "t1", "m2", "m3"], "The other setTimeout's timeout ran the microtask");
        });

        it("keeps the timer-backed queue's timeout which stays pending as its first timeout when another callback which its first start runs resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let calls = 0;

            // An override which runs the callbacks of its earlier calls (eg. a clock which advances on each call)
            setTimeoutOverrides([(function (callback: () => void) {
                calls++;
                let due = pending;
                pending = [callback];
                for (let lp = 0; lp < due.length; lp++) {
                    due[lp]();
                }

                return calls;
            }) as any, function () {
                // The callbacks are only run by the override
            }]);

            scheduleTimeout(() => {
                events.push("u1");
                _resetSharedTimer();
            }, 0);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            let before = calls;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(events.indexOf("m2"), -1, "m2 runs after the current code");
            assert.equal(calls - before, 0, "The queue's pending timeout runs m2");
            pending[0]();
            assert.equal(events[events.length - 1], "m2", "m2 ran");
        });

        it("keeps the timer-backed queue's timeout which stays pending as its first timeout when another callback which its restart runs resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let calls = 0;

            // An override which runs the callbacks of its earlier calls (eg. a clock which advances on each call)
            setTimeoutOverrides([(function (callback: () => void) {
                calls++;
                let due = pending;
                pending = [callback];
                for (let lp = 0; lp < due.length; lp++) {
                    due[lp]();
                }

                return calls;
            }) as any, function () {
                // The callbacks are only run by the override
            }]);

            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            pending[0]();
            pending = [];
            scheduleTimeout(() => {
                events.push("u1");
                _resetSharedTimer();
            }, 0);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            let before = calls;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(events.indexOf("m2"), -1, "m2 runs after the current code");
            assert.equal(calls - before, 0, "The queue's pending timeout runs m2");
            pending[0]();
            assert.equal(events[events.length - 1], "m2", "m2 ran");
        });

        it("keeps the timer-backed queue's first timeout which stays pending without an id when another callback which its first start runs resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runDue = true;
            let noClearTimeout = function () {
                // The callbacks are only run by the test
            };

            // An override without a "return" which runs the callbacks of its earlier calls while runDue is set
            setTimeoutOverrides([(function (callback: () => void) {
                let due = runDue ? pending : [];
                runDue && (pending = []);
                for (let lp = 0; lp < due.length; lp++) {
                    due[lp]();
                }

                pending.push(callback);
            }) as any, noClearTimeout]);
            scheduleTimeout(() => {
                events.push("u1");
                _resetSharedTimer();
            }, 0);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });
            runDue = false;

            // Another setTimeout which never runs its timers (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([(function () {
                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            let due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m2", "The first timeout ran m2");
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m3", "The first timeout was restarted for m3 and ran it");
        });

        it("keeps the timer-backed queue's first timeout which stays pending without an id when another callback which its restart runs makes a nested start and then resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runDue = false;
            let noClearTimeout = function () {
                // The callbacks are only run by the test
            };

            // An override without a "return" which runs the callbacks of its earlier calls while runDue is set
            setTimeoutOverrides([(function (callback: () => void) {
                let due = runDue ? pending : [];
                runDue && (pending = []);
                for (let lp = 0; lp < due.length; lp++) {
                    due[lp]();
                }

                pending.push(callback);
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            let due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            // The first timeout's restart runs u1 first, which switches to another setTimeout (which never runs its
            // timers), queues mU (a nested start) and then resets
            scheduleTimeout(() => {
                events.push("u1");
                setTimeoutOverrides([(function () {
                    return {};
                }) as any, noClearTimeout]);
                scheduleMicrotask(() => {
                    events.push("mU");
                }, {
                    useTimeout: true
                });
                _resetSharedTimer();
            }, 0);
            runDue = true;
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });
            runDue = false;

            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m2", "The first timeout ran mU and m2");
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m3", "The first timeout was restarted for m3 and ran it");
        });

        it("keeps the timer-backed queue's first timeout which stays pending when another callback which its restart runs makes a nested start and then resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let runDue = false;
            let noClearTimeout = function () {
                // The callbacks are only run by the test
            };

            // An override which runs the callbacks of its earlier calls while runDue is set
            setTimeoutOverrides([(function (callback: () => void) {
                let due = runDue ? pending : [];
                runDue && (pending = []);
                for (let lp = 0; lp < due.length; lp++) {
                    due[lp]();
                }

                pending.push(callback);
                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            let due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            // The first timeout's restart runs u1 first, which switches to another setTimeout (which never runs its
            // timers), queues mU (a nested start) and then resets
            scheduleTimeout(() => {
                events.push("u1");
                setTimeoutOverrides([(function () {
                    return {};
                }) as any, noClearTimeout]);
                scheduleMicrotask(() => {
                    events.push("mU");
                }, {
                    useTimeout: true
                });
                _resetSharedTimer();
            }, 0);
            runDue = true;
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });
            runDue = false;

            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m2", "The first timeout ran mU and m2");
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            due = pending;
            pending = [];
            for (let lp = 0; lp < due.length; lp++) {
                due[lp]();
            }

            assert.equal(events[events.length - 1], "m3", "The first timeout was restarted for m3 and ran it");
        });

        it("doesn't use the timer-backed queue's timeout as its first timeout when a microtask of the run which its restart makes at once, after a nested start re-armed it, resets the shared timer", () => {
            let events: string[] = [];
            let firstPending: Array<() => void> = [];
            let pending: Array<() => void> = [];
            let depth = 0;
            let runAtOnce = false;
            let queuePre = false;
            let noClearTimeout = function () {
                // The callbacks are only run by the test
            };

            // The queue's first timeout, which then stays pending
            setTimeoutOverrides([(function (callback: () => void) {
                firstPending.push(callback);
                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            firstPending.shift()();

            // An override which (once) queues "pre" before it starts the timeout (a nested start, which its nested
            // call queues), and then runs the callback at once while runAtOnce is set
            setTimeoutOverrides([(function (callback: () => void) {
                depth++;
                try {
                    if (depth === 1 && queuePre) {
                        queuePre = false;
                        scheduleMicrotask(() => {
                            events.push("pre");
                            _resetSharedTimer();
                        }, {
                            useTimeout: true
                        });
                    }

                    if (depth === 1 && runAtOnce) {
                        callback();
                    } else {
                        pending.push(callback);
                    }
                } finally {
                    depth--;
                }

                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            pending.shift()();
            assert.deepEqual(events, ["m0", "m1"], "The override's timeout ran m1");

            // The restart queues "pre" (the nested start re-arms the timeout) and then runs it at once, "pre" resets
            runAtOnce = true;
            queuePre = true;
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m0", "m1", "m2", "pre"], "The restart ran the microtasks at once");

            // Another setTimeout which never runs its timers (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([(function () {
                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(events.indexOf("m3"), -1, "m3 runs after the current code, the timeout which ran at once isn't the first timeout");
        });

        it("doesn't keep the timer-backed queue's first timeout when a microtask of the run which its restart makes at once, after a nested start re-armed it, resets the shared timer", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let depth = 0;
            let runAtOnce = false;
            let noClearTimeout = function () {
                // The callbacks are only run by the test
            };

            // An override which runs the callbacks of its earlier calls first (eg. a clock which advances on each
            // call), and then runs the callback at once while runAtOnce is set
            setTimeoutOverrides([(function (callback: () => void) {
                depth++;
                try {
                    if (depth === 1) {
                        let due = pending;
                        pending = [];
                        for (let lp = 0; lp < due.length; lp++) {
                            due[lp]();
                        }
                    }

                    if (depth === 1 && runAtOnce) {
                        callback();
                    } else {
                        pending.push(callback);
                    }
                } finally {
                    depth--;
                }

                return {};
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m0");
            }, {
                useTimeout: true
            });

            pending.shift()();

            // The first timeout's restart runs u1 first, which switches to another setTimeout (which never runs its
            // timers) and queues mU (a nested start, which re-arms the first timeout), and then runs the first
            // timeout at once, whose run runs mU, which resets
            scheduleTimeout(() => {
                events.push("u1");
                setTimeoutOverrides([(function () {
                    return {};
                }) as any, noClearTimeout]);
                scheduleMicrotask(() => {
                    events.push("mU");
                    _resetSharedTimer();
                }, {
                    useTimeout: true
                });
            }, 0);
            runAtOnce = true;
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m0", "m1", "u1", "mU"], "The restart ran u1 and the microtasks at once");
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(events.indexOf("m2"), -1, "m2 runs after the current code, the first timeout which ran at once isn't kept");
        });

        it("restarts the timer-backed queue's first timeout (rather than starting another) once its setTimeout is used again after it ran", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let otherTimeouts: Array<() => void> = [];
            let firstSetTimeout = function (callback: () => void) {
                firstTimeouts.push(callback);
                return firstTimeouts.length;
            };
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout is used for a batch (the first timeout is also restarted), then both timeouts run
            setTimeoutOverrides([(function (callback: () => void) {
                otherTimeouts.push(callback);
                return otherTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            firstTimeouts[1]();
            otherTimeouts[0]();

            // The first setTimeout is used again, once the first timeout has run
            setTimeoutOverrides([firstSetTimeout as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m3");
            }, {
                useTimeout: true
            });

            assert.equal(firstTimeouts.length, 3, "The first timeout was restarted, no other one was started");
            firstTimeouts[2]();
            assert.deepEqual(events, ["m1", "m2", "m3"], "The timeouts ran the microtasks");
        });

        it("restarts the timer-backed queue's first timeout when its setTimeout doesn't return an id, while another setTimeout is used", () => {
            let events: string[] = [];
            let firstTimeouts: Array<() => void> = [];
            let otherTimeouts: Array<() => void> = [];
            let noClearTimeout = function () {
                // The callbacks which have run are removed from the arrays
            };

            // The first setTimeout starts the timeout but doesn't return an id (eg. a wrapper without a return)
            setTimeoutOverrides([(function (callback: () => void) {
                firstTimeouts.push(callback);
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // Another setTimeout which never calls back (eg. a fake clock which is removed without being ticked)
            setTimeoutOverrides([(function (callback: () => void) {
                otherTimeouts.push(callback);
                return otherTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.equal(otherTimeouts.length, 1, "The other setTimeout started a timeout");
            assert.equal(firstTimeouts.length, 2, "The first timeout was restarted");
            firstTimeouts[1]();
            assert.deepEqual(events, ["m1", "m2"], "The first timeout ran the microtask");
        });

        it("throws the error of a microtask which a synchronous setTimeout ran, when the first timeout's setTimeout then throws", () => {
            let firstTimeouts: Array<() => void> = [];
            let firstCalls = 0;
            let failFirst = false;
            let noClearTimeout = function () {
                // Nothing to clear
            };

            setTimeoutOverrides([(function (callback: () => void) {
                firstCalls++;
                if (failFirst) {
                    throw new Error("first setTimeout failed");
                }

                firstTimeouts.push(callback);
                return firstTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                // Nothing to do
            }, {
                useTimeout: true
            });

            firstTimeouts[0]();

            // A synchronous setTimeout runs the queue at once and reports the microtask's error by throwing it
            setTimeoutOverrides([(function (callback: () => void) {
                callback();
                return 1;
            }) as any, noClearTimeout]);
            failFirst = true;
            assert.throws(() => {
                scheduleMicrotask(() => {
                    throw new Error("microtask failed");
                }, {
                    useTimeout: true
                });
            }, /microtask failed/, "The microtask's error is thrown");
            assert.equal(firstCalls, 1, "The first timeout wasn't restarted");
        });

        it("doesn't use a synchronous setTimeout which catches the error of the run it stopped as the timer-backed queue's first timeout", () => {
            let events: string[] = [];
            let caught: string[] = [];
            let otherTimeouts: Array<() => void> = [];
            let noClearTimeout = function () {
                // Nothing to clear
            };

            // A synchronous setTimeout which catches (eg. logs) the errors of the callbacks which it runs, and a
            // microtask which sets a throwing setTimeout before it throws, so its error report stops the run
            setTimeoutOverrides([(function (callback: () => void) {
                try {
                    callback();
                } catch (e) {
                    caught.push((e as Error).message);
                }

                return 0;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m1");
                setTimeoutOverrides([(function () {
                    throw new Error("setTimeout failed");
                }) as any, noClearTimeout]);
                throw new Error("m1 failed");
            }, {
                useTimeout: true
            });

            assert.deepEqual(caught, ["m1 failed"], "The synchronous setTimeout caught the error of the stopped run (m1's, as its report couldn't be started)");

            // Another setTimeout which never calls back by itself (eg. a fake clock)
            setTimeoutOverrides([(function (callback: () => void) {
                otherTimeouts.push(callback);
                return otherTimeouts.length;
            }) as any, noClearTimeout]);
            scheduleMicrotask(() => {
                events.push("m2");
            }, {
                useTimeout: true
            });

            assert.deepEqual(events, ["m1"], "The microtask runs after the current code");
            otherTimeouts[0]();
            assert.deepEqual(events, ["m1", "m2"], "The other setTimeout's timeout ran the microtask");
        });

        it("runs the microtasks before a ts-utils timer's callback on a runtime without a global setTimeout, whose timers pass their own", () => {
            let events: string[] = [];
            let pending: Array<() => void> = [];
            let theGlobal: any = getGlobal();
            scheduleTimeoutWith((function (callback: () => void) {
                pending.push(callback);
                return pending.length;
            }) as any, () => {
                events.push("timeout");
            }, 10);

            // Without a global setTimeout the timer-backed queue's timeout can't be started (which isn't thrown, as the
            // microtask is queued), so the ts-utils timer runs the microtask
            let globalSetTimeout = theGlobal.setTimeout;
            delete theGlobal.setTimeout;
            try {
                scheduleMicrotask(() => {
                    events.push("microtask");
                }, {
                    useTimeout: true
                });
            } finally {
                theGlobal.setTimeout = globalSetTimeout;
            }

            pending[0]();
            assert.deepEqual(events, ["microtask", "timeout"], "The ts-utils timer ran the microtask before its callback");
        });

        it("a microtask run before a timer's callback which restarts and then cancels that timer stops the callback", () => {
            let clock = sinon.useFakeTimers();
            try {
                let refreshCalls = 0;
                let refreshTimer = scheduleTimeout(() => {
                    refreshCalls++;
                }, 0);

                let enabledCalls = 0;
                let enabledTimer = scheduleTimeout(() => {
                    enabledCalls++;
                }, 0);

                // Run (by the fallback queue) when the timers' callbacks are about to be called
                scheduleMicrotask(() => {
                    refreshTimer.refresh();
                    refreshTimer.cancel();

                    enabledTimer.enabled = false;
                    enabledTimer.enabled = true;
                    enabledTimer.enabled = false;
                }, {
                    useTimeout: true
                });

                clock.tick(0);
                clock.tick(10);

                assert.equal(refreshCalls, 0, "The callback of the timer which was refreshed and then cancelled was not called");
                assert.equal(refreshTimer.enabled, false, "The refreshed and then cancelled timer is not enabled");
                assert.equal(enabledCalls, 0, "The callback of the timer which was enabled again and then disabled was not called");
                assert.equal(enabledTimer.enabled, false, "The enabled and then disabled timer is not enabled");
            } finally {
                clock.restore();
            }
        });

        describe("with a setTimeout override which can run the callback synchronously", () => {
            let runNow: boolean;
            let runPendingFirst: boolean;

            /**
             * Sets a setTimeout override which runs the callback synchronously (before the id is returned) when runNow is
             * set (after running the pending timers when runPendingFirst is also set), and returns a function which runs
             * the pending timers
             */
            function _setSyncOverride() {
                let timers: { [id: number]: () => void } = {};
                let nextId = 1;

                function _runPending() {
                    let due = timers;
                    timers = {};
                    Object.keys(due).forEach((id) => {
                        due[id as any]();
                    });
                }

                runNow = false;
                runPendingFirst = false;
                setTimeoutOverrides([
                    (function (callback: () => void) {
                        let id = nextId++;
                        if (runNow) {
                            runNow = false;
                            if (runPendingFirst) {
                                runPendingFirst = false;
                                _runPending();
                            }

                            callback();
                        } else {
                            timers[id] = callback;
                        }

                        return id;
                    }) as any,
                    function (id: any) {
                        delete timers[id];
                    }
                ]);

                return _runPending;
            }

            it("a microtask which cancels a running timer stops the callback which its refresh() runs synchronously, like a native microtask", () => {
                let runPending = _setSyncOverride();
                let calls = 0;
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 10);

                // Queued, so the fallback queue is run before the next timer's callback
                scheduleMicrotask(() => {
                    theTimer.cancel();
                }, {
                    useTimeout: true
                });

                // The override runs the callback of the new timer synchronously, which first runs the pending microtask
                runNow = true;
                theTimer.refresh();
                assert.equal(calls, 0, "The microtask's cancel() stopped the callback of the timer started by refresh()");
                assert.equal(theTimer.enabled, false, "The timer is not enabled");

                runPending();
                runPending();
                assert.equal(calls, 0, "The callback wasn't called later");
            });

            it("a microtask which cancels the timer stops the callback which its first start runs synchronously, like a native microtask", () => {
                let runPending = _setSyncOverride();
                let calls = 0;
                let theTimer = createTimeout(() => {
                    calls++;
                }, 10);

                // Queued, so the fallback queue is run before the next timer's callback
                scheduleMicrotask(() => {
                    theTimer.cancel();
                }, {
                    useTimeout: true
                });

                // The override runs the callback synchronously, which first runs the pending microtask
                runNow = true;
                theTimer.refresh();
                assert.equal(calls, 0, "The microtask's cancel() stopped the callback of the timer being started");
                assert.equal(theTimer.enabled, false, "The timer is not enabled");

                runPending();
                runPending();
                assert.equal(calls, 0, "The callback wasn't called later");
            });

            it("a microtask which cancels the timer stops the callback which its refresh() runs synchronously after a nested start, like a native microtask", () => {
                let runPending = _setSyncOverride();
                let calls = 0;
                let theTimer = createTimeout(() => {
                    calls++;
                }, 10);

                // Run by the override (before the timer's callback) while the timer is being started, it starts the timer
                // again (a nested start) and queues a microtask which cancels it
                scheduleTimeout(() => {
                    theTimer.refresh();
                    scheduleMicrotask(() => {
                        theTimer.cancel();
                    }, {
                        useTimeout: true
                    });
                }, 10);

                // The override runs the pending timer and then the callback synchronously, which first runs the microtask
                runNow = true;
                runPendingFirst = true;
                theTimer.refresh();
                assert.equal(calls, 0, "The microtask's cancel() stopped the callback of the timer being started");
                assert.equal(theTimer.enabled, false, "The microtask cancelled the timer started by the nested start");

                runPending();
                runPending();
                assert.equal(calls, 0, "The callback wasn't called later");
            });

            it("a microtask which refreshes the timer about to run (whose callback the override runs synchronously) runs the callback once", () => {
                let runPending = _setSyncOverride();
                let calls = 0;
                let theTimer = scheduleTimeout(() => {
                    calls++;
                }, 10);

                // Run (by the fallback queue) when the timer's callback is about to be called, the refresh() runs the
                // callback synchronously, so the fallback queue must not be run again (by that callback)
                scheduleMicrotask(() => {
                    runNow = true;
                    theTimer.refresh();
                }, {
                    useTimeout: true
                });

                runPending();
                runPending();

                assert.equal(calls, 1, "The callback was only called once");
                assert.equal(theTimer.enabled, false, "The timer is not enabled once its callback has run");
            });

            it("a microtask which cancels an interval isn't lost when the setInterval of its refresh() runs the callback synchronously", () => {
                let runPending = _setSyncOverride();
                let theGlobal: any = getGlobal();
                let orgSetInterval = theGlobal.setInterval;
                let orgClearInterval = theGlobal.clearInterval;
                let intervals: { [id: number]: () => void } = {};
                let nextId = 1;
                let runIntervalNow = false;
                let events: string[] = [];
                let enabled = true;
                let runningIntervals = -1;

                // A setInterval which runs the callback synchronously (before the id is returned) when
                // runIntervalNow is set
                theGlobal.setInterval = function (callback: () => void) {
                    let id = nextId++;
                    intervals[id] = callback;
                    if (runIntervalNow) {
                        runIntervalNow = false;
                        callback();
                    }

                    return id;
                };

                theGlobal.clearInterval = function (id: number) {
                    delete intervals[id];
                };

                try {
                    let theInterval: ITimerHandler = scheduleInterval(() => {
                        events.push("interval");
                    }, 10);

                    // Queued, so the fallback queue is run before the next timer's callback
                    scheduleMicrotask(() => {
                        events.push("cancel");
                        theInterval.cancel();
                    }, {
                        useTimeout: true
                    });

                    // The callback of the new interval is called while setInterval is running (so the handler doesn't
                    // have the new interval yet), so the microtask is left to run by the fallback timer
                    runIntervalNow = true;
                    theInterval.refresh();
                    runPending();
                    runPending();

                    enabled = theInterval.enabled;
                    runningIntervals = Object.keys(intervals).length;
                    theInterval.cancel();
                } finally {
                    theGlobal.setInterval = orgSetInterval;
                    theGlobal.clearInterval = orgClearInterval;
                }

                assert.deepEqual(events, ["interval", "cancel"], "The callback was called and then the microtask cancelled the interval");
                assert.equal(enabled, false, "The interval is not enabled");
                assert.equal(runningIntervals, 0, "The interval started by refresh() was cleared");
            });
        });

        it("a timer callback which runs synchronously inside a microtask (eg. a fake clock) doesn't run the queued microtasks again", (done) => {
            let events: string[] = [];
            let timers: Array<() => void> = [];
            let theTimer = scheduleTimeoutWith([
                (function (callback: () => void) {
                    timers.push(callback);
                    return timers.length;
                }) as any,
                function (id: any) {
                    timers[id - 1] = null as any;
                }
            ], () => {
                events.push("timeout");
            }, 10);

            scheduleMicrotask(() => {
                events.push("A");

                // Like a fake clock which is ticked inside a microtask, the timer's callback is run synchronously (and
                // it runs the pending microtasks first, which are already being run)
                timers.forEach((callback) => {
                    callback && callback();
                });
            });

            scheduleMicrotask(() => {
                events.push("B");
            }, {
                useTimeout: true
            });

            orgSetTimeout(() => {
                theTimer.cancel();
                try {
                    assert.deepEqual(events, ["A", "timeout", "B"], "Each task and the timer's callback was only called once");
                    done();
                } catch (e) {
                    done(e);
                }
            }, 30);
        });
    });

    describe("without queueMicrotask and Promise", () => {
        beforeEach(() => {
            setMicroTaskFallbackOptions();
            (<any>getGlobal()).queueMicrotask = null;
            (<any>getGlobal()).Promise = null;
            _clearTaskQueues();
            _resetSharedTimer();
        });

        it("uses scheduleTimeout fallback", (done) => {
            let called = 0;
            let handler = scheduleMicrotask(() => {
                called++;
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            assert.equal(called, 0, "Callback should not be called yet");
            orgSetTimeout(() => {
                assert.equal(called, 1, "Callback should be called once");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
                done();
            }, 10);
        });

        it("cancel prevents scheduleTimeout fallback callback", (done) => {
            let called = 0;
            let handler = scheduleMicrotask(() => {
                called++;
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            handler.cancel();
            assert.equal(handler.enabled, false, "Check that the handler is stopped");
            orgSetTimeout(() => {
                assert.equal(called, 0, "Callback should not be called after cancel");
                done();
            }, 10);
        });

        it("executes multiple microtask batches on different ticks", (done) => {
            let flushedBatches: string[] = [];
            let enabled = false;
            let pendingCallback: (() => void) | undefined;
            let fakeHandler: any;

            function _fail(err: Error) {
                done(err);
            }

            fakeHandler = {
                cancel: () => {
                    enabled = false;
                },
                refresh: () => {
                    enabled = true;
                    orgSetTimeout(() => {
                        pendingCallback && pendingCallback();
                    }, 0);
                    return fakeHandler;
                },
                ref: () => {
                    return fakeHandler;
                },
                unref: () => {
                    return fakeHandler;
                },
                hasRef: () => {
                    return true;
                }
            };

            Object.defineProperty(fakeHandler, "enabled", {
                get: () => enabled,
                set: (value: boolean) => {
                    enabled = value;
                }
            });

            setTimeoutOverrides([
                ((callback: () => void) => {
                    pendingCallback = callback;
                    enabled = true;
                    orgSetTimeout(() => {
                        callback();
                    }, 0);
                    return fakeHandler;
                }) as any,
                () => {
                    enabled = false;
                }
            ]);

            _addMicrotaskQueue(() => {
                flushedBatches.push("batch-1");
            });

            orgSetTimeout(() => {
                _addMicrotaskQueue(() => {
                    flushedBatches.push("batch-2");
                });

                orgSetTimeout(() => {
                    try {
                        assert.deepEqual(flushedBatches, ["batch-1", "batch-2"], "Expected both microtask batches to flush in order");
                        done();
                    } catch (e) {
                        _fail(e as Error);
                    }
                }, 10);
            }, 10);
        });
    });

    describe("internal microtaskQueue helper", () => {
        it("reschedules when pending queueMicrotask implementation changes across queue types", () => {
            let theGlobal: any = getGlobal();
            let firstSchedulerBatches: Array<() => void> = [];
            let secondSchedulerBatches: Array<() => void> = [];
            let events: string[] = [];

            theGlobal.queueMicrotask = (cb: () => void) => {
                firstSchedulerBatches.push(cb);
            };

            let nextTickQueueFn = _getMicrotaskQueueFn(_eTaskQueueType.nextTick);
            assert.isOk(nextTickQueueFn, "Expected nextTick queue helper to be returned");

            nextTickQueueFn(() => {
                events.push("nextTick");
            });

            assert.equal(firstSchedulerBatches.length, 1, "Expected first scheduler to receive one batch callback");

            theGlobal.queueMicrotask = (cb: () => void) => {
                secondSchedulerBatches.push(cb);
            };

            let microtaskQueueFn = _getMicrotaskQueueFn(_eTaskQueueType.microtask);
            assert.isOk(microtaskQueueFn, "Expected microtask queue helper to be returned");

            microtaskQueueFn(() => {
                events.push("microtask");
            });

            assert.equal(secondSchedulerBatches.length, 1, "Expected second scheduler to receive a fresh batch callback");

            secondSchedulerBatches[0]();
            assert.deepEqual(events, ["nextTick", "microtask"], "Expected nextTick queue to flush before microtask queue");

            firstSchedulerBatches[0]();
            assert.deepEqual(events, ["nextTick", "microtask"], "Expected stale first scheduler callback to have no additional effect");
        });

        it("requests a new run after a reset while one is pending, also for a queue function which was returned before it", () => {
            let batches: Array<() => void> = [];
            let events: string[] = [];

            _resetMicrotaskQueueFns();
            (getGlobal() as any).queueMicrotask = (cb: () => void) => {
                batches.push(cb);
            };

            let queueFn = _getMicrotaskQueueFn(_eTaskQueueType.microtask);
            queueFn(() => {
                events.push("microtask-1");
            });
            queueFn(() => {
                events.push("microtask-2");
            });
            assert.equal(batches.length, 1, "One run is pending");

            _resetMicrotaskQueueFns();
            queueFn(() => {
                events.push("microtask-3");
            });
            assert.equal(batches.length, 2, "A new run was requested after the reset");

            _getMicrotaskQueueFn(_eTaskQueueType.microtask)(() => {
                events.push("microtask-4");
            });
            assert.equal(batches.length, 2, "Which is used by a function which is returned after it");

            batches[1]();
            assert.deepEqual(events, ["microtask-1", "microtask-2", "microtask-3", "microtask-4"], "The new run ran every microtask");

            batches[0]();
            assert.equal(events.length, 4, "The first run has nothing to run");
        });

        it("a timer callback which runs synchronously inside a nextTick (eg. a fake clock) doesn't run the microtasks before the nextTicks finish", () => {
            let theGlobal: any = getGlobal();
            let batches: Array<() => void> = [];
            let events: string[] = [];
            let timers: Array<() => void> = [];

            _resetMicrotaskQueueFns();
            theGlobal.queueMicrotask = (cb: () => void) => {
                batches.push(cb);
            };

            let theTimer = scheduleTimeoutWith([
                (function (callback: () => void) {
                    timers.push(callback);
                    return timers.length;
                }) as any,
                function (id: any) {
                    timers[id - 1] = null as any;
                }
            ], () => {
                events.push("timeout");
            }, 10);

            let nextTickQueueFn = _getMicrotaskQueueFn(_eTaskQueueType.nextTick);
            assert.isOk(nextTickQueueFn, "Expected nextTick queue helper to be returned");
            nextTickQueueFn(() => {
                events.push("nextTick-1");

                // A fallback microtask, which a timer's callback runs first
                _addMicrotaskQueue(() => {
                    events.push("microtask");
                });

                // Like a fake clock which is ticked inside the nextTick, the timer's callback is run synchronously
                timers.forEach((callback) => {
                    callback && callback();
                });

                events.push("nextTick-1 end");
            });

            nextTickQueueFn(() => {
                events.push("nextTick-2");
            });

            assert.equal(batches.length, 1, "One (native) microtask flushes the queues");
            batches[0]();
            theTimer.cancel();
            _resetMicrotaskQueueFns();

            assert.deepEqual(events, ["nextTick-1", "timeout", "nextTick-1 end", "nextTick-2", "microtask"], "Like native microtasks the microtask runs after the nextTicks");
        });
    });
});

describe("microtask handler enabled state", () => {
    let orgQueueMicrotask: any;

    beforeEach(() => {
        orgQueueMicrotask = (<any>getGlobal()).queueMicrotask;
        (<any>getGlobal()).queueMicrotask = undefined;
        setBypassLazyCache(true);
    });

    afterEach(() => {
        (<any>getGlobal()).queueMicrotask = orgQueueMicrotask;
        setBypassLazyCache(false);
    });

    it("keeps the task started by a refresh() from the scheduleFn, which then rejects the task it was asked to schedule", () => {
        let queue: Array<() => void> = [];
        let calls = 0;
        let scheduleCalls = 0;
        let handler: any;

        handler = scheduleMicrotask(() => {
            calls++;
        }, {
            scheduleFn: (callback: () => void) => {
                scheduleCalls++;
                if (scheduleCalls === 2) {
                    // Re-entrantly refresh the handler (which schedules a new task), then reject this task
                    handler.refresh();
                    return false;
                }

                queue.push(callback);
                return true;
            }
        });

        handler.refresh();
        assert.equal(handler.enabled, true, "The task started by the nested refresh() is enabled");

        handler.cancel();
        for (let idx = 0; idx < queue.length; idx++) {
            queue[idx]();
        }

        assert.equal(calls, 0, "cancel() stopped the task started by the nested refresh()");
    });

    it("runs the callback once after a refresh() whose scheduleFn queued the task and then threw", () => {
        let queue: Array<() => void> = [];
        let fail = false;
        let calls = 0;
        let thrown: any;

        const handler = scheduleMicrotask(() => {
            calls++;
        }, {
            scheduleFn: (callback: () => void) => {
                queue.push(callback);
                if (fail) {
                    fail = false;
                    throw new Error("scheduleFn failed");
                }
            }
        });

        fail = true;
        try {
            handler.refresh();
        } catch (e) {
            thrown = e;
        }

        assert.equal(thrown && thrown.message, "scheduleFn failed");
        assert.equal(handler.enabled, true, "The first task is still waiting to run");

        // The next refresh() gets a new task id, so the task queued by the failed refresh() doesn't run with it
        handler.refresh();
        assert.equal(queue.length, 3, "Each refresh() queued a task");
        for (let idx = 0; idx < queue.length; idx++) {
            queue[idx]();
        }

        assert.equal(calls, 1, "Only the task of the last refresh() ran the callback");
        assert.equal(handler.enabled, false, "There is nothing left to run");
    });

    it("is not enabled when the scheduleFn rejects the task", () => {
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: () => false
        });

        assert.equal(handler.enabled, false, "The rejected task is not active");
        assert.equal(called, 0, "The callback was not called");
    });

    it("doesn't run the callback of a task which the scheduleFn rejects (returns false) and then calls, as it isn't enabled", () => {
        const queue: Array<() => void> = [];
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                queue.push(cb);
                return false;
            }
        });

        assert.equal(handler.enabled, false, "The rejected task is not active");
        queue[0]();
        assert.equal(called, 0, "The callback was not called");
    });

    it("doesn't run the pending callback or the task of a refresh() which the scheduleFn rejects (returns false), as the handler isn't enabled", () => {
        const queue: Array<() => void> = [];
        let reject = false;
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                queue.push(cb);
                return !reject;
            }
        });

        assert.equal(handler.enabled, true, "The first task is waiting to run");

        // The refresh() replaces the pending task, and the scheduleFn rejects the new one
        reject = true;
        handler.refresh();
        assert.equal(handler.enabled, false, "Nothing is waiting to run");

        queue[0]();
        assert.equal(called, 0, "The task which the refresh() replaced didn't run");

        queue[1]();
        assert.equal(called, 0, "The rejected task didn't run");
    });

    it("is not enabled when the scheduleFn runs the task synchronously", () => {
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                cb();
            }
        });

        assert.equal(called, 1, "The callback was called");
        assert.equal(handler.enabled, false, "The completed task is not active");
    });

    it("is enabled until a queued task has run", () => {
        const queue: Array<() => void> = [];
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                queue.push(cb);
            }
        });

        assert.equal(handler.enabled, true, "The task is waiting to run");
        queue[0]();
        assert.equal(called, 1, "The callback was called");
        assert.equal(handler.enabled, false, "The task has run");
    });

    it("runs the callback when the scheduleFn passes a value to the task (eg. the then() of a Promise resolved with a value)", () => {
        const queue: Array<(value: any) => void> = [];
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
        }, {
            scheduleFn: (cb) => {
                queue.push(cb);
            }
        });

        queue[0]("resolved value");
        assert.equal(called, 1, "The callback was called");
        assert.equal(handler.enabled, false, "The task has run");
    });

    it("a cancel() made by the scheduleFn of a refresh() of a callback which has run stops its callback", () => {
        const queue: Array<() => void> = [];
        let events: string[] = [];
        let cancelIt = false;
        let handler: ITimerHandler;
        handler = scheduleMicrotask(() => {
            events.push("ran");
        }, {
            scheduleFn: (cb) => {
                queue.push(cb);
                if (cancelIt) {
                    handler.cancel();
                }

                return true;
            }
        });

        queue[0]();
        assert.deepEqual(events, ["ran"], "The callback ran");
        assert.equal(handler.enabled, false, "The callback has run");

        cancelIt = true;
        handler.refresh();
        assert.equal(handler.enabled, false, "The handler was cancelled");

        queue[1]();
        assert.deepEqual(events, ["ran"], "The cancelled callback didn't run again");
    });

    it("a cancel() made by the scheduleFn of a refresh() of a callback which has run, which then runs the task, stops its callback", () => {
        const queue: Array<() => void> = [];
        let events: string[] = [];
        let runNow = false;
        let handler: ITimerHandler;
        handler = scheduleMicrotask(() => {
            events.push("ran");
        }, {
            scheduleFn: (cb) => {
                if (runNow) {
                    handler.cancel();
                    cb();
                } else {
                    queue.push(cb);
                }
            }
        });

        queue[0]();
        assert.deepEqual(events, ["ran"], "The callback ran");

        runNow = true;
        handler.refresh();
        assert.deepEqual(events, ["ran"], "The cancelled callback didn't run again");
        assert.equal(handler.enabled, false, "The handler was cancelled");
    });

    it("doesn't run a callback which has run after a refresh() whose scheduleFn refreshes it again, when both queue the task and throw", () => {
        let queue: Array<() => void> = [];
        let fail = false;
        let nested = false;
        let calls = 0;
        let handler: ITimerHandler;

        handler = scheduleMicrotask(() => {
            calls++;
        }, {
            scheduleFn: (callback: () => void) => {
                if (fail && !nested) {
                    // The nested refresh() also queues its task and throws, which this scheduleFn ignores
                    nested = true;
                    try {
                        handler.refresh();
                    } catch (e) {
                        // Ignored
                    }
                }

                queue.push(callback);
                if (fail) {
                    throw new Error("scheduleFn failed");
                }
            }
        });

        queue.shift()();
        assert.equal(calls, 1, "The callback ran");

        fail = true;
        assert.throws(() => handler.refresh(), Error, "scheduleFn failed");
        assert.equal(handler.enabled, false, "The refresh() failed, so the handler isn't enabled");
        assert.equal(queue.length, 2, "Both scheduleFns queued a task");
        for (let idx = 0; idx < queue.length; idx++) {
            queue[idx]();
        }

        assert.equal(calls, 1, "Neither of the tasks of the failed refresh() calls ran the callback");
    });

    it("keeps the pending callback after a refresh() whose scheduleFn refreshes it again, when both throw without queueing", () => {
        let queue: Array<() => void> = [];
        let fail = false;
        let nested = false;
        let calls = 0;
        let handler: ITimerHandler;

        handler = scheduleMicrotask(() => {
            calls++;
        }, {
            scheduleFn: (callback: () => void) => {
                if (fail) {
                    if (!nested) {
                        nested = true;
                        try {
                            handler.refresh();
                        } catch (e) {
                            // Ignored
                        }
                    }

                    throw new Error("scheduleFn failed");
                }

                queue.push(callback);
            }
        });

        fail = true;
        assert.throws(() => handler.refresh(), Error, "scheduleFn failed");
        assert.equal(handler.enabled, true, "The pending callback is kept");
        for (let idx = 0; idx < queue.length; idx++) {
            queue[idx]();
        }

        assert.equal(calls, 1, "The pending callback ran");
        assert.equal(handler.enabled, false, "The callback has run");
    });

    it("stays enabled when a synchronous callback schedules another task", () => {
        const queue: Array<() => void> = [];
        let runNow = false;
        let called = 0;
        const handler = scheduleMicrotask(() => {
            called++;
            if (called === 1) {
                handler.refresh();
            }
        }, {
            scheduleFn: (cb) => {
                if (runNow) {
                    runNow = false;
                    cb();
                } else {
                    queue.push(cb);
                }
            }
        });

        runNow = true;
        handler.refresh();

        assert.equal(called, 1, "The callback was called synchronously");
        assert.equal(handler.enabled, true, "The new task is waiting to run");

        queue[queue.length - 1]();
        assert.equal(called, 2, "The new task ran");
        assert.equal(handler.enabled, false, "There is nothing left to run");
    });
});
