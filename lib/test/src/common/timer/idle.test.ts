/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import * as sinon from "sinon";
import { assert } from "@nevware21/tripwire-chai";
import {
    hasIdleCallback,
    scheduleIdleCallback,
    setDefaultMaxExecutionTime,
    setDefaultIdleTimeout,
    getIdleCallback,
    getCancelIdleCallback
} from "../../../../src/timer/idle";
import { getGlobal } from "../../../../src/helpers/environment";
import { elapsedTime, perfNow } from "../../../../src/helpers/perf";
import { dumpObj } from "../../../../src/helpers/diagnostics";
import { setBypassLazyCache } from "../../../../src/helpers/lazy";

function tryCatch(cb: () => void) {
    try {
        cb();
    } catch(e) {
        // Node Environment
    }
}

describe("idle tests", () => {
    let orgTimeout = setTimeout;
    let orgClearTimeout = clearTimeout;
    let clock: sinon.SinonFakeTimers;
    let theRequestIdleCallback: any = null;

    tryCatch(() => theRequestIdleCallback = requestIdleCallback);

    beforeEach(() => {
        clock = sinon.useFakeTimers();
        setBypassLazyCache(true);
    });

    afterEach(() => {
        clock.restore();
        setBypassLazyCache(false);
    });

    it("hasIdleCallback", () => {
        assert.equal(hasIdleCallback(), !!theRequestIdleCallback, "Check if we have a window instance");
    });

    if (theRequestIdleCallback) {
        it("basic idle with real requestIdleCallback", (done) => {
            let idleCalled = 0;
            let isDone = false;
            let waitTimeout: any;
    
            assert.ok(hasIdleCallback(), "Expected the requestIdleCallback to exist");
            let handler = scheduleIdleCallback((deadline) => {
                idleCalled++;
                assert.equal(deadline.didTimeout, false, "Expected the deadline to not be timedout - " + dumpObj(deadline));
                isDone = true;
                done();
                if (waitTimeout) {
                    orgClearTimeout(waitTimeout);
                }
            });

            assert.equal(handler.enabled, true, "Check that the handler is running");
            assert.equal(idleCalled, 0, "Idle should not have been called yet");
            for (let lp = 0; lp < 99; lp++) {
                clock.tick(1);
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
            }
            clock.tick(1);
            assert.equal(idleCalled, 0, "Idle should not yet have been called");

            waitTimeout = orgTimeout(() => {
                if (!isDone) {
                    assert.equal(idleCalled, 1, "Idle should have been called only once");
                    done();
                }
            }, 1000);

            assert.equal(handler.enabled, false, "Check that the handler is stopped");
        });

        it("cancel idle with real requestIdleCallback", (done) => {
            let idleCalled = 0;
    
            assert.ok(hasIdleCallback(), "Expected the requestIdleCallback to exist");
            let theIdle = scheduleIdleCallback((deadline) => {
                idleCalled++;
                assert.ok(false, "should not have been called");
            });

            assert.equal(theIdle.enabled, true, "Check that the handler is running");
            theIdle.cancel();
            assert.equal(theIdle.enabled, false, "Check that the handler is stopped");

            assert.equal(idleCalled, 0, "Idle should not have been called yet");
            for (let lp = 0; lp < 99; lp++) {
                clock.tick(1);
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
            }
            clock.tick(1);
            assert.equal(idleCalled, 0, "Idle should not have been called");

            orgTimeout(() => {
                assert.equal(idleCalled, 0, "Idle should still not have been called");
                done();
            }, 1000);
        });

        it("cancel and refresh idle with real requestIdleCallback", (done) => {
            let idleCalled = 0;
            let isDone = true;
            let waitTimeout: any;
    
            assert.ok(hasIdleCallback(), "Expected the requestIdleCallback to exist");
            let theIdle = scheduleIdleCallback((deadline) => {
                idleCalled++;
                assert.equal(deadline.didTimeout, false, "Expected the deadline to not be timedout - " + dumpObj(deadline));
                isDone = true;
                done();
                if (waitTimeout) {
                    orgClearTimeout(waitTimeout);
                }
            });

            assert.equal(theIdle.enabled, true, "Check that the handler is running");
            theIdle.cancel();
            assert.equal(theIdle.enabled, false, "Check that the handler is stopped");
    
            assert.equal(idleCalled, 0, "Idle should not have been called yet");
            for (let lp = 0; lp < 99; lp++) {
                clock.tick(1);
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
            }
            clock.tick(1);
            assert.equal(idleCalled, 0, "Idle should still not have been called");

            assert.equal(theIdle.enabled, false, "Check that the handler is stopped");
            theIdle.refresh();
            assert.equal(theIdle.enabled, true, "Check that the handler is running");
            clock.tick(99);
            waitTimeout = orgTimeout(() => {
                if (!isDone) {
                    assert.equal(idleCalled, 0, "Idle should have been called only once");
                    done();
                }
            }, 1000);
        });
    }

    describe("requestIdleCallback which calls the callback synchronously", () => {
        let orgRequestIdleCallback: any;
        let orgCancelIdleCallback: any;

        beforeEach(() => {
            orgRequestIdleCallback = (<any>getGlobal()).requestIdleCallback;
            orgCancelIdleCallback = (<any>getGlobal()).cancelIdleCallback;
        });

        afterEach(() => {
            (<any>getGlobal()).requestIdleCallback = orgRequestIdleCallback;
            (<any>getGlobal()).cancelIdleCallback = orgCancelIdleCallback;
        });

        it("scheduleIdleCallback runs the callback and the handler is not enabled", () => {
            let deadlines: any[] = [];
            let requests = 0;

            // Like a test shim, which calls the callback before returning
            (<any>getGlobal()).requestIdleCallback = (callback: (deadline: any) => void) => {
                requests++;
                callback({
                    didTimeout: false,
                    timeRemaining: () => 10
                });

                return requests;
            };
            (<any>getGlobal()).cancelIdleCallback = () => {
                // no-op
            };

            let theIdleTimer = scheduleIdleCallback((deadline) => {
                deadlines.push(deadline);
            });

            assert.equal(deadlines.length, 1, "The callback was called synchronously");
            assert.equal(deadlines[0].didTimeout, false, "The callback was passed the deadline from requestIdleCallback");
            assert.equal(theIdleTimer.enabled, false, "The handler is not enabled as the callback has already run");

            theIdleTimer.refresh();
            assert.equal(deadlines.length, 2, "The callback was called again by refresh()");
            assert.equal(theIdleTimer.enabled, false, "The handler is still not enabled");
        });
    });

    it("getIdleCallback and getCancelIdleCallback", () => {
        // Test the getIdleCallback function directly
        const requestIdleFn = getIdleCallback();
        assert.equal(!!requestIdleFn, !!theRequestIdleCallback, "getIdleCallback should match environment capabilities");
        
        // Test the getCancelIdleCallback function directly
        const cancelIdleFn = getCancelIdleCallback();
        assert.equal(!!cancelIdleFn, !!theRequestIdleCallback, "getCancelIdleCallback should match environment capabilities");
    });

    describe("a handler whose idle functions are no longer available", () => {
        let names = [ "requestIdleCallback", "cancelIdleCallback" ];
        let gbl: any;
        let orgFns: any;
        let requested: number;
        let cancelled: number[];

        function _refreshCached() {
            setBypassLazyCache(false);
            getIdleCallback(false);
            getCancelIdleCallback(false);
        }

        beforeEach(() => {
            gbl = getGlobal();
            orgFns = {};
            requested = 0;
            cancelled = [];

            names.forEach((name) => {
                if (name in gbl) {
                    orgFns[name] = gbl[name];
                }
            });

            gbl.requestIdleCallback = () => ++requested;
            gbl.cancelIdleCallback = (idleId: number) => {
                cancelled.push(idleId);
            };
        });

        afterEach(() => {
            names.forEach((name) => {
                if (name in orgFns) {
                    gbl[name] = orgFns[name];
                } else {
                    delete gbl[name];
                }
            });

            // Restore the functions of the runtime (the clock may also replace them) before they are cached again
            clock.restore();
            _refreshCached();
        });

        [ true, false ].forEach((bypass) => {
            let desc = bypass ? " while the cache is bypassed" : " after the cached functions were refreshed";

            function _removeFns() {
                gbl.requestIdleCallback = null;
                gbl.cancelIdleCallback = null;
                !bypass && _refreshCached();
                assert.ok(!hasIdleCallback(), "Expected the requestIdleCallback to not exist");
            }

            it("cancel() doesn't throw" + desc, () => {
                let handler = scheduleIdleCallback(() => assert.ok(false, "Should not be called"));
                assert.equal(handler.enabled, true, "The handler is enabled");

                _removeFns();
                handler.cancel();
                assert.equal(handler.enabled, false, "The handler is not enabled");
                assert.deepEqual(cancelled, [], "There was no function to cancel it with");
            });

            it("refresh() doesn't throw and leaves it disabled" + desc, () => {
                let handler = scheduleIdleCallback(() => assert.ok(false, "Should not be called"));

                _removeFns();
                assert.equal(handler.refresh(), handler, "The handler is returned");
                assert.equal(handler.enabled, false, "Nothing was requested, so it is not enabled");
                handler.enabled = true;
                assert.equal(handler.enabled, false, "It still can't be enabled");
                assert.equal(requested, 1, "Only the initial request was made");
            });
        });

        it("refresh() and cancel() use the functions once they are available again", () => {
            let requestFn = gbl.requestIdleCallback;
            let cancelFn = gbl.cancelIdleCallback;
            let handler = scheduleIdleCallback(() => assert.ok(false, "Should not be called"));

            gbl.requestIdleCallback = null;
            gbl.cancelIdleCallback = null;
            handler.refresh();
            assert.equal(handler.enabled, false, "The handler is not enabled");

            gbl.requestIdleCallback = requestFn;
            gbl.cancelIdleCallback = cancelFn;
            handler.refresh();
            assert.equal(handler.enabled, true, "The handler is enabled again");
            assert.equal(requested, 2, "It was requested again");

            handler.refresh();
            assert.deepEqual(cancelled, [2], "A refresh cancels the previous request");
            handler.cancel();
            assert.deepEqual(cancelled, [2, 3], "The last request was cancelled");
            assert.equal(handler.enabled, false, "The handler is not enabled");
        });
    });

    describe("remove requestIdleCallback", () => {

        beforeEach(() => {
            setDefaultMaxExecutionTime(50);
            (<any>getGlobal()).requestIdleCallback = null;
            setBypassLazyCache(true);
        });
    
        afterEach(() => {
            (<any>getGlobal()).requestIdleCallback = theRequestIdleCallback;
            setBypassLazyCache(false);
        });

        describe("Disable performance", () => {
            let orgPerformance = performance;

            beforeEach(() => {
                (<any>getGlobal()).performance = null;
                // Disable lazy caching
                setBypassLazyCache(true);
            });
    
            afterEach(() => {
                (<any>getGlobal()).performance = orgPerformance;
                // Re-enable lazy caching
                setBypassLazyCache(false);
            });
    
            it("basic idle", () => {
                let startTime = perfNow();
                let idleCalled = 0;
                let idleIterations = 0;

                assert.ok(!hasIdleCallback(), "Expected the requestIdleCallback to not exist");
                let handler = scheduleIdleCallback((deadline) => {
                    idleCalled++;
                    assert.equal(deadline.didTimeout, true, "Expected the timeout to have timed out");
                    while (deadline.timeRemaining() > 0) {
                        idleIterations++;
                        clock.tick(1);
                    }
                }, {
                    timeout: 100
                });

                assert.equal(handler.enabled, true, "Check that the handler is running");
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
                for (let lp = 0; lp < 99; lp++) {
                    clock.tick(1);
                    assert.equal(idleCalled, 0, "Idle should not have been called yet");
                }
                assert.equal(elapsedTime(startTime), 99, "Calculated passed time");
                clock.tick(1);
                assert.equal(idleCalled, 1, "Idle should have been called only once");
                assert.equal(idleIterations, 50, "Idle should have been called only once");
                assert.equal(elapsedTime(startTime), 150, "Calculated passed time including the deadline and max execution");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
            });

            it("the deadline's timeRemaining() is never negative, like the native deadline", () => {
                let remaining: number[] = [];

                assert.ok(!hasIdleCallback(), "Expected the requestIdleCallback to not exist");
                scheduleIdleCallback((deadline) => {
                    remaining.push(deadline.timeRemaining());

                    // Use more than the maximum execution time
                    clock.tick(200);
                    remaining.push(deadline.timeRemaining());
                }, {
                    timeout: 10
                });

                clock.tick(10);
                assert.equal(remaining.length, 2, "The callback was called");
                assert.ok(remaining[0] > 0, "Time was remaining at the start: " + remaining[0]);
                assert.equal(remaining[1], 0, "No time remains once it is used up");
            });

            it("set default timeout and execution time", () => {
                let startTime = perfNow();
                let idleCalled = 0;
                let idleIterations = 0;

                assert.ok(!hasIdleCallback(), "Expected the requestIdleCallback to not exist");
                setDefaultIdleTimeout(150);
                setDefaultMaxExecutionTime(42);
                let handler = scheduleIdleCallback((deadline) => {
                    idleCalled++;
                    assert.equal(deadline.didTimeout, true, "Expected the timeout to have timed out");
                    while (deadline.timeRemaining() > 0) {
                        idleIterations++;
                        clock.tick(1);
                    }
                });

                assert.equal(handler.enabled, true, "Check that the handler is running");
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
                for (let lp = 0; lp < 149; lp++) {
                    clock.tick(1);
                    assert.equal(idleCalled, 0, "Idle should not have been called yet");
                }
                assert.equal(elapsedTime(startTime), 149, "Calculated passed time");
                clock.tick(1);
                assert.equal(idleCalled, 1, "Idle should have been called only once");
                assert.equal(idleIterations, 42, "Idle should have been called only once");
                assert.equal(elapsedTime(startTime), 192, "Calculated passed time including the deadline and max execution");
                assert.equal(handler.enabled, false, "Check that the handler is stopped");
            });
        });

        it("cancel idle", () => {
            let idleCalled = 0;
            let theIdle = scheduleIdleCallback(() => {
                idleCalled ++;
            }, {
                timeout: 100
            });
    
            assert.equal(theIdle.enabled, true, "Check that the handler is running");
            assert.equal(idleCalled, 0, "Idle should not have been called yet");
            for (let lp = 0; lp < 99; lp++) {
                clock.tick(1);
                assert.equal(idleCalled, 0, "Idle should not have been called yet");
            }
            theIdle.cancel();
            assert.equal(theIdle.enabled, false, "Check that the handler is stopped");

            clock.tick(1);
            assert.equal(idleCalled, 0, "Idle should not have been called yet");
            clock.tick(1000);
        });
    });

    it("doesn't keep a fake requestIdleCallback once the lazy cache is no longer bypassed (#738)", () => {
        let theGlobal: any = getGlobal();
        let names = ["requestIdleCallback", "cancelIdleCallback"];
        let orgDescs = names.map((name) => Object.getOwnPropertyDescriptor(theGlobal, name));
        let calls: string[] = [];

        function _useIdleCallback(id: number) {
            [() => {
                calls.push("request " + id);
                return id;
            }, (idleId: number) => {
                calls.push("cancel " + idleId + " with " + id);
            }].forEach((fn, idx) => {
                Object.defineProperty(theGlobal, names[idx], { value: fn, configurable: true, enumerable: true, writable: true });
            });
        }

        function _restoreIdleCallback() {
            names.forEach((name, idx) => {
                if (orgDescs[idx]) {
                    Object.defineProperty(theGlobal, name, orgDescs[idx] as PropertyDescriptor);
                } else {
                    delete theGlobal[name];
                }
            });
        }

        function _scheduleAndCancel() {
            scheduleIdleCallback(() => {
                // Never called, it is cancelled
            }).cancel();
        }

        try {
            _useIdleCallback(1);
            _scheduleAndCancel();

            _useIdleCallback(2);
            _scheduleAndCancel();

            // Like a fake clock, which is restored before the bypass is turned off
            _restoreIdleCallback();
            setBypassLazyCache(false);
            _scheduleAndCancel();
        } finally {
            _restoreIdleCallback();
        }

        assert.deepEqual(calls, ["request 1", "cancel 1 with 1", "request 2", "cancel 2 with 2"], "Each fake is only used while the bypass is on");
    });

    describe("setDefaultIdleTimeout tests", () => {
        // Store the original state to restore it later
        let originalRequestIdleCallback: any;

        beforeEach(() => {
            originalRequestIdleCallback = (<any>getGlobal()).requestIdleCallback;
            (<any>getGlobal()).requestIdleCallback = null;
            setBypassLazyCache(true);
        });

        afterEach(() => {
            (<any>getGlobal()).requestIdleCallback = originalRequestIdleCallback;
            setBypassLazyCache(false);
        });

        it("should use the set default timeout when no timeout provided", () => {
            let idleCalled = 0;
            setDefaultIdleTimeout(200); // Setting a different timeout value

            const handler = scheduleIdleCallback((deadline) => {
                idleCalled++;
                assert.equal(deadline.didTimeout, true, "Expected the deadline to be timed out");
            });

            assert.ok(!!handler, "Expected the handler to be created");

            // Should not be called before the timeout period
            clock.tick(199);
            assert.equal(idleCalled, 0, "Callback should not be called before timeout");

            // Should be called exactly at the timeout
            clock.tick(1);
            assert.equal(idleCalled, 1, "Callback should be called after timeout");
        });

        it("should respect the provided timeout over default timeout", () => {
            let idleCalled = 0;
            setDefaultIdleTimeout(500); // Setting default to 500ms

            const handler = scheduleIdleCallback((deadline) => {
                idleCalled++;
                assert.equal(deadline.didTimeout, true, "Expected the deadline to be timed out");
            }, { timeout: 150 }); // But requesting 150ms timeout

            assert.ok(!!handler, "Expected the handler to be created");

            // Should not be called before the provided timeout
            clock.tick(149);
            assert.equal(idleCalled, 0, "Callback should not be called before provided timeout");

            // Should be called at the provided timeout, not the default
            clock.tick(1);
            assert.equal(idleCalled, 1, "Callback should be called after provided timeout");
        });
    });

    describe("fallback implementation refresh tests", () => {
        let originalRequestIdleCallback: any;

        beforeEach(() => {
            originalRequestIdleCallback = (<any>getGlobal()).requestIdleCallback;
            (<any>getGlobal()).requestIdleCallback = null;
            setBypassLazyCache(true);
        });

        afterEach(() => {
            (<any>getGlobal()).requestIdleCallback = originalRequestIdleCallback;
            setBypassLazyCache(false);
        });

        it("should restart the timer when refresh is called", () => {
            let callCount = 0;
            setDefaultIdleTimeout(100);
            
            const handler = scheduleIdleCallback(() => {
                callCount++;
            });

            assert.ok(!!handler, "Expected the handler to be created");
            
            // Advance time to just before the timeout
            clock.tick(90);
            assert.equal(callCount, 0, "Callback should not be called yet");
            
            // Refresh the timer, which should reset the countdown
            handler.refresh();
            
            // Advance time to cover the original timeout
            clock.tick(20);
            assert.equal(callCount, 0, "Callback should not be called yet because timer was refreshed");
            
            // Now advance to the new timeout
            clock.tick(80);
            assert.equal(callCount, 1, "Callback should be called after the new timeout period");
        });

        it("should enable the timer when refresh is called after cancel", () => {
            let callCount = 0;
            setDefaultIdleTimeout(100);
            
            const handler = scheduleIdleCallback(() => {
                callCount++;
            });
            
            // Cancel the timer
            handler.cancel();
            assert.equal(handler.enabled, false, "Timer should be disabled after cancel");
            
            // Advance time - nothing should happen
            clock.tick(150);
            assert.equal(callCount, 0, "Callback should not be called after cancel");
            
            // Refresh the timer, which should re-enable it
            handler.refresh();
            assert.equal(handler.enabled, true, "Timer should be enabled after refresh");
            
            // Advance time to the new timeout
            clock.tick(100);
            assert.equal(callCount, 1, "Callback should be called after refresh and timeout");
        });
    });
});
