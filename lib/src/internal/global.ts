/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { safe } from "../helpers/safe";
import { TimeoutOverrideFuncs } from "../helpers/types";
import { UNDEF_VALUE, UNDEFINED } from "./constants";

const GLOBAL_CONFIG_KEY = "__tsUtils$gblCfg";

declare let globalThis: Window;
declare let global: Window;
declare let self: any;

/**
 * @internal
 * @ignore
 * Internal interface for holding the global polyfill symbols
 */
export interface _GlobalPolySymbols {
    /**
     * The Symbol.for() registry, the symbol of each key
     */
    k: { [key: string ]: symbol },

    /**
     * The key of each symbol in k (by the symbol's registry id), for Symbol.keyFor()
     */
    s: { [sym: symbol ]: string },

    /**
     * The well-known symbols by their name (eg. "iterator" for Symbol.iterator), shared by every copy of this library.
     * They are not in k, as (like the native symbols) Symbol.for("iterator") is not Symbol.iterator and
     * Symbol.keyFor(Symbol.iterator) is undefined, and any name which k used for them is also a valid Symbol.for() key.
     * The registry of an earlier version has none until one is added.
     */
    w?: { [name: string ]: symbol }
}

/**
 * @internal
 * @ignore
 * Internal interface for defining global test hooks
 */
export interface _GlobalTestHooks {
    lzy?: boolean;
}

export interface TsUtilsGlobalConfig extends _GlobalTestHooks {
    gblSym?: _GlobalPolySymbols,
    tmOut?: TimeoutOverrideFuncs,

    /**
     * The Symbol polyfill (a function with `for`, `keyFor` and the well-known symbols, like the global Symbol), which
     * the ES5 polyfills bundle registers on a runtime without Symbol, for the ES2015 and later builds
     */
    sym?: any
}

let _globalCfg: { [key: string ]: any };

/**
 * @internal
 * @ignore
 * Helper to get the current global value
 * @returns
 */
/*#__NO_SIDE_EFFECTS__*/
export function _getGlobalValue(): Window {
    if (typeof globalThis !== UNDEFINED && globalThis) {
        return globalThis;
    }

    if (typeof self !== UNDEFINED && self) {
        return self;
    }

    if (typeof window !== UNDEFINED && window) {
        return window;
    }

    return typeof global !== UNDEFINED ? global : UNDEF_VALUE;
}

/**
 * @internal
 * @ignore
 * Gets/Sets the named value from the global config store, this is used to share configuration across
 * multiple modules. Primarily used for poly symbol and test hooks.
 * @returns The globally registered value.
 */
/*#__NO_SIDE_EFFECTS__*/
export function _getGlobalConfig(): TsUtilsGlobalConfig {
    if (_globalCfg) {
        return _globalCfg;
    }

    let gbl: any = safe(_getGlobalValue).v || {};
    return (_globalCfg = gbl[GLOBAL_CONFIG_KEY] = gbl[GLOBAL_CONFIG_KEY] || {});
}
