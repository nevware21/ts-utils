/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { WellKnownSymbols, _getWellKnownSymbolMap } from "../symbol/well_known";
import { EMPTY, LENGTH, SYMBOL, SYMBOL_TYPE, TO_STRING, UNDEF_VALUE } from "../internal/constants";
import { _throwTypeOf } from "../internal/throwIf";
import { _objHasOwnProperty, objHasOwn } from "../object/has_own";
import { fnCall } from "../funcs/funcs";
import { asString } from "../string/as_string";
import { _GlobalPolySymbols, _getGlobalConfig } from "../internal/global";
import { objKeys } from "../object/object";
import { _defineProp, _ePropFlags } from "../object/define";
import { POLYFILL_TAG, POLYFILL_TYPE_NAME } from "../internal/poly_helpers";
import { _objCreateNull } from "../internal/own_props";
import { _uniqueInstanceId } from "../internal/instance";

const UNIQUE_REGISTRY_ID = "_urid";
const POLY_SYM = "$nw21sym";
let _polySymbols: _GlobalPolySymbols;

let _polyId = 0;

/*#__NO_SIDE_EFFECTS__*/
function _globalSymbolRegistry(): _GlobalPolySymbols {
    if (_polySymbols) {
        return _polySymbols;
    }

    let gblCfg = _getGlobalConfig();
    // The keys have no prototype, so a key which is an Object.prototype name (eg. "__proto__") is its own key
    return (_polySymbols = gblCfg.gblSym = gblCfg.gblSym || { k: _objCreateNull(), s: {} });
}

/**
 * Returns a new (polyfill) Symbol object for the provided description that's guaranteed to be unique.
 * Symbols are often used to add unique property keys to an object that won't collide with keys any
 * other code might add to the object, and which are hidden from any mechanisms other code will
 * typically use to access the object. That enables a form of weak encapsulation, or a weak form of
 * information hiding.
 * @group Polyfill
 * @group Symbol
 * @param description - The description of the symbol
 * @returns A new polyfill version of a Symbol object
 */
/*#__NO_SIDE_EFFECTS__*/
export function polyNewSymbol(description?: string | number): symbol {
    // Like the native Symbol() an undefined description is undefined (and empty in the symbol's string), and any other
    // description is converted to a string once (so an object's toString() is used)
    const desc = description === UNDEF_VALUE ? UNDEF_VALUE : asString(description);

    // Create a unique identifier for this symbol instance
    const uniqueId = "_" + _polyId++ + "_" + _uniqueInstanceId.v;
    const symString = SYMBOL + "(" + (desc || EMPTY) + ")";

    let theSymbol = _objCreateNull() as symbol;

    // Each property is only configurable, with the same attributes as objDefine({ v: value, e: false, w: false })
    _defineProp(theSymbol, "description", desc, _ePropFlags.Configurable);
    _defineProp(theSymbol, TO_STRING, () => symString + POLY_SYM + uniqueId, _ePropFlags.Configurable);
    _defineProp(theSymbol, "valueOf", () => theSymbol, _ePropFlags.Configurable);
    _defineProp(theSymbol, "v", symString, _ePropFlags.Configurable);
    _defineProp(theSymbol, "_uid", uniqueId, _ePropFlags.Configurable);

    // Tagged as a polyfill symbol (see isSymbol() and polySymbolKeyFor())
    _defineProp(theSymbol, POLYFILL_TAG, true, _ePropFlags.Configurable);
    _defineProp(theSymbol, POLYFILL_TYPE_NAME, SYMBOL_TYPE, _ePropFlags.Configurable);

    return theSymbol;
}

/**
 * Returns a Symbol object from the global symbol registry matching the given key if found.
 * Otherwise, returns a new symbol with this key.
 * @group Polyfill
 * @group Symbol
 * @param key - key to search for.
 */
