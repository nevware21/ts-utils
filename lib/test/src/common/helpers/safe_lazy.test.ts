import { assert } from "@nevware21/tripwire-chai";
import { safeGetLazy, safeGetWritableLazy, safeGetDeferred, safeGetWritableDeferred } from "../../../../src/helpers/safe_lazy";
import { safeGet } from "../../../../src/helpers/safe_get";
import { ICachedValue, ILazyValue } from "../../../../src/helpers/types";

describe("safeGetLazy", () => {
    it("should return the cached value on multiple accesses", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetLazy(() => {
            called++;
            return 42;
        }, 0);

        assert.equal(lazyValue.v, 42);
        assert.equal(lazyValue.v ,42);
        assert.equal(called, 1);
    });

    it("should return the default value if the callback throws", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetLazy(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
    });

    it("should not call the callback until the value is accessed", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetLazy(() => {
            called++;
            return 42;
        }, 0);
        assert.equal(called, 0);
        assert.equal(lazyValue.v, 42);
        assert.equal(called, 1);
        assert.equal(lazyValue.v, 42);
        assert.equal(called, 1);
    });

    it("should return the same instance on multiple accesses", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetLazy(() => {
            called++;
            return 42;
        }, 0);
        const firstAccess = lazyValue.v;
        const secondAccess = lazyValue.v;

        assert.equal(firstAccess, secondAccess);
        assert.equal(called, 1);
    });

    it("should return the default if the callback throws", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetLazy(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
    });
});

describe("safeGetWritableLazy", () => {
    it("should return the cached value on multiple accesses", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            return 42;
        }, 0);

        assert.equal(lazyValue.v, 42);
        assert.equal(lazyValue.v, 42);
        assert.equal(called, 1);
    });

    it("should return the default value if the callback throws", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
    });

    it("should not call the callback until the value is accessed", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            return 42;
        }, 0);

        assert.equal(called, 0);
        assert.equal(lazyValue.v, 42);
        assert.equal(called, 1);
    });

    it("should return the same instance on multiple accesses", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            return 42;
        }, 0);

        const firstAccess = lazyValue.v;
        const secondAccess = lazyValue.v;

        assert.equal(firstAccess, secondAccess);
        assert.equal(called, 1);
    });

    it("should allow changing the cached value", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            return 42;
        }, 0);

        assert.equal(lazyValue.v, 42);
        assert.equal(called, 1);
        lazyValue.v = 100;
        assert.equal(lazyValue.v, 100);
        assert.equal(called, 1);
    });
    
    it("should return the default if the callback throws", () => {
        let called = 0;
        const lazyValue: ILazyValue<number> = safeGetWritableLazy(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
        assert.equal(lazyValue.v, 0);
        assert.equal(called, 1);
    });
});

describe("safeGetDeferred", () => {
    it("should return the cached value on multiple accesses", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetDeferred(() => {
            called++;
            return 42;
        }, 0);

        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should return the default value if the callback throws", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetDeferred(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.strictEqual(cachedValue.v, 0);
        assert.strictEqual(called, 1);
        assert.strictEqual(cachedValue.v, 0);
        assert.strictEqual(called, 1);
    });

    it("should not call the callback until the value is accessed", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetDeferred(() => {
            called++;
            return 42;
        }, 0);
        
        assert.strictEqual(called, 0);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should return the same instance on multiple accesses", () => {
        let called = 0;
        const cachedValue: ICachedValue<object> = safeGetDeferred(() => {
            called++;
            return { value: 42 };
        }, { value: 0 });

        const firstAccess = cachedValue.v;
        const secondAccess = cachedValue.v;

        assert.strictEqual(firstAccess, secondAccess);
        assert.strictEqual(called, 1);
    });

    it("should support passing arguments to the callback", () => {
        let called = 0;
        const cachedValue = safeGetDeferred((a: number, b: number) => {
            called++;
            return a + b;
        }, 0, [20, 22]);

        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should work with JSON serialization", () => {
        const cachedValue = safeGetDeferred(() => {
            return { name: "test", value: 42 };
        }, { name: "default", value: 0 });

        const json = JSON.stringify(cachedValue);
        assert.strictEqual(json, "{\"name\":\"test\",\"value\":42}");
    });
});

