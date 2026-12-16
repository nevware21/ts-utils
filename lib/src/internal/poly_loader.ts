/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { ArrCls, ArrProto, MathCls, NULL_VALUE, NumberCls, ObjClass, StrProto, SYMBOL_TYPE, UNDEFINED } from "./constants";

// The ts-utils global config (see _getGlobalConfig(), every version uses this name), where the full polyfills bundle
// registers its Symbol polyfill on a runtime without Symbol
declare let __tsUtils$gblCfg: any;

/**
 * @internal
 * @ignore
 * Loads the polyfills bundle which the runtime needs, called when the polyfills loader bundle
 * (`bundle/es5/ts-polyfills-utils-loader.js`) is loaded with a script tag. The bundle is loaded from the same location
 * as the loader (relative to its own URL), so the package's bundle folders must be hosted together, eg.
 * `bundle/es2020/ts-polyfills-utils-es2020.js` is loaded from `../es2020/` (the minified bundle when the loader is
 * minified). A `data-base-path` attribute of the loader's script tag overrides the folder which has the package's
 * bundle folders (the package's `bundle` folder, eg. on a CDN, with or without a trailing `/`), which a relative path
 * is relative to the page (like the page's other URLs). An inline loader (its code is in the page's script tag) has no
 * location, so it needs the `data-base-path` (without it nothing is loaded), and it loads the minified bundles.
 *
 * Each group lists the functions which a runtime must have to use the next polyfills bundle, as its build leaves out
 * their polyfills (see `_installPolyfills()`), so the first group with a missing function selects the bundle, and a
 * runtime which has every function loads none. The ES2015 and later bundles use ES2015 syntax, which some runtimes with
 * every ES2015 function don't support (eg. Safari 9 doesn't support arrow functions and `let`, and Edge 13 default
 * parameters) while every runtime with the native ES2016 and ES2017 functions does, so the ES2015 bundle also needs
 * those (as evaluating the syntax would need eval, which a Content Security Policy can block). Another polyfill library
 * which is run first (eg. core-js) also adds these functions, so a runtime whose `Symbol` is a polyfill (eg. IE) uses
 * the full bundle for any missing function. A runtime without `Symbol` also uses the full bundle, which registers its
 * `Symbol` polyfill for the later builds, so a runtime where it has been loaded (eg. by the page, before the loader)
 * needs no bundle, as loading one again doesn't install any other function (eg. IE 9 and 10 can't have
 * `Object.setPrototypeOf`).
 *
 * When it is inline or loaded with a script tag (without `async` or `defer`) while the page is parsed, the bundle is
 * written into the page after it (`document.write`), so it is run before the page's next script. Otherwise (eg. the page
 * has been parsed, or the browser ignored the write, as it does for a loader which another script added) it is added to
 * the page's head, so it is run when it has loaded. A `nonce` of the loader's script tag is added to the bundle's (for a
 * Content Security Policy). Without `document.currentScript` (eg. IE), or when it isn't a script, the loader's script
 * tag is the last one with a `data-base-path` or the loader's file name, or while the page is parsed the page's last
 * script.
 * @returns The URL of the polyfills bundle which is loaded, or null when the runtime has every function (or the full
 * bundle has been loaded), there is no document (eg. in a worker or Node), the loader is inline without a
 * `data-base-path` or its script tag isn't found
 */
