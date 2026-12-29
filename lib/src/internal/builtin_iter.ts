/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { fnCall } from "../funcs/funcs";
import { _getGlobalInstFn, getInst } from "../helpers/environment";
import { _globalLazyTestHooks } from "../helpers/lazy";
import { safe } from "../helpers/safe";
import { throwTypeError } from "../helpers/throw";
import { CreateIteratorContext } from "../iterator/create";
import { _objHasOwnProperty } from "../object/has_own";
import { _defineProp, _ePropFlags } from "../object/define";
import { getKnownSymbol } from "../symbol/symbol";
import { WellKnownSymbols } from "../symbol/well_known";
import { ArrProto, UNDEF_VALUE } from "./constants";
import { _getNativeSymbol } from "./native_symbol";
import { _objCreate, _objCreateNull, _objGetPrototypeOf } from "./own_props";

/**
 * @internal
 * @ignore
 * The prototype of the iterators of each kind (by their tag), and the next() of each iterator of the kind (whose get()
 * returns a falsy value for any other value). A test which bypasses the lazy caches (eg. to replace the global Symbol)
 * neither uses nor keeps them.
 */
let _iterKinds: { [tag: string]: { p: any, s: { get(value: any): () => IteratorResult<any>, set(iter: any, next: () => IteratorResult<any>): void } } };

/**
 * @internal
 * @ignore
 * Returns the current (cached) global WeakMap class, or null when it is not available
 */
const _getWeakMapCls = (/*#__PURE__*/_getGlobalInstFn<any>(getInst, ["WeakMap"]));

/**
 * @internal
 * @ignore
 * Creates an iterator like a native iterator of the kind (eg. an Array Iterator), which it moves with the ctx like
 * {@link createIterator}. Like a native iterator it has no own properties (only without WeakMap, eg. IE 9 and 10, it has
 * one which isn't enumerable), and its prototype (shared by the iterators of the kind) has a next() which throws a
 * TypeError for a value which isn't an iterator of the kind, and a Symbol.toStringTag of the tag, which (like the native
 * iterators' properties) are configurable but aren't enumerable. Its prototype's prototype is the native
 * %IteratorPrototype% where there is one (otherwise, eg. an engine which added Symbol.iterator before it, one whose
 * [Symbol.iterator]() returns the iterator). A result is created with its value before its done, like the native one.
 * @param tag - The kind's Symbol.toStringTag, eg. "Array Iterator"
 * @param ctx - The context which moves the iterator, its n() returns true when it is done or sets its v
 * @returns The new iterator
 */
/*#__NO_SIDE_EFFECTS__*/
export function _createBuiltinIter<T>(tag: string, ctx: CreateIteratorContext<T>): IterableIterator<T> {
    let isTest = _globalLazyTestHooks.v.lzy;
    !_iterKinds && (_iterKinds = _objCreateNull());
    let kind = !isTest && _iterKinds[tag];
    let isDone: boolean;

    if (!kind) {
        // An iterator's next() is kept in a WeakMap where there is one, otherwise in a property (not enumerable) of the
        // iterator, which is only read when it is its own (so an object which inherits from an iterator isn't one)
        let WeakMapCls = _getWeakMapCls();
        let stateKey = "_$nw21" + tag;

        // The native %IteratorPrototype%, the prototype of the prototype of the native array iterators. On an engine
        // without it that is Object.prototype, as the prototype of the array iterators has its own [Symbol.iterator](),
        // or on Firefox 43 and 44 an older prototype, whose [Symbol.iterator]() returns another object
        let nativeIterSym = _getNativeSymbol("iterator");
        let iterProto = nativeIterSym && (ArrProto as any)[nativeIterSym] ? _objGetPrototypeOf(_objGetPrototypeOf((ArrProto as any)[nativeIterSym]())) : UNDEF_VALUE;
        if (!iterProto || !iterProto[nativeIterSym] || iterProto[nativeIterSym]() !== iterProto) {
            let iterSym = getKnownSymbol(WellKnownSymbols.iterator);
            iterProto = {};
            iterSym && _defineProp(iterProto, iterSym, function (this: any) {
                return this;
            }, _ePropFlags.Writable | _ePropFlags.Configurable);
        }

        let theKind = kind = {
            p: _objCreate(iterProto),
            s: WeakMapCls ? new WeakMapCls() : {
                get: (value: any) => fnCall(_objHasOwnProperty, value, stateKey) && value[stateKey],
                set: (iter: any, next: () => IteratorResult<any>) => {
                    _defineProp(iter, stateKey, next, _ePropFlags.Configurable);
                }
            }
        };

        !isTest && (_iterKinds[tag] = kind);

        let nextFn = function next(this: any) {
            let step = theKind.s.get(this);
            !step && throwTypeError(tag + ".prototype.next called on incompatible receiver");

            return step();
        };

        // A minifier removes the function's name, so it is defined like the native one's (where it can be changed, as it
        // can't on some engines from before ES2015)
        safe(_defineProp, [nextFn, "name", "next", _ePropFlags.Configurable]);
        _defineProp(kind.p, "next", nextFn, _ePropFlags.Writable | _ePropFlags.Configurable);

        let tagSym = getKnownSymbol(WellKnownSymbols.toStringTag);
        tagSym && _defineProp(kind.p, tagSym, tag, _ePropFlags.Configurable);
    }

    let iter = _objCreate(kind.p);
    kind.s.set(iter, () => {
        if (!isDone) {
            isDone = ctx.n();
        }

        return { value: isDone ? UNDEF_VALUE : ctx.v, done: isDone } as IteratorResult<T>;
    });

    return iter;
}
