/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

// This file is only compiled (never run) by lib/test/typescript-versions-check.js, against the generated
// lib/dist/types/ts-utils.d.ts with each TypeScript version, to check that a consumer can use the exported types.
// So it must only use syntax supported by TypeScript v3.4 (eg. no optional chaining, "import type" or template
// literal types), and should use the exported types which depend on newer TypeScript features.

import {
    arrAt, arrEvery, arrFilter, arrFind, arrFindLast, ArrFlatten, arrFlatten, ArrReduceCallbackFn, arrReverse, arrFlatMap, arrForEach, ArrFlatMapCallbackFn, arrFrom, ArrFromMapFn, arrGroupBy, arrIncludes, arrIndexOfSubset,
    arrLastIndexOfSubset, arrMap, ArrMapCallbackFn, arrReduce, arrSlice, BoundFunction, createCachedValue,
    createCustomError, createEnum, createIterable, createTimeout, createTimeoutWith, DeepPartial, DeepReadonly,
    DeepRequired, deepExtend, fnApply, fnBind, fnCall, getCancelIdleCallback, getDocument, getGlobal,
    getHistory, getIdleCallback, getLazy, getNavigator, getPerformance, getProcess, getProcessNextTick, getQueueMicrotask, getSymbol, getWindow,
    IAsyncIterable, IIdleDeadline, isAsyncIterable, isDefined, isNode, isObject, isPromiseLike, isWebWorker, iterMap, iterToArray, Mutable, NonEmptyArray, objDeepCopy, objDefineProps, objEntries,
    objForEachKey, objForEachKeySafe, forEachOwnKey, forEachOwnKeySafe, iterForOf, objFreeze, objFromEntries, objOmit, objPick, polyArrFlatMap, polyArrFrom, safe, STOP_ITERATION, ReadonlyRecord, scheduleIdleCallback, scheduleInterval,
    scheduleTimeout, scheduleTimeoutWith, strCamelCase, strPadStart, strSlice, TimeoutOverrideFn, ValueOf
} from "@nevware21/ts-utils";

interface ITest {
    name: string;
    count: number;
    nested: {
        values: number[];
        flag?: boolean;
    };
}

// Deep and mapped types
const partial: DeepPartial<ITest> = { nested: { values: [1] } };
const readonlyValue: DeepReadonly<ITest> = { name: "a", count: 1, nested: { values: [1, 2] } };
const required: DeepRequired<ITest> = { name: "a", count: 1, nested: { values: [1], flag: true } };
const mutable: Mutable<Readonly<ITest>> = { name: "a", count: 1, nested: { values: [] } };
mutable.count = 2;
const record: ReadonlyRecord<string, number> = { a: 1 };
const valueOf: ValueOf<{ a: string; b: number }> = "a";
const nonEmpty: NonEmptyArray<number> = [1, 2];
const firstValue: number = readonlyValue.nested.values[0] + required.nested.values[0] + nonEmpty[0] + record["a"];

// The deep types map an array to a readonly array
const requiredValues: ReadonlyArray<number> = required.nested.values;
const partialValues: ReadonlyArray<number> | undefined = partial.nested ? partial.nested.values : undefined;
const test: ITest = { name: "a", count: 1, nested: { values: [1] } };

// Arrays
const subsetIdx: number = arrIndexOfSubset([1, 2, 3], [2, 3]) + arrLastIndexOfSubset("abc", ["b"]);
const mapped: string[] = arrMap([1, 2, 3], (value) => String(value));
const total: number = arrReduce([1, 2, 3], (prev, value) => prev + value, 0);
const grouped: Record<string | number | symbol, number[]> = arrGroupBy([1, 2, 3], (value) => value % 2 ? "odd" : "even");
const sliced: number[] = arrSlice([1, 2, 3], 1);
const slicedStr: string = arrSlice("abc", 1);
const slicedTyped: Uint8Array = arrSlice(new Uint8Array(2), 1);
const fromValues: number[] = arrFrom({ length: 2, 0: 1, 1: 2 }, (value: number) => value * 2);
const hasValue: boolean = arrIncludes([1, 2], 2);

