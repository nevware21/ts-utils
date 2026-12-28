/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { NULL_VALUE, SYMBOL, SYMBOL_TYPE, UNDEF_VALUE } from "../internal/constants";
import { polyGetKnownSymbol, polyNewSymbol, polySymbolFor, polySymbolKeyFor } from "../polyfills/symbol";
import { WellKnownSymbols, _getWellKnownSymbolMap } from "./well_known";
import { _createIsWithPoly } from "../helpers/base";
import { _getGlobalInstFn, getInst } from "../helpers/environment";
import { _getGlobalConfig } from "../internal/global";

/**
 * @internal
 * @ignore
 * Returns the current (cached) Symbol.for() of the global Symbol
 */
const _getSymbolFor = (/*#__PURE__*/_getGlobalInstFn<typeof Symbol.for>(_getSymbolKey, ["for"]));

/**
 * @internal
 * @ignore
 * Returns the current (cached) Symbol.keyFor() of the global Symbol
 */
const _getSymbolKeyFor = (/*#__PURE__*/_getGlobalInstFn<typeof Symbol.keyFor>(_getSymbolKey, ["keyFor"]));

function _getSymbolKey(key: string): any {
    let gblSym: any = getSymbol();

    return gblSym ? gblSym[key] : UNDEF_VALUE;
}

/**
 * Checks if the type of value is a symbol.
 *
 * @function
 * @group Symbol
 * @param value - Value to be checked.
 * @return True if the value is a symbol, false otherwise.
 */
export const isSymbol: (value: any) => value is symbol = (/*#__PURE__*/_createIsWithPoly<symbol>(SYMBOL_TYPE));

/**
 * Helper to identify whether the runtime support the Symbols either via native or an installed polyfill
 * @group Symbol
 * @returns true if Symbol's are support otherwise false
 */
/*#__NO_SIDE_EFFECTS__*/
export function hasSymbol(): boolean {
    return !!getSymbol();
}

/**
 * If Symbols are supported then attempt to return the named Symbol
 * @function
 * @group Symbol
 * @param useCached - [Optional] When `false` the global `Symbol` is looked up again and replaces the cached one, defaults to
 * returning the cached one (since 0.21.4). {@link symbolFor}, {@link symbolKeyFor} and the iterator functions (eg.
 * {@link isIterable} and {@link iterForOf}) keep using the `Symbol` (or its polyfill) which they used first.
 * @returns The value of the named Symbol (if available)
 */
export const getSymbol = (/*#__PURE__*/_getGlobalInstFn<Symbol>(getInst, [SYMBOL]));

/**
 * If Symbols are supported then get the property of the global Symbol, if Symbol's are
 * not supported and noPoly is true it returns null. Used to access the well known symbols.
 * @group Symbol
 * @param name - The property name to return (if it exists) for Symbol
 * @param noPoly - Flag indicating whether to return a polyfill if symbols are not supported.
 * @returns The value of the property if present
 * @example
 * ```ts
 * // If Symbol is supported in the runtime
 * getKnownSymbol("toStringTag") === Symbol.toStringTag;                // true
 * getKnownSymbol(WellKnownSymbols.toStringTag) === Symbol.toStringTag; // true
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function getKnownSymbol<T = symbol>(name: string | WellKnownSymbols, noPoly?: boolean): T {
    let knownName = _getWellKnownSymbolMap()[name];

    // Get the current lazy symbol or cause it to get initialized
    let sym: any = getSymbol();

    //#if ES_VERSION >= 2015
    // A runtime without Symbol (eg. IE, with this build transpiled to ES5) uses the Symbol polyfill which the full
    // polyfills bundle registered (read for each call, as the bundle can be loaded later), as this build leaves out the
    // polyfill, unless noPoly is set (like the ES5 build)
    sym = sym || (!noPoly && _getGlobalConfig().sym);
    //#endif

    if (sym) {
        return sym[knownName || name];
    }

    //#if ES_VERSION < 2015
    // The polyfill on a runtime without Symbol (ES2015)
    if (!noPoly) {
        return polyGetKnownSymbol(name) as T;
    }
    //#endif

    return UNDEF_VALUE;
}

/**
 * Returns a new unique Symbol value. If noPoly is true and symbols are not supported
 * then this will return null.
 * @group Symbol
 * @param description - Description of the new Symbol object.
 * @param noPoly - Flag indicating whether to return a polyfil if symbols are not supported.
 * @returns The new symbol
 */
/*#__NO_SIDE_EFFECTS__*/
export function newSymbol(description?: string | number, noPoly?: boolean): symbol {
    // Get the current lazy symbol or cause it to get initialized
    let sym: any = getSymbol();

    //#if ES_VERSION >= 2015
    // A runtime without Symbol (eg. IE, with this build transpiled to ES5) uses the Symbol polyfill which the full
    // polyfills bundle registered (read for each call, as the bundle can be loaded later), as this build leaves out the
    // polyfill, unless noPoly is set (like the ES5 build)
    sym = sym || (!noPoly && _getGlobalConfig().sym);
    //#endif

    if (sym) {
        return sym(description);
    }

    //#if ES_VERSION < 2015
    // The polyfill on a runtime without Symbol (ES2015)
    if (!noPoly) {
        return polyNewSymbol(description);
    }
    //#endif

    return NULL_VALUE;
}

/**
 * Returns a Symbol object from the global symbol registry matching the given key if found.
 * Otherwise, returns a new symbol with this key. This will always return a polyfill if symbols
 * are not supported.
 * @group Symbol
 * @param key - key to search for.
 */
/*#__NO_SIDE_EFFECTS__*/
export function symbolFor(key: string): symbol {
    return (_getSymbolFor()
        //#if ES_VERSION < 2015
        // The polyfill on a runtime without Symbol (ES2015)
        || polySymbolFor
        //#endif
        //#if ES_VERSION >= 2015
        // A runtime without Symbol (eg. IE, with this build transpiled to ES5) uses the Symbol polyfill which the full
        // polyfills bundle registered (read for each call, as the bundle can be loaded later)
        || _getGlobalConfig().sym["for"]
        //#endif
    )(key);
}

/**
 * Returns a key from the global symbol registry matching the given Symbol if found.
 * Otherwise, returns a undefined. This will always attempt to lookup the polyfill
 * implementation if symbols are not supported
 * @group Symbol
 * @param sym - Symbol to find the key for.
 */
/*#__NO_SIDE_EFFECTS__*/
export function symbolKeyFor(sym: symbol): string | undefined {
    return (_getSymbolKeyFor()
        //#if ES_VERSION < 2015
        // The polyfill on a runtime without Symbol (ES2015)
        || polySymbolKeyFor
        //#endif
        //#if ES_VERSION >= 2015
        // A runtime without Symbol (eg. IE, with this build transpiled to ES5) uses the Symbol polyfill which the full
        // polyfills bundle registered (read for each call, as the bundle can be loaded later)
        || _getGlobalConfig().sym["keyFor"]
        //#endif
    )(sym);
}