/*#__NO_SIDE_EFFECTS__*/
export function polySymbolFor(key: string): symbol {
    // Like the native function the key is converted to a string once
    key = asString(key);

    let registry = _globalSymbolRegistry();
    if (!objHasOwn(registry.k, key)) {
        let newSymbol: any = polyNewSymbol(key);
        let regId = objKeys(registry.s)[LENGTH];
        newSymbol[UNIQUE_REGISTRY_ID] = () => regId + "_" + newSymbol[TO_STRING]();
        // Defined (not assigned) as an own property, so a key such as "__proto__" is a registry key (also when the registry
        // is a plain object from an older version), with a descriptor without a prototype, like objDefine({ v, w, e, c })
        _defineProp(registry.k, key, newSymbol, _ePropFlags.All);
        registry.s[newSymbol[UNIQUE_REGISTRY_ID]()] = key;
    }

    return registry.k[key];
}

/**
 * Returns a key from the global symbol registry matching the given Symbol if found.
 * Otherwise, returns a undefined.
 * @group Polyfill
 * @group Symbol
 * @param sym - Symbol to find the key for.
 */
/*#__NO_SIDE_EFFECTS__*/
export function polySymbolKeyFor(sym: symbol): string | undefined {
    // A polyfill symbol of every version has the polyfill tag (only v0.12.0 and later also have the polyfill type)
    let isPoly = sym && (sym as any)[POLYFILL_TAG];

    // Like the native function a value which isn't a symbol throws a TypeError without converting it (so the message
    // only includes its type), while a native symbol (eg. on a runtime without Symbol.keyFor) has no key, like v0.16.0
    if (!isPoly && typeof sym !== SYMBOL_TYPE) {
        _throwTypeOf(sym, " is not a symbol");
    }

    // Only a polyfill symbol registered by v0.10.1 or later has a registry id
    const regId = isPoly && (sym as any)[UNIQUE_REGISTRY_ID] && (sym as any)[UNIQUE_REGISTRY_ID]();

    return regId ? _globalSymbolRegistry().s[regId] : UNDEF_VALUE;
}

/**
 * Returns the polyfill version of a well-known global symbol, this will only return
 * known values.
 * @example
 * ```ts
 * // Always returns the polyfill version, even if Symbols are supported in the runtime
 * polyGetKnownSymbol("toStringTag") === polyGetKnownSymbol("toStringTag");                // true
 * polyGetKnownSymbol(WellKnownSymbols.toStringTag) === polyGetKnownSymbol("toStringTag"); // true
 * polyGetKnownSymbol("toStringTag") !== Symbol.toStringTag;                // true
 * polyGetKnownSymbol(WellKnownSymbols.toStringTag) !== Symbol.toStringTag; // true
 * polyGetKnownSymbol("toStringTag") !== polySymbolFor("toStringTag");      // true
 * polyGetKnownSymbol(WellKnownSymbols.toStringTag) !== polySymbolFor("toStringTag"); // true
 * polyGetKnownSymbol("toStringTag") !== polyNewSymbol("toStringTag");      // true
 * polyGetKnownSymbol(WellKnownSymbols.toStringTag) !== polyNewSymbol("toStringTag"); // true
 * ```
 * @group Polyfill
 * @group Symbol
 * @param name - The property name to return (if it exists) for Symbol
 * @returns The value of the property if present
 */
/*#__NO_SIDE_EFFECTS__*/
export function polyGetKnownSymbol(name: string | WellKnownSymbols): symbol {
    // Only a name of the map itself (not an inherited one, eg. "toString"), checked with the intrinsic hasOwnProperty
    // (the map is an object, so objHasOwn's checks of the value aren't needed)
    let theMap = _getWellKnownSymbolMap();
    let knownName: WellKnownSymbols = fnCall(_objHasOwnProperty, theMap, name) ? theMap[name] : UNDEF_VALUE;
    if (knownName) {
        // Kept in the global registry (without a prototype), so every copy of this library uses the same well-known
        // symbols, eg. an iterable which the ES5 build in an application's bundle creates is iterable to the full
        // polyfills bundle and to the ES2015 and later builds (which use its Symbol polyfill), and to another copy
        // (only its own w is used, as the registry inherits a w which a page or another library adds to Object.prototype)
        let registry = _globalSymbolRegistry();
        let cache: any = fnCall(_objHasOwnProperty, registry, "w") ? registry.w : (registry.w = _objCreateNull());
        return cache[knownName] || (cache[knownName] = polyNewSymbol(SYMBOL + "." + knownName));
    }

    return UNDEF_VALUE;
}