// A callback may leave out the index and the array
const noIdx: number[] = arrMap(["a", "b"], (value) => value.length).concat(
    arrFlatMap(["a", "b"], (value) => [value.length]),
    arrFrom(["a", "b"], (value) => value.length),
    polyArrFlatMap(["a"], (value) => [value.length]),
    polyArrFrom(["a"], (value) => value.length));

// The index and the array are always passed, so a callback can use them without a check
const numbered: string[] = arrMap(["a", "b"], (value, idx) => (idx + 1) + ". " + value);
const typedIdx: number[] = arrMap(["a", "b"], (value, idx: number, theArray: string[]) => idx + theArray.length + value.length);
const flatIdx: number[] = arrFlatMap(["a", "b"], (value, idx: number, theArray: string[]) => [idx + 1, theArray.length + value.length]);
const fromIdx: number[] = arrFrom({ length: 2 }, (value, idx) => idx + 1);
const polyIdx: number[] = polyArrFlatMap(["a"], (value, idx, theArray) => [idx + theArray.length]).concat(polyArrFrom(["a"], (value, idx: number) => idx + 1));

// A callback which declares the index and the array as optional can still be used
const optionalIdx: number[] = arrMap(["a"], (value: string, idx?: number, theArray?: string[]) => (idx || 0) + (theArray ? theArray.length : 0));

// The callback types, with and without the index and the array
const mapCallback: ArrMapCallbackFn<string, number> = (value) => value.length;
const mapIdxCallback: ArrMapCallbackFn<string, number> = (value, idx, theArray) => idx + theArray.length;
const flatMapCallback: ArrFlatMapCallbackFn<string, number> = (value) => [value.length];
const flatMapIdxCallback: ArrFlatMapCallbackFn<string, number> = (value, idx, theArray) => [idx, theArray.length];
const fromCallback: ArrFromMapFn<string, number> = (value) => value.length;
const fromIdxCallback: ArrFromMapFn<string, number> = (value, idx) => idx + 1;
const callbackValues: number[] = arrMap(["a"], mapCallback).concat(
    arrMap(["a"], mapIdxCallback),
    arrFlatMap(["a"], flatMapCallback),
    arrFlatMap(["a"], flatMapIdxCallback),
    arrFrom(["a"], fromCallback),
    arrFrom(["a"], fromIdxCallback));

// Code which calls a callback type itself passes the index and the array
const callbackResults: number[] = [mapCallback("a", 0, ["a"]), mapIdxCallback("a", 0, ["a"]), fromCallback("a", 0), fromIdxCallback("a", 0)];
const flatResults = [flatMapCallback("a", 0, ["a"]), flatMapIdxCallback("a", 0, ["a"])];

// An arrForEach callback which returns nothing or STOP_ITERATION (or -1)
const stopValue: -1 = STOP_ITERATION;
const seen: number[] = [];
arrForEach([1, 2], (value) => {
    seen.push(value);
});
arrForEach([1, 2], (value) => {
    if (value > 1) {
        return STOP_ITERATION;
    }
});
arrForEach([1, 2], (value) => {
    if (value > 1) {
        return -1;
    }

    return;
});
arrForEach([1, 2], (value) => value > 1 ? STOP_ITERATION : undefined);
arrForEach([1, 2], (value, idx, theArray) => idx < theArray.length - 1 ? undefined : STOP_ITERATION);

// An arrForEach callback which returns any other value
const testMap = new Map<string, ITest>();
arrForEach([test], (value) => testMap.set(value.name, value));
arrForEach([1, 2], (value) => value > 1 && testMap.clear());
arrForEach([1, 2], (value) => value);