describe("safeGetWritableDeferred", () => {
    it("should return the cached value on multiple accesses", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            return 42;
        }, 0);

        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should return the default value if the callback throws", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.strictEqual(cachedValue.v, 0);
        assert.strictEqual(called, 1);
        assert.strictEqual(cachedValue.v, 0);
        assert.strictEqual(called, 1);
    });

    it("should not call the callback until the value is accessed", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            return 42;
        }, 0);
        
        assert.strictEqual(called, 0);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should return the same instance on multiple accesses", () => {
        let called = 0;
        const cachedValue: ICachedValue<object> = safeGetWritableDeferred(() => {
            called++;
            return { value: 42 };
        }, { value: 0 });

        const firstAccess = cachedValue.v;
        const secondAccess = cachedValue.v;

        assert.strictEqual(firstAccess, secondAccess);
        assert.strictEqual(called, 1);
    });

    it("should support passing arguments to the callback", () => {
        let called = 0;
        const cachedValue = safeGetWritableDeferred((a: number, b: number) => {
            called++;
            return a + b;
        }, 0, [20, 22]);

        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
    });

    it("should work with JSON serialization", () => {
        const cachedValue = safeGetWritableDeferred(() => {
            return { name: "test", value: 42 };
        }, { name: "default", value: 0 });

        const json = JSON.stringify(cachedValue);
        assert.strictEqual(json, "{\"name\":\"test\",\"value\":42}");
    });

    it("should allow changing the cached value", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            return 42;
        }, 0);

        assert.strictEqual(cachedValue.v, 42);
        assert.strictEqual(called, 1);
        
        // Change the value - note we need to use a cast since the ICachedValue interface doesn't expose setting
        (cachedValue as any).v = 100;
        assert.strictEqual(cachedValue.v, 100);
        assert.strictEqual(called, 1);
    });
    
    it("should allow changing the cached value before accessing", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            return 42;
        }, 0);

        // Set value before it's accessed
        (cachedValue as any).v = 100;
        assert.strictEqual(called, 0); // Callback should not be called
        assert.strictEqual(cachedValue.v, 100);
        assert.strictEqual(called, 0); // Callback still not called
    });

    it("should allow changing object properties", () => {
        let called = 0;
        const cachedValue: ICachedValue<{a: number, b: number}> = safeGetWritableDeferred(() => {
            called++;
            return { a: 1, b: 2 };
        }, { a: 0, b: 0 });

        assert.deepEqual(cachedValue.v, { a: 1, b: 2 });
        assert.strictEqual(called, 1);
        
        // Change the value
        (cachedValue as any).v = { a: 3, b: 4 };
        assert.deepEqual(cachedValue.v, { a: 3, b: 4 });
        assert.strictEqual(called, 1);
    });
    
    it("should work with changing cached errors", () => {
        let called = 0;
        const cachedValue: ICachedValue<number> = safeGetWritableDeferred(() => {
            called++;
            throw new Error("Test error");
        }, 0);

        assert.strictEqual(cachedValue.v, 0);
        assert.strictEqual(called, 1);
        
        // Set value to override the default error result
        (cachedValue as any).v = 100;
        assert.strictEqual(cachedValue.v, 100);
        assert.strictEqual(called, 1);
    });
});

describe("safeGet with a callback which throws a falsy value", () => {
    it("returns the default value", () => {
        const values = [undefined, null, 0, "", false, NaN];
        for (let lp = 0; lp < values.length; lp++) {
            const thrown = values[lp];
            assert.equal(safeGet(() => {
                throw thrown;
            }, "default"), "default", "throw " + String(thrown));
        }
    });

    it("still returns a falsy result of the callback", () => {
        assert.strictEqual(safeGet(() => 0, 42), 0);
        assert.strictEqual(safeGet((): number => undefined, 42), undefined);
    });

    it("is used by safeGetLazy", () => {
        assert.equal(safeGetLazy(() => {
            throw undefined;
        }, "default").v, "default");
    });
});

describe("safeGet with an inherited e property", () => {
    it("only identifies an error by its own e property", () => {
        const objProto: any = Object.prototype;
        const values = [undefined, null, 0, 1, "error"];
        for (let lp = 0; lp < values.length; lp++) {
            const inherited = values[lp];
            const msg = "Object.prototype.e = " + String(inherited);
            objProto.e = inherited;
            try {
                assert.equal(safeGet(() => 42, 99), 42, msg);
                assert.equal(safeGet((a: number, b: number) => a + b, 0, [5, 10]), 15, msg);
                assert.equal(safeGet((): number => {
                    throw new Error("Test error");
                }, 99), 99, msg);
                assert.equal(safeGet((): number => {
                    throw 0;
                }, 99), 99, msg);
            } finally {
                delete objProto.e;
            }
        }
    });

    it("doesn't cache the default value in the lazy and deferred wrappers", () => {
        const objProto: any = Object.prototype;
        objProto.e = undefined;
        try {
            assert.equal(safeGetLazy(() => 42, 99).v, 42);
            assert.equal(safeGetWritableLazy(() => 42, 99).v, 42);
            assert.equal(safeGetDeferred(() => 42, 99).v, 42);
            assert.equal(safeGetWritableDeferred(() => 42, 99).v, 42);
        } finally {
            delete objProto.e;
        }
    });
});