export function _loadPolyfills(): string {
    let doc = typeof document !== "undefined" ? document : NULL_VALUE;
    let url: string = NULL_VALUE;

    // Without Symbol, the full bundle has been loaded when it registered its Symbol polyfill
    if (doc && !(typeof __tsUtils$gblCfg !== UNDEFINED && __tsUtils$gblCfg.sym)) {
        let groups: any[][] = [
            // The functions which the full bundle (ES5) installs and the ES2015 bundle doesn't (ES5 functions are only
            // missing on an ES3 runtime), and the ES2016 and ES2017 functions (which show the ES2015 syntax is supported)
            [
                ObjClass, "keys,is,isExtensible,isFrozen,isSealed,getOwnPropertyNames,preventExtensions,setPrototypeOf,entries,values,getOwnPropertyDescriptors",
                ArrCls, "isArray,from",
                ArrProto, "fill,find,findIndex,keys,includes",
                StrProto, "trim,substr,startsWith,endsWith,includes,repeat,padStart,padEnd",
                NumberCls, "isInteger",
                MathCls, "trunc"
            ],
            // ES2019 and ES2020, which the ES2015 bundle installs and the ES2020 bundle doesn't
            [ObjClass, "fromEntries", ArrProto, "flatMap", StrProto, "trimStart,trimLeft,trimEnd,trimRight,matchAll"],
            // ES2021 and ES2022, which the ES2020 bundle installs and the ES2022 bundle doesn't
            [ObjClass, "hasOwn", ArrProto, "at", StrProto, "replaceAll,at"],
            // ES2023, which the ES2022 bundle installs
            [ArrProto, "findLast,findLastIndex,with"]
        ];
        // Relative to the package's bundle folder
        let bundles = ["es5/ts-polyfills-utils", "es6/ts-polyfills-utils-es2015", "es2020/ts-polyfills-utils-es2020", "es2022/ts-polyfills-utils-es2022"];
        let level = 0;
        let missing = typeof Symbol !== "function";

        while (!missing && level < groups.length) {
            let group = groups[level];
            for (let idx = 0; !missing && idx < group.length; idx += 2) {
                let names = group[idx + 1].split(",");
                for (let lp = 0; !missing && lp < names.length; lp++) {
                    missing = !group[idx][names[lp]];
                }
            }

            !missing && level++;
        }

        // A library's Symbol polyfill (whose symbols can't have the native type) shows that the library also added the
        // functions, so the runtime (eg. IE) may not support the syntax of the later bundles
        level && typeof (Symbol as any)["iterator"] !== SYMBOL_TYPE && (level = 0);

        // The loader's script tag. A runtime without currentScript (eg. IE, or a loader loaded as a module) uses the last
        // script with a data-base-path or the loader's file name, otherwise while the page is parsed the page's last
        // script (a loader which is inline or loaded without async or defer, so on IE a renamed loader file must be one
        // of those or have a data-base-path), the page's scripts (a live list) are also used to find a written bundle
        let scripts = doc.getElementsByTagName("script");
        let script = doc.currentScript as HTMLScriptElement;
        let root: any = doc.documentElement;
        let isLoading = doc.readyState === "loading";

        // IE 9 and 10 are already "interactive" while the page is parsed, where doScroll() (which IE 11 doesn't have)
        // throws until it has been parsed
        if (!isLoading && doc.readyState === "interactive" && root && root.doScroll) {
            try {
                root.doScroll("left");
            } catch (e) {
                isLoading = true;
            }
        }

        // An element named currentScript (eg. an <img> in HTML from another user which the page shows) replaces the
        // document's property, so it isn't used as the loader's script tag, which says where the bundle is loaded from
        /^script$/i.test(script && script.tagName) || (script = NULL_VALUE);

        for (let idx = scripts.length; missing && !script && idx--;) {
            let el = scripts[idx];
            (el.getAttribute("data-base-path") || /\/ts-polyfills-utils-loader(\.min)?\.js([?#]|$)/.test(el.src)) && (script = el);
        }

        script = script || (isLoading ? scripts[scripts.length - 1] : NULL_VALUE);
        let src = missing && script && script.src;

        // The package's bundle folder from the script tag without the spaces around it (the dataset property isn't used,
        // as IE 9 and 10 don't have it), an empty one is the same as none
        let basePath = missing && script && (script.getAttribute("data-base-path") || "").replace(/^\s+|\s+$/g, "");

        if (src || basePath) {
            // The loader's URL without its query and hash, an inline loader has none, so it loads the minified bundles
            let path = src ? src.replace(/[?#].*$/, "") : "";
            let nonce = (script as any).nonce || script.getAttribute("nonce");
            let written: boolean;

            // The package's bundle folder, the data-base-path (with a trailing "/") or the parent of the loader's folder
            url = (basePath ? basePath.replace(/\/?$/, "/") : path.replace(/[^/]*$/, "../")) + bundles[level] + (!path || /\.min\.js$/i.test(path) ? ".min.js" : ".js");

            // An inline loader ignores async and defer (it is run while the page is parsed)
            if (isLoading && (!path || !script.async && !script.defer)) {
                // The values are escaped for the attribute (a URL can contain "&", and a nonce attribute any character)
                let attr = (name: string, value: string) => " " + name + "=\"" + value.replace(/&/g, "&amp;").replace(/"/g, "&quot;") + "\"";
                let count = scripts.length;
                try {
                    doc.write("<script" + attr("src", url) + (nonce ? attr("nonce", nonce) : "") + "><\/script>");
                } catch (e) {
                    // An XHTML page doesn't support document.write
                }

                // The browser ignores a write from a loader which another script added (eg. with async false), which
                // then adds the bundle to the head
                written = scripts.length > count;
            }

            if (!written) {
                let el = doc.createElement("script");
                el.src = url;
                nonce && el.setAttribute("nonce", nonce);

                // Run in the order of any other script which is added later without async, rather than when it loads
                el.async = false;
                (doc.head || doc.documentElement).appendChild(el);
            }
        }
    }

    return url;
}