// An arrForEach callback variable
const forEachStop: (value: number, idx: number, theArray: number[]) => void | typeof STOP_ITERATION = (value) => value > 1 ? STOP_ITERATION : undefined;
const forEachCallback: (value: number, idx: number, theArray: ArrayLike<number>) => void | number = (value) => value > 1 ? -1 : undefined;
arrForEach([1, 2], forEachStop);
arrForEach([1, 2], forEachCallback);

// The other loops which stop on STOP_ITERATION (or -1), with a callback which returns nothing, STOP_ITERATION, -1 or any
// other value
const loopMap = new Map<string, number>();
iterForOf([1, 2], (value) => {
    seen.push(value);
});
iterForOf([1, 2], (value) => {
    if (value > 1) {
        return STOP_ITERATION;
    }
});
iterForOf([1, 2], (value) => value > 1 ? -1 : undefined);
iterForOf(new Set(["a"]), (value) => loopMap.set(value, 1));

// The iterForOf count and iterator are always passed, so a callback can use them without a check, or leave them out
const iterCounts: number[] = [];
const iterSeen: Iterator<string>[] = [];
iterForOf([1, 2], (value, count) => {
    iterCounts.push(value + count);
});
iterForOf(["a"], (value, count, it) => {
    iterCounts.push(count);
    iterSeen.push(it);
});
iterForOf([1, 2], (value: number, count: number) => {
    iterCounts.push(count);
});
iterForOf(new Set(["a"]), (value: string, count: number, it: Iterator<string>) => {
    iterSeen.push(it);
});

// A callback variable whose count and iterator are optional is still accepted
const iterCallback: (value: number, count?: number, it?: Iterator<number>) => void = (value) => {
    iterCounts.push(value);
};
iterForOf([1, 2], iterCallback);
objForEachKey(test, (key) => {
    if (key === "name") {
        return STOP_ITERATION;
    }
});
objForEachKey(test, (key) => loopMap.set(key, 1));
objForEachKeySafe(test, (key) => {
    loopMap.set(key, 1);
});
objForEachKeySafe(test, (key) => key === "name" ? STOP_ITERATION : undefined);
objForEachKeySafe(test, (key) => loopMap.set(key, 1));
forEachOwnKey(test, (key) => {
    if (key === "name") {
        return -1;
    }
});
forEachOwnKey(test, (key) => loopMap.set(String(key), 1));
forEachOwnKeySafe(test, (key) => {
    loopMap.set(String(key), 1);
});
forEachOwnKeySafe(test, (key) => key === "count" ? STOP_ITERATION : undefined);
forEachOwnKeySafe(test, (key) => loopMap.has(String(key)));

// A type which is never for any, so a value whose type is any can't be assigned to it
type NotAny<T> = 0 extends (1 & T) ? never : T;

// arrFind, arrFindLast and arrAt return undefined when there is no element, so their type includes undefined
const names: string[] = ["a", "b"];
const foundName = arrFind(names, (name) => name === "b");
const foundLast = arrFindLast(names, (name) => name === "b");
const atLast = arrAt(names, -1);
const notFound: [typeof foundName, typeof foundLast, typeof atLast] = [undefined, undefined, undefined];
const foundNames: Array<string | undefined> = [foundName, foundLast, atLast];

// A type guard callback narrows the result of arrFilter, arrFind and arrFindLast, any other callback returns the
// element type and both type arguments use the signature of earlier versions
const maybeNames: Array<string | null> = ["a", null];
const onlyNames: string[] = arrFilter(maybeNames, (value): value is string => value !== null);
const firstName: string | undefined = arrFind(maybeNames, (value): value is string => value !== null);
const lastName: string | undefined = arrFindLast(maybeNames, (value): value is string => value !== null);
const otherNames: Array<string | null> = arrFilter(maybeNames, (value) => value !== "b");
const explicitNames: string[] = arrFilter<string, string>(names, (value) => !!value);
const explicitName: string | undefined = arrFind<string, string>(names, (value) => !!value);

