/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { arrForEach } from "../array/forEach";
import { _pushOwnValue, objDefine } from "../object/define";
import { fnApply, fnCall } from "../funcs/funcs";
import { safe } from "../helpers/safe";
import { isFunction, isPrimitive } from "../helpers/base";
import { getInst } from "../helpers/environment";
import { ArrCls, ArrProto, GET_OWN_PROPERTY_NAMES, LENGTH, MathCls, NULL_VALUE, NumberCls, ObjClass, ObjProto, StrProto, SYMBOL, __PROTO__ } from "./constants";
import { _getGlobalConfig } from "./global";
import { _throwIfNullOrUndefined, _throwTypeOf } from "./throwIf";
import { polyIsArray, polyArrIncludes, polyArrFind, polyArrFindIndex, polyArrFindLastIndex, polyArrFindLast, polyArrFrom } from "../polyfills/array";
import { polyArrKeys } from "../array/arrKeys";
import { _polyNumberIsInteger } from "../helpers/number";
import { polyMathTrunc } from "../math/trunc";
import { polyStrRepeat } from "../string/repeat";
import { objGetOwnPropertyDescriptor } from "../object/get_own_property";
import { objForEachKey } from "../object/for_each_key";
import { polyGetKnownSymbol, polyNewSymbol, polySymbolFor, polySymbolKeyFor } from "../polyfills/symbol";
import { _getWellKnownSymbolMap } from "../symbol/well_known";
import { polyObjIs } from "../polyfills/object/objIs";
import { polyObjKeys, polyObjEntries, polyObjValues } from "../polyfills/object/objKeys";
import { polyStrStartsWith } from "../string/starts_with";
import { polyStrEndsWith } from "../string/ends_with";
import { polyStrTrim, polyStrTrimEnd, polyStrTrimStart } from "../polyfills/trim";
import { polyStrPadEnd, polyStrPadStart } from "../string/pad";
import { polyStrSubstr } from "../string/substring";
import { polyStrIncludes } from "../string/includes";
import { polyStrReplaceAll } from "../string/replace_all";
import { polyObjFromEntries } from "../polyfills/object/objFromEntries";
import { polyObjGetOwnPropertyDescriptors, _polyObjGetOwnPropertyNames } from "../polyfills/object/objGetOwnProperty";
import { polyObjPreventExtensions } from "../polyfills/object/objPreventExtensions";
import { polyObjIsExtensible } from "../polyfills/object/objIsExtensible";
import { polyObjIsFrozen } from "../polyfills/object/objIsFrozen";
import { polyObjIsSealed } from "../polyfills/object/objIsSealed";
import { objHasOwn, polyObjHasOwn } from "../object/has_own";
import { polyArrAt } from "../array/at";
import { polyArrFill } from "../array/fill";
import { polyArrFlatMap } from "../array/flatMap";
import { polyArrWith } from "../array/with";
import { polyStrAt } from "../string/at";
import { polyStrMatchAll } from "../string/match_all";

/**
 * @internal
 * @ignore
 * Creates the function which is installed for a polyfill, a prototype polyfill (eg. String.prototype.startsWith) is
 * passed the instance (this) as its first argument (and as its this) followed by the first 3 arguments (no prototype
 * polyfill takes more after the instance, an omitted argument is undefined, which they all treat as omitted, and none
 * reads its arguments object, so the arguments aren't copied), while a static one (eg. Array.from) is called with its
 * arguments (and this) as-is. Unlike the native functions it is a constructor (with a prototype), as an ES5 function can't be
 * created without them and identifying a call with new would read the prototype of the instance (eg. a Proxy's
 * getPrototypeOf trap would be called), which the native functions don't.
 * @param poly - The polyfill function
 * @param isStatic - The polyfill is a static (class) function
 * @returns The function to install
 */
/*#__NO_SIDE_EFFECTS__*/
export function makePolyFn<T extends Function>(poly: T, isStatic?: boolean): T {
    return (isStatic ? function(this: any) {
        return fnApply(poly as any, this, arguments);
    } : function(this: any, a: any, b: any, c: any) {
        return fnCall(poly as any, this, this, a, b, c);
    }) as any;
}

