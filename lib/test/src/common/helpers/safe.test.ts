/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2027 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { isWebWorker } from "../../../../src/helpers/environment";
import { safe } from "../../../../src/helpers/safe";
import { safeGet } from "../../../../src/helpers/safe_get";

describe("safe", () => {
    const theError = new Error("failed");

    function _throwError(): any {
        throw theError;
    }

    it("returns only the value when the function returns", () => {
        const result = safe((a: number, b: number) => a + b, [1, 2]);

        assert.deepEqual(Object.keys(result), ["v"]);
        assert.strictEqual(result.v, 3);
    });

    it("returns only the error when the function throws", () => {
        const result = safe(_throwError);

        assert.deepEqual(Object.keys(result), ["e"]);
        assert.strictEqual(result.e, theError);
    });

    it("has the value or error property when it is undefined", () => {
        assert.deepEqual(Object.keys(safe(() => undefined)), ["v"]);
        assert.deepEqual(Object.keys(safe(() => {
            throw undefined;
        })), ["e"]);
    });

    it("passes its this value to the function", () => {
        const theThis = {};

        assert.strictEqual(safe.call(theThis, function (this: any) {
            return this;
        }).v, theThis);
    });

    describe("when Object.prototype has an e and a v property", () => {
        const inherited: { [name: string]: PropertyDescriptor } = {
            "writable": { value: "inherited", writable: true },
            "read only": { value: "inherited", writable: false },
            "accessor": {
                get: () => "inherited",
                set: () => {
                    throw new Error("The inherited setter was called");
                }
            }
        };

        /**
         * Returns the result of the callback while Object.prototype has the properties, which are removed before any
         * assertion (as the assertions also use objects)
         */
        function _withInherited<T>(kind: string, cb: () => T): T {
            const objProto: any = Object.prototype;

            try {
                ["e", "v"].forEach((name) => {
                    const desc = Object.create(null);
                    Object.keys(inherited[kind]).forEach((key) => {
                        desc[key] = (inherited[kind] as any)[key];
                    });
                    desc.configurable = true;
                    Object.defineProperty(objProto, name, desc);
                });

                return cb();
            } finally {
                delete objProto.e;
                delete objProto.v;
            }
        }

        Object.keys(inherited).forEach((kind) => {
            it("doesn't have an error for a function which returns (" + kind + ")", () => {
                const result = _withInherited(kind, () => {
                    const theResult = safe(() => 5);
                    return ["e" in theResult, theResult.e, theResult.v];
                });

                assert.strictEqual(result[0], false, "There is no error property");
                assert.strictEqual(result[1], undefined, "There is no error");
                assert.strictEqual(result[2], 5, "The value is returned");
            });

            it("doesn't have a value for a function which throws (" + kind + ")", () => {
                const result = _withInherited(kind, () => {
                    const theResult = safe(_throwError);
                    return ["v" in theResult, theResult.v, theResult.e];
                });

                assert.strictEqual(result[0], false, "There is no value property");
                assert.strictEqual(result[1], undefined, "There is no value");
                assert.strictEqual(result[2], theError, "The error is returned");
            });

            it("safeGet returns the value or the default value (" + kind + ")", () => {
                const result = _withInherited(kind, () => [safeGet(() => 5, 42), safeGet(_throwError, 42)]);

                assert.strictEqual(result[0], 5);
                assert.strictEqual(result[1], 42);
            });

            it("isWebWorker returns the same result (" + kind + ")", () => {
                // Pass false to check the runtime again, rather than returning the cached result
                const expected = isWebWorker(false);

                try {
                    assert.strictEqual(_withInherited(kind, () => isWebWorker(false)), expected);
                } finally {
                    isWebWorker(false);
                }
            });
        });
    });
});