// arrEvery narrows the array only with a type guard callback (like the native every), and any other callback or an
// array like object returns a boolean, so where it returns false the array keeps its type (reading length fails for never)
const everyName: string[] = arrEvery(maybeNames, (value): value is string => value !== null) ? maybeNames : [];
const notEveryName: number = !arrEvery(maybeNames, (value): value is string => value !== null) ? maybeNames.length : 0;
const readonlyNames: ReadonlyArray<string | null> = maybeNames;
const everyReadonlyName: ReadonlyArray<string> = arrEvery(readonlyNames, (value): value is string => value !== null) ? readonlyNames : [];
const notEveryValue: number = !arrEvery(names, (value) => value !== "b") ? names.length : 0;
const everyValue = arrEvery(names, (value) => value !== "b");
const notEveryFiltered: string[] = everyValue ? [] : arrFilter(names, (value) => value !== "b");
const everyLike: boolean = arrEvery({ length: 1, 0: "a" }, (value): value is string => !!value);
const everyExplicit: boolean = arrEvery<string, string>(names, (value) => !!value);

// arrReduce returns the type of the initial value (or of the elements), like the native reduce(), and the signature of
// earlier versions is still accepted
const rows = [{ amount: 1 }, { amount: 2 }];
const rowTotal: number = arrReduce(rows, (sum, row) => sum + row.amount, 0);
const joinedNames: string = arrReduce(names, (prev, value) => prev + value);
const longestName: string = arrReduce(names, (prev, value) => value.length > prev.length ? value : prev, "");
const lastLength: number = arrReduce<string, number>(names, (prev, value) => value.length);
const nameReducer: ArrReduceCallbackFn<string, string> = (prev, value) => prev + value;
const reduceOptional = (initialValue?: string): string => arrReduce(names, nameReducer, initialValue);

// arrReverse returns the type of the array
const reversedNames: string[] = arrReverse(arrSlice(names));
const reversedText: string = arrReverse(arrSlice(names)).join(",");
const reversedExplicit = arrReverse<string>(arrSlice(names));

// arrFlatten returns the type of the flattened elements (each result is checked for the level of its type, and that its
// elements aren't the any of earlier versions), an any or null value and the signature of earlier versions return an
// any[], and a depth which isn't a number literal gives the union of the levels
interface ILine {
    amount: number;
}
const lineLists: ILine[][] = [[{ amount: 1 }], [{ amount: 2 }]];
const lines = arrFlatten(lineLists);
const lineList: ILine[] = lines;
const lineType: NotAny<typeof lines[number]> = lines[0];
const flatLine: NotAny<ArrFlatten<ILine[][], 1>> = lines[0];
const deepNumbers = arrFlatten([[[1]], [[2, 3]]] as number[][][], 2);
const deepList: number[] = deepNumbers;
const deepType: NotAny<typeof deepNumbers[number]> = deepNumbers[0];
const oneLevel = arrFlatten([[[1]], [[2, 3]]] as number[][][]);
const oneLevelList: number[][] = oneLevel;
const oneLevelType: NotAny<typeof oneLevel[number]> = oneLevel[0];
const noLevel = arrFlatten([[1], [2]] as number[][], 0);
const noLevelList: number[][] = noLevel;
const noLevelType: NotAny<typeof noLevel[number]> = noLevel[0];
const anyFlat: string[] = arrFlatten(JSON.parse("[]"));
const nullFlat: string[] = arrFlatten(null);
const explicitFlat: string[] = arrFlatten<string>([["a"], ["b"]]);
const infiniteFlat = arrFlatten([[1], [2, [3]]] as Array<Array<number | number[]>>, Infinity);