function _addPolyfills(target: any, polyfills: any, isProto?: boolean) {
    let installed: { p: Function, f: Function }[] = [];
    let keys = polyObjKeys(polyfills);

    // A native function is used for a missing alias (another trim key with the same polyfill). Each entry is added as an
    // own value, so an Array.prototype index setter (which doesn't add the value to the array) doesn't lose it
    arrForEach(keys, (key) => {
        if (target[key]) {
            _pushOwnValue(installed, { p: polyfills[key], f: target[key] });
        }
    });

    arrForEach(keys, (key) => {
        if (!target[key]) {
            let poly = polyfills[key];
            let isTrim = key.indexOf("trim") === 0;
            let theFn: Function = null;

            // Like the native functions, an alias (trimLeft for trimStart and trimRight for trimEnd) is the same
            // function. Only the trim functions have aliases, other keys can share a polyfill (eg. isFrozen and
            // isSealed) but are different native functions, so they don't use each other's function
            isTrim && arrForEach(installed, (entry) => {
                if (entry.p === poly) {
                    theFn = entry.f;
                }
            });

            if (!theFn) {
                // A prototype polyfill passes the instance (this) as the first argument, while a static (class)
                // function like Object.entries() or Array.from() is called with its arguments as-is. Like the native
                // functions it has the native function's name and length (where they can be changed, ES2015+, so not on
                // IE), the trim functions and Array.prototype.keys (not Object.keys) have no arguments and a few have 2,
                // every other one has 1 argument. They are defined with objDefine (configurable, not enumerable and not
                // writable, like a native function's), whose descriptor has no prototype, so a get or set added to
                // Object.prototype doesn't stop them being defined
                theFn = makePolyFn(poly, !isProto);
                safe(objDefine, [theFn, "name", { v: key, e: false }]);
                safe(objDefine, [theFn, LENGTH, { v: isTrim || (isProto && key === "keys") ? 0 : (/^(substr|replaceAll|with|hasOwn|is|setPrototypeOf)$/.test(key) ? 2 : 1), e: false }]);
                _pushOwnValue(installed, { p: poly, f: theFn });
            }

            // It is defined (writable and configurable but not enumerable) like the native functions, so for-in over an
            // array, a string object or the classes doesn't include it (Object.defineProperty is defined by every
            // supported ES5 runtime)
            objDefine(target, key, {
                v: theFn,
                w: true,
                e: false
            });
        }
    });
}

/**
 * @internal
 * @ignore
 * Adds the polyfills for any of the native functions which are not defined, called when the polyfills entry
 * (`polyfills.ts`) is loaded. It is in a module of its own, rather than exported from that entry, so the polyfills
 * bundle doesn't export it (and its minifier can inline it), while the tests can still call it.
 *
 * Each polyfill is in the `//#if ES_VERSION < yyyy` block of the version which added its native function (see
 * preproc.json), so the ES5 polyfills bundle installs every one, while the ES2015, ES2020 and ES2022 polyfills bundles
 * (each built from its version's build) only install those which a runtime of their version doesn't have. The blocks of
 * a map are in the order of their versions and only its last entry has no comma, as a build keeps the blocks of every
 * version after its own. A map and its call are also in the block of its last version, so a build which would leave the
 * map empty (eg. the ES2022 build's object and string maps) leaves them out.
 */
export function _installPolyfills() {
    //#if ES_VERSION < 2022
    const objectPolyfills = {
        //#if ES_VERSION < 2015
        // The ES5 functions are only missing on an ES3 runtime (eg. with a bind shim)
        "keys": polyObjKeys,
        "is": polyObjIs,
        "isExtensible": polyObjIsExtensible,
        "isFrozen": polyObjIsFrozen,
        "isSealed": polyObjIsSealed,
        [GET_OWN_PROPERTY_NAMES]: _polyObjGetOwnPropertyNames,
        // getOwnPropertySymbols is not installed, it is only missing on a runtime without Symbol, where a polyfill
        // symbol key is a string key, so it is also returned by Object.keys() (and for...in) and code which combines
        // the two (eg. forEachOwnKey or an object rest helper) would process the key twice
        "preventExtensions": polyObjPreventExtensions,
        //#endif
        //#if ES_VERSION < 2017
        "entries": polyObjEntries,
        "values": polyObjValues,
        "getOwnPropertyDescriptors": polyObjGetOwnPropertyDescriptors,
        //#endif
        //#if ES_VERSION < 2019
        "fromEntries": polyObjFromEntries,
        //#endif
        //#if ES_VERSION < 2022
        "hasOwn": polyObjHasOwn
        //#endif
    };
    //#endif

    //#if ES_VERSION < 2022
    const stringPolyfills = {
        //#if ES_VERSION < 2015
        "trim": polyStrTrim,
        "substr": polyStrSubstr,
        "startsWith" : polyStrStartsWith,
        "endsWith": polyStrEndsWith,
        "includes": polyStrIncludes,
        "repeat": polyStrRepeat,
        //#endif
        //#if ES_VERSION < 2017
        "padStart": polyStrPadStart,
        "padEnd": polyStrPadEnd,
        //#endif
        //#if ES_VERSION < 2019
        "trimStart": polyStrTrimStart,
        "trimLeft": polyStrTrimStart,
        "trimEnd": polyStrTrimEnd,
        "trimRight": polyStrTrimEnd,
        //#endif
        //#if ES_VERSION < 2020
        "matchAll": polyStrMatchAll,
        //#endif
        //#if ES_VERSION < 2021
        "replaceAll": polyStrReplaceAll,
        //#endif
        //#if ES_VERSION < 2022
        "at": polyStrAt
        //#endif
    };
    //#endif

    //#if ES_VERSION < 2023
    const arrayPolyfills = {
        //#if ES_VERSION < 2015
        "fill": polyArrFill,
        "find": polyArrFind,
        "findIndex": polyArrFindIndex,
        "keys": polyArrKeys,
        //#endif
        //#if ES_VERSION < 2016
        "includes": polyArrIncludes,
        //#endif
        //#if ES_VERSION < 2019
        "flatMap": polyArrFlatMap,
        //#endif
        //#if ES_VERSION < 2022
        "at": polyArrAt,
        //#endif
        //#if ES_VERSION < 2023
        "findLast": polyArrFindLast,
        "findLastIndex": polyArrFindLastIndex,
        "with": polyArrWith
        //#endif
    };
    //#endif

    //#if ES_VERSION < 2022
    _addPolyfills(ObjClass, objectPolyfills);
    //#endif
    //#if ES_VERSION < 2015
    _addPolyfills(ArrCls, {
        // Array.isArray (ES5) is only missing on an ES3 runtime
        "isArray": polyIsArray,
        "from": polyArrFrom
    });
    //#endif
    //#if ES_VERSION < 2023
    _addPolyfills(ArrProto, arrayPolyfills, true);
    //#endif
    //#if ES_VERSION < 2022
    _addPolyfills(StrProto, stringPolyfills, true);
    //#endif

    //#if ES_VERSION < 2015
    _addPolyfills(NumberCls, {
        "isInteger": _polyNumberIsInteger
    });

    _addPolyfills(MathCls, {
        "trunc": polyMathTrunc
    });

    // Object.setPrototypeOf is only installed where Object.prototype has the __proto__ setter (eg. a browser before
    // ES2015 other than IE, as IE 11 has the native function and IE 9 and 10 have neither), which sets the prototype
    // like the native function, also of an object without Object.prototype in its chain or with its own __proto__
    // property (where assigning __proto__ doesn't). Like the native function, a null or
    // undefined object throws a TypeError (before a prototype which isn't an object or null does), the prototype of a
    // primitive isn't set, and the setter throws a TypeError when the object isn't extensible or the prototype's chain
    // includes it. Only the descriptor's own setter is used, as the descriptor of a value (where __proto__ isn't an
    // accessor) inherits a set which was added to Object.prototype
    let protoDesc = safe(objGetOwnPropertyDescriptor, [ObjProto, __PROTO__]).v;
    let protoSetter = protoDesc && objHasOwn(protoDesc, "set") && protoDesc.set;
    isFunction(protoSetter) && _addPolyfills(ObjClass, {
        "setPrototypeOf": function(obj: any, proto: any) {
            _throwIfNullOrUndefined(obj);
            if (proto !== NULL_VALUE && isPrimitive(proto)) {
                _throwTypeOf(proto, " is not an object or null");
            }

            !isPrimitive(obj) && fnCall(protoSetter, obj, proto);

            return obj;
        }
    });

    // On a runtime without Symbol (eg. IE) the Symbol polyfill isn't installed as the global Symbol, which other code
    // would then use although it can't match the native one (eg. its symbols are objects), it is registered in the
    // ts-utils global config instead, where the Symbol helpers of the ES2015 and later builds (which leave out the
    // polyfill) find it (unless noPoly is passed). An earlier registration (eg. by another copy of this bundle) is
    // kept. Its well-known symbols are those of the global symbol registry, which every copy of the ES5 build (eg. the
    // dist/es5 modules in an application's bundle) also uses, so every build uses the same well-known symbols
    let gblCfg = _getGlobalConfig();
    if (!safe(getInst, [SYMBOL]).v && !gblCfg.sym) {
        let polySymbol: any = function(description?: string | number) {
            return polyNewSymbol(description);
        };

        polySymbol["for"] = polySymbolFor;
        polySymbol["keyFor"] = polySymbolKeyFor;
        objForEachKey(_getWellKnownSymbolMap(), (key: any, name: string) => {
            polySymbol[name] = polyGetKnownSymbol(name);
        });

        gblCfg.sym = polySymbol;
    }
    //#endif
}