// true when the two types are the same (and not only assignable), eg. Readonly<{ a: number }> isn't { a: number }
type IsSame<A, B> = (<G>() => G extends A ? 1 : 2) extends (<G>() => G extends B ? 1 : 2) ? true : false;

// objFreeze returns a Readonly<T>, like the native Object.freeze(), so writing a property of the result is an error,
// except that a function and an array (or tuple) keep their own type, so a frozen array can still be used as an array
class FrozenCounter {
    public count = 0;
    public increment(): void {
        this.count++;
    }
}
const frozenSettings = objFreeze({ retries: 3 });
const frozenIsReadonly: IsSame<typeof frozenSettings, Readonly<{ retries: number }>> = true;
const frozenNames = objFreeze(["a", "b"]);
const frozenNamesType: IsSame<typeof frozenNames, string[]> = true;
const frozenTuple: [number, string] = objFreeze([1, "a"] as [number, string]);
const frozenFn = objFreeze((value: string) => value.length);
const frozenFnType: IsSame<typeof frozenFn, (value: string) => number> = true;
const frozenCounter: FrozenCounter = objFreeze(new FrozenCounter());
const frozenCount: number = objFreeze(1);
const frozenNothing: Readonly<ITest> | undefined = objFreeze(test as ITest | undefined);

// isDefined removes undefined (but not null) from the type of the value
function _definedLength(value: string | undefined): number {
    return isDefined(value) ? value.length : 0;
}

function _definedOrNull(value: string | null | undefined): string | null {
    return isDefined(value) ? value : "";
}

// The type may also be specified
function _definedWithType(value: string | undefined, other: unknown): number {
    return (isDefined<string>(value) ? value.length : 0) + (isDefined<string | undefined>(value) ? value.length : 0) +
        (isDefined<string>(other) ? other.length : 0);
}

// isObject narrows to the object types of the value, and to its other types when it isn't an object
function _unknownObject(value: unknown): object | null {
    return isObject(value) ? value : null;
}

function _objectOrString(value: ITest | string): number {
    return isObject(value) ? value.count : value.length;
}

function _objectOrFunction(value: ITest | (() => number)): number {
    return isObject(value) ? value.count : value();
}

function _arrayOrString(value: number[] | string): number {
    return isObject(value) ? value.push(1) : value.charCodeAt(0);
}

function _objectOrNull(value: ITest | null | undefined): number {
    return isObject(value) ? value.count : 0;
}

function _genericObject<T>(value: T, key: keyof T): T[keyof T] | null {
    return isObject(value) ? value[key] : null;
}

// Functions
function add(this: any, a: number, b: number): number {
    return a + b;
}

const bound: (b: number) => number = fnBind(add, null, 1);
const boundType: BoundFunction<typeof add, [number]> = bound;
const called: number = fnCall(add, null, 1, 2) + fnApply(add, null, [1, 2]) + boundType(2);
const lazy = getLazy(() => 42);
const lazyValue: number = lazy.v + createCachedValue(1).v;

// Objects
const picked: Pick<ITest, "name"> = objPick(test, ["name"]);
const omitted: Pick<ITest, Exclude<keyof ITest, "count">> = objOmit(test, ["count"]);
const copied: ITest = objDeepCopy(test);
const extended = deepExtend({ a: 1 }, { b: 2 });
const frozen: ITest = objFreeze(test);
const entries: [string, number][] = objEntries({ a: 1 });
const fromEntries: { [k: string]: number } = objFromEntries([["a", 1]]);
const defined = objDefineProps({}, { value: { v: 1 } });
objForEachKey(test, (key, value) => {
    return key === "name" && value ? -1 : undefined;
});

// Enums and errors
const enumValuesSrc = { Value1: 0, Value2: 1 };
const enumValues = createEnum<typeof enumValuesSrc>(enumValuesSrc);
const enumValue: number = enumValues.Value1;
const MyError = createCustomError("MyError");
const anError: Error = new MyError("message");

// Iterators and async values
const iterable: Iterable<number> = createIterable<number>({
    n: function () {
        return true;
    }
});
const iterValues: string[] = iterToArray(iterMap([1, 2], (value) => String(value)));

function _checkAsync(value: any): number {
    if (isAsyncIterable<number>(value)) {
        const asyncIterable: IAsyncIterable<number> = value;
        return asyncIterable ? 1 : 0;
    }

    return isPromiseLike<number>(value) ? 2 : 0;
}

// Timers and idle callbacks
const timer = scheduleTimeout((a: number, b: string) => {
    return a + b;
}, 10, 1, "a");
timer.cancel();

// The delay is optional
const overrideFn: TimeoutOverrideFn = <A extends any[]>(callback: (...args: A) => void, ms?: number, ...args: A) => ms || 0;
scheduleTimeout(() => {}).cancel();
scheduleTimeoutWith(overrideFn, () => {}).cancel();
scheduleInterval(() => {}).cancel();
createTimeout(() => {}).cancel();
createTimeoutWith(overrideFn, () => {}).cancel();

const idle = scheduleIdleCallback((deadline: IIdleDeadline) => {
    return deadline.timeRemaining() > 0 && !deadline.didTimeout;
}, { timeout: 10 });
idle.cancel();

// The getters of the cached globals have an optional useCached argument, and can still be used as a function without one
const getters: Array<() => any> = [
    getCancelIdleCallback, getDocument, getGlobal, getHistory, getIdleCallback, getNavigator, getPerformance, getProcess, getProcessNextTick,
    getQueueMicrotask, getSymbol, getWindow, isNode, isWebWorker
];
const refreshed: any[] = [
    getCancelIdleCallback(false), getDocument(false), getGlobal(false), getHistory(false), getIdleCallback(false), getNavigator(false),
    getPerformance(false), getProcess(false), getProcessNextTick(false), getQueueMicrotask(false), getSymbol(false), isWebWorker(false)
];
const theWindow: Window = getWindow(false);
const nodeRuntime: boolean = isNode(false);
const lazyWindow: Window = getLazy(getWindow).v;

// safe() accepts a function with any arguments
const safeWindow: Window | undefined = safe(getWindow).v;
const safeRuntime: boolean | undefined = safe(isNode, [false]).v;
const safeLength: number | undefined = safe((value: string) => value.length, ["a"]).v;

// Strings
const strings: string = strCamelCase("hello-darkness") + strPadStart("a", 3, "-") + strSlice("abc") + strSlice("abc", undefined, 2);

export const results = [
    partial, firstValue, requiredValues, partialValues, valueOf, subsetIdx, mapped, total, grouped, sliced, slicedStr, slicedTyped, fromValues,
    hasValue, called, lazyValue, picked, omitted, copied, extended, frozen, entries, fromEntries, defined, enumValue,
    anError, iterable, iterValues, _checkAsync, strings, stopValue, seen, noIdx, numbered, typedIdx, flatIdx, fromIdx, polyIdx, optionalIdx, callbackValues, callbackResults, flatResults,
    _definedLength, _definedOrNull, _definedWithType, _unknownObject, _objectOrString, _objectOrFunction,
    _arrayOrString, _objectOrNull, _genericObject, notFound, foundNames, onlyNames, firstName, lastName, otherNames, explicitNames,
    explicitName, rowTotal, joinedNames, longestName, lastLength, reduceOptional, reversedNames, reversedText, reversedExplicit,
    lineList, lineType, flatLine, deepList, deepType, oneLevelList, oneLevelType, noLevelList, noLevelType, anyFlat, nullFlat, explicitFlat, infiniteFlat,
    frozenIsReadonly, frozenNamesType, frozenTuple, frozenFnType, frozenCounter, frozenCount, frozenNothing,
    getters, refreshed, theWindow, nodeRuntime, lazyWindow, safeWindow, safeRuntime, safeLength
];
