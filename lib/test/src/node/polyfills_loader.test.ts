/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import { _loadPolyfills } from "../../../src/internal/poly_loader";
import { getGlobal } from "../../../src/helpers/environment";
import { _getGlobalConfig } from "../../../src/internal/global";

// Only run with Node, which has no document, so a test can add one like a page which is loading the polyfills loader
// with a script tag (in a browser the loader would load a bundle into the test page)
describe("_loadPolyfills (the polyfills loader) loads the polyfills bundle which the runtime needs", () => {
    const loaderUrl = "https://example.com/lib/bundle/es5/ts-polyfills-utils-loader.min.js?v=1/2#a/b";
    const bundleUrl = "https://example.com/lib/bundle/es5/";

    // The native functions used to restore the removed functions, kept as they may be one of the removed functions
    const getOwnPropertyDescriptor = Object.getOwnPropertyDescriptor;
    const defineProperty = Object.defineProperty;

    /**
     * Runs _loadPolyfills() without the native functions and with a document like a page which is loading the loader with
     * a script tag, then restores the functions and removes the document. The results must be captured by the returned
     * object, as other code (including the assertions) can't be run while the native functions are removed.
     * @param removes - The native functions to remove
     * @param script - The loader's script tag (src, async, defer and nonce)
     * @param docProps - The document's properties to change (eg. readyState or currentScript)
     * @param after - The src of a script after the loader's (eg. the page's app, when the loader is async or defer)
     */
    function _runLoader(removes: Array<[any, string]>, script: any, docProps?: any, after?: string) {
        const gbl: any = getGlobal();
        const saved = removes.map((remove) => ({ target: remove[0], name: remove[1], desc: getOwnPropertyDescriptor(remove[0], remove[1]) }));
        const result: any = { written: [], added: [] };
        const scriptTag = Object.assign({ tagName: "SCRIPT", getAttribute: (name: string) => script[name] || null }, script);

        // The page's scripts, a live list like a browser's (a written script is added to it), another script before the
        // loader's and the one after it
        const scripts: any[] = [{ src: "https://example.com/other.js", getAttribute: (): string => null }, scriptTag];
        after && scripts.push({ src: after, getAttribute: (): string => null });

        gbl.document = Object.assign({
            readyState: "loading",
            currentScript: scriptTag,
            getElementsByTagName: () => scripts,
            write: (html: string) => {
                result.written.push(html);
                scripts.push({ src: "", getAttribute: (): string => null });
            },
            createElement: (tagName: string) => ({ tagName: tagName, setAttribute: function(name: string, value: string) {
                this[name] = value;
            } }),
            head: { appendChild: (el: any) => result.added.push(el) }
        }, docProps);

        try {
            saved.forEach((item) => {
                delete item.target[item.name];
            });

            result.url = _loadPolyfills();
        } finally {
            saved.forEach((item) => {
                item.desc && defineProperty(item.target, item.name, item.desc);
            });

            delete gbl.document;
        }

        return result;
    }

    it("loads nothing without a document (eg. in a worker or Node)", () => {
        const removed = getOwnPropertyDescriptor(Array.prototype, "findLast");

        try {
            delete (Array.prototype as any).findLast;
            assert.isNull(_loadPolyfills());
        } finally {
            defineProperty(Array.prototype, "findLast", removed);
        }
    });

    it("loads nothing when the runtime has every function", () => {
        // Node 18 doesn't have Array.prototype.with, so the test adds one
        const hasWith = !!(Array.prototype as any).with;
        !hasWith && defineProperty(Array.prototype, "with", { value: function() {
            // Not called
        }, writable: true, configurable: true });

        try {
            const result = _runLoader([], { src: loaderUrl });
            assert.isNull(result.url);
            assert.deepEqual(result.written, []);
            assert.deepEqual(result.added, []);
        } finally {
            !hasWith && delete (Array.prototype as any).with;
        }
    });

    it("writes the bundle which installs the missing functions into the page, after the loader's script tag", () => {
        const es2022 = _runLoader([[Array.prototype, "with"]], { src: loaderUrl });
        assert.equal(es2022.url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js", "The minified bundle for the minified loader, without its query and hash");
        assert.deepEqual(es2022.written, ["<script src=\"" + es2022.url + "\"></script>"]);
        assert.deepEqual(es2022.added, []);

        assert.equal(_runLoader([[Object, "hasOwn"]], { src: loaderUrl }).url, bundleUrl + "../es2020/ts-polyfills-utils-es2020.min.js");
        assert.equal(_runLoader([[String.prototype, "replaceAll"]], { src: loaderUrl }).url, bundleUrl + "../es2020/ts-polyfills-utils-es2020.min.js");
        assert.equal(_runLoader([[String.prototype, "matchAll"]], { src: loaderUrl }).url, bundleUrl + "../es6/ts-polyfills-utils-es2015.min.js");
        assert.equal(_runLoader([[String.prototype, "trimLeft"]], { src: loaderUrl }).url, bundleUrl + "../es6/ts-polyfills-utils-es2015.min.js");
        assert.equal(_runLoader([[Object, "fromEntries"]], { src: bundleUrl + "ts-polyfills-utils-loader.js" }).url,
            bundleUrl + "../es6/ts-polyfills-utils-es2015.js", "The bundle for the loader which isn't minified");
    });

    it("loads the full bundle without an ES2015 function, Symbol or an ES2016 or ES2017 function (as the later bundles use ES2015 syntax)", () => {
        const fullBundle = bundleUrl + "../es5/ts-polyfills-utils.min.js";
        assert.equal(_runLoader([[Math, "trunc"]], { src: loaderUrl }).url, fullBundle);
        assert.equal(_runLoader([[Object, "setPrototypeOf"]], { src: loaderUrl }).url, fullBundle);
        assert.equal(_runLoader([[Array, "isArray"]], { src: loaderUrl }).url, fullBundle, "An ES5 function");
        assert.equal(_runLoader([[getGlobal(), "Symbol"]], { src: loaderUrl }).url, fullBundle);
        assert.equal(_runLoader([[Array.prototype, "includes"]], { src: loaderUrl }).url, fullBundle);
        assert.equal(_runLoader([[String.prototype, "padStart"]], { src: loaderUrl }).url, fullBundle);
        assert.equal(_runLoader([[Object, "getOwnPropertyDescriptors"]], { src: loaderUrl }).url, fullBundle);
    });

    it("adds the loader's nonce to the bundle's script tag, and escapes the values", () => {
        const result = _runLoader([[Array.prototype, "with"]], { src: "https://example.com/a&b/es5/ts-polyfills-utils-loader.js", nonce: "n\"1" });
        assert.deepEqual(result.written, ["<script src=\"https://example.com/a&amp;b/es5/../es2022/ts-polyfills-utils-es2022.js\" nonce=\"n&quot;1\"></script>"]);
    });

    it("without document.currentScript (eg. IE) the loader is the page's last script", () => {
        const result = _runLoader([[Array.prototype, "with"]], { src: loaderUrl }, { currentScript: undefined });
        assert.equal(result.url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js");
        assert.equal(result.written.length, 1);
    });

    it("writes the bundle while the page is parsed on IE 9 and 10, which are already interactive then (until it is parsed doScroll() throws)", () => {
        const doScroll = (isParsed: boolean) => ({ documentElement: { doScroll: () => {
            if (!isParsed) {
                throw new Error("Unspecified error.");
            }
        } } });

        const parsing = _runLoader([[Array.prototype, "with"]], { src: loaderUrl }, Object.assign({ currentScript: undefined, readyState: "interactive" }, doScroll(false)));
        assert.equal(parsing.url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js");
        assert.deepEqual(parsing.written, ["<script src=\"" + parsing.url + "\"></script>"], "Written while the page is parsed");
        assert.deepEqual(parsing.added, []);

        const parsed = _runLoader([[Array.prototype, "with"]], { src: loaderUrl }, Object.assign({ currentScript: undefined, readyState: "interactive" }, doScroll(true)));
        assert.deepEqual(parsed.written, [], "Not written once the page is parsed");
        assert.equal(parsed.added.length, 1);
        assert.equal(parsed.added[0].src, parsed.url);

        const deferLoader = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, defer: true }, Object.assign({ currentScript: undefined, readyState: "interactive" }, doScroll(false)));
        assert.deepEqual(deferLoader.written, [], "A defer loader isn't written");
        assert.equal(deferLoader.added.length, 1);
    });

    it("adds the bundle to the head after the page is parsed, or when the loader is async or defer", () => {
        [
            [{ src: loaderUrl, nonce: "n1" }, { readyState: "interactive" }],
            [{ src: loaderUrl, nonce: "n1" }, { readyState: "complete" }],
            [{ src: loaderUrl, nonce: "n1", async: true }],
            [{ src: loaderUrl, nonce: "n1", defer: true }]
        ].forEach(([script, docProps]) => {
            const result = _runLoader([[Array.prototype, "with"]], script, docProps);
            const label = JSON.stringify([script, docProps]);
            assert.deepEqual(result.written, [], label);
            assert.equal(result.added.length, 1, label);
            assert.equal(result.added[0].tagName, "script", label);
            assert.equal(result.added[0].src, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js", label);
            assert.isFalse(result.added[0].async, "It is run in the order of the scripts which are added later " + label);
            assert.equal(result.added[0].nonce, "n1", label);
        });
    });

    it("loads the bundle from the folder in the loader's data-base-path attribute", () => {
        const cdnPath = "https://cdn.example.com/ts-utils/bundle/";

        const written = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": cdnPath, nonce: "n1" });
        assert.equal(written.url, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js", "The minified bundle for the minified loader");
        assert.deepEqual(written.written, ["<script src=\"" + written.url + "\" nonce=\"n1\"></script>"]);

        assert.equal(_runLoader([[Math, "trunc"]], { src: loaderUrl, "data-base-path": cdnPath }).url, cdnPath + "es5/ts-polyfills-utils.min.js", "The full bundle");
        assert.equal(_runLoader([[Object, "fromEntries"]], { src: bundleUrl + "ts-polyfills-utils-loader.js", "data-base-path": cdnPath }).url,
            cdnPath + "es6/ts-polyfills-utils-es2015.js", "The bundle for the loader which isn't minified");
        assert.equal(_runLoader([[Object, "hasOwn"]], { src: loaderUrl, "data-base-path": "https://cdn.example.com/ts-utils/bundle" }).url,
            cdnPath + "es2020/ts-polyfills-utils-es2020.min.js", "Without a trailing /");
        assert.equal(_runLoader([[Object, "hasOwn"]], { src: loaderUrl, "data-base-path": "/static/ts-utils/bundle" }).url,
            "/static/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.min.js", "A relative path (to the page)");

        const escaped = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": "https://cdn.example.com/a&b\"c" });
        assert.deepEqual(escaped.written, ["<script src=\"https://cdn.example.com/a&amp;b&quot;c/es2022/ts-polyfills-utils-es2022.min.js\"></script>"]);

        const added = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": cdnPath, async: true });
        assert.deepEqual(added.written, []);
        assert.equal(added.added.length, 1);
        assert.equal(added.added[0].src, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js");

        assert.equal(_runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": "" }).url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js",
            "An empty data-base-path uses the loader's location");
    });

    it("loaded from a CDN (unpkg or jsDelivr) it loads the bundle from the same CDN and version", () => {
        [
            "https://unpkg.com/@nevware21/ts-utils@1.2.3/bundle/",
            "https://unpkg.com/@nevware21/ts-utils/bundle/",
            "https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@1.2.3/bundle/",
            "https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@latest/bundle/",
            "https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@1/bundle/"
        ].forEach((cdnPath) => {
            // The URL which the browser loads (without the "es5/../" of the loader's folder)
            const es2022 = _runLoader([[Array.prototype, "with"]], { src: cdnPath + "es5/ts-polyfills-utils-loader.min.js?v=1#a" });
            assert.equal(new URL(es2022.url).href, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js", cdnPath);
            assert.equal(es2022.written.length, 1, cdnPath);

            const full = _runLoader([[Math, "trunc"]], { src: cdnPath + "es5/ts-polyfills-utils-loader.js" });
            assert.equal(new URL(full.url).href, cdnPath + "es5/ts-polyfills-utils.js", cdnPath);
        });
    });

    it("an inline loader (its code is in the page's script tag) loads the minified bundles from its data-base-path", () => {
        const cdnPath = "https://cdn.example.com/ts-utils/bundle/";

        const written = _runLoader([[Array.prototype, "with"]], { src: "", "data-base-path": cdnPath, nonce: "n1" });
        assert.equal(written.url, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js");
        assert.deepEqual(written.written, ["<script src=\"" + written.url + "\" nonce=\"n1\"></script>"]);

        assert.equal(_runLoader([[Math, "trunc"]], { src: "", "data-base-path": cdnPath }).url, cdnPath + "es5/ts-polyfills-utils.min.js", "The full bundle");
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: "", "data-base-path": "/static/ts-utils/bundle" }, { currentScript: undefined }).url,
            "/static/ts-utils/bundle/es2022/ts-polyfills-utils-es2022.min.js", "Without document.currentScript (eg. IE) the inline loader is the page's last script");

        const added = _runLoader([[Array.prototype, "with"]], { src: "", "data-base-path": cdnPath }, { readyState: "complete" });
        assert.deepEqual(added.written, []);
        assert.equal(added.added.length, 1);
        assert.equal(added.added[0].src, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js");

        [
            { src: "" },
            { src: "", "data-base-path": "" }
        ].forEach((script) => {
            const result = _runLoader([[Array.prototype, "with"]], script);
            const label = "Without a data-base-path it has no location " + JSON.stringify(script);
            assert.isNull(result.url, label);
            assert.deepEqual(result.written, [], label);
            assert.deepEqual(result.added, [], label);
        });
    });

    it("adds the bundle to the head when the browser ignores the write (eg. a loader which another script added) or it throws (eg. an XHTML page)", () => {
        [
            {
                write: () => {
                    // Ignored, the browser doesn't add the script
                }
            },
            {
                write: () => {
                    throw new Error("InvalidStateError");
                }
            }
        ].forEach((docProps, idx) => {
            [
                { src: loaderUrl, nonce: "n1" },
                { src: "", "data-base-path": "https://example.com/lib/bundle/", nonce: "n1" }
            ].forEach((script) => {
                const result = _runLoader([[Array.prototype, "with"]], script, docProps);
                const label = (idx ? "The write throws " : "The write is ignored ") + JSON.stringify(script);
                assert.equal(result.url, "https://example.com/lib/bundle/" + (script.src ? "es5/../" : "") + "es2022/ts-polyfills-utils-es2022.min.js", label);
                assert.equal(result.added.length, 1, label);
                assert.equal(result.added[0].src, result.url, label);
                assert.isFalse(result.added[0].async, label);
                assert.equal(result.added[0].nonce, "n1", label);
            });
        });
    });

    it("without document.currentScript (eg. IE) the loader is the last script with its file name or a data-base-path", () => {
        const appUrl = "https://example.com/js/app.js";
        const es2022 = bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js";

        // An async or defer loader, which another script is after
        const asyncLoader = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, async: true }, { currentScript: undefined }, appUrl);
        assert.equal(asyncLoader.url, es2022, "An async loader");
        assert.equal(asyncLoader.added.length, 1);
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: loaderUrl, defer: true }, { currentScript: undefined, readyState: "interactive" }, appUrl).url, es2022, "A defer loader");
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: bundleUrl + "ts-polyfills-utils-loader.js", async: true }, { currentScript: undefined }, appUrl).url,
            bundleUrl + "../es2022/ts-polyfills-utils-es2022.js", "The loader which isn't minified");

        // A renamed loader file with a data-base-path
        const cdnPath = "https://cdn.example.com/ts-utils/bundle/";
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: "https://example.com/js/polyfills.min.js", async: true, "data-base-path": cdnPath }, { currentScript: undefined }, appUrl).url,
            cdnPath + "es2022/ts-polyfills-utils-es2022.min.js", "A renamed loader file with a data-base-path");

        // A renamed loader file without a data-base-path is the page's last script while the page is parsed (so it must
        // be loaded without async or defer), and after it is parsed it isn't found (rather than another script being used)
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: "https://example.com/js/polyfills.min.js" }, { currentScript: undefined }).url,
            "https://example.com/js/../es2022/ts-polyfills-utils-es2022.min.js", "A renamed loader file while the page is parsed");

        const notFound = _runLoader([[Array.prototype, "with"]], { src: "https://example.com/js/polyfills.min.js", defer: true }, { currentScript: undefined, readyState: "interactive" }, appUrl);
        assert.isNull(notFound.url, "A renamed loader file after the page is parsed isn't found");
        assert.deepEqual(notFound.written, []);
        assert.deepEqual(notFound.added, []);
    });

    it("without document.currentScript (eg. IE) a script whose file name only ends with the loader's isn't the loader", () => {
        const result = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, async: true }, { currentScript: undefined }, "https://example.com/js/my-ts-polyfills-utils-loader.js");
        assert.equal(result.url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js");
    });

    it("loads the full bundle for any missing function when the Symbol is another library's polyfill (eg. core-js on IE 11)", () => {
        const gbl: any = getGlobal();
        const orgSymbol = gbl.Symbol;
        let result: any;

        // The library also added the ES2015 to ES2022 functions, its symbols are objects
        gbl.Symbol = function() {
            // Not called
        };
        gbl.Symbol.iterator = {};
        try {
            result = _runLoader([[Array.prototype, "with"]], { src: loaderUrl });
        } finally {
            gbl.Symbol = orgSymbol;
        }

        assert.equal(result.url, bundleUrl + "../es5/ts-polyfills-utils.min.js");
    });

    it("an inline loader with an async or defer attribute writes the bundle (as an inline script is run while the page is parsed)", () => {
        const cdnPath = "https://cdn.example.com/ts-utils/bundle/";

        [
            { async: true },
            { defer: true }
        ].forEach((attrs) => {
            const result = _runLoader([[Array.prototype, "with"]], Object.assign({ src: "", "data-base-path": cdnPath }, attrs));
            const label = JSON.stringify(attrs);
            assert.deepEqual(result.written, ["<script src=\"" + cdnPath + "es2022/ts-polyfills-utils-es2022.min.js\"></script>"], label);
            assert.deepEqual(result.added, [], label);
        });
    });

    it("removes the spaces around the data-base-path, so one with only spaces is the same as none", () => {
        const cdnPath = "https://cdn.example.com/ts-utils/bundle/";

        assert.equal(_runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": " \t" + cdnPath + "\n " }).url, cdnPath + "es2022/ts-polyfills-utils-es2022.min.js");
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": " /static/ts-utils/bundle " }).url, "/static/ts-utils/bundle/es2022/ts-polyfills-utils-es2022.min.js",
            "Without a trailing /");
        assert.equal(_runLoader([[Array.prototype, "with"]], { src: loaderUrl, "data-base-path": "  " }).url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js",
            "Only spaces uses the loader's location");
        assert.isNull(_runLoader([[Array.prototype, "with"]], { src: "", "data-base-path": "  " }).url, "An inline loader with only spaces loads nothing");
    });

    it("adds the loader's nonce attribute when it has no nonce property (eg. Firefox before 75), and removes a hash from the loader's URL", () => {
        const nonceAttr = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, getAttribute: (name: string) => name === "nonce" ? "n1" : null });
        assert.deepEqual(nonceAttr.written, ["<script src=\"" + bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js\" nonce=\"n1\"></script>"]);

        assert.equal(_runLoader([[Array.prototype, "with"]], { src: bundleUrl + "ts-polyfills-utils-loader.js#a/b.min.js" }).url, bundleUrl + "../es2022/ts-polyfills-utils-es2022.js",
            "Only a hash");
    });

    it("doesn't use another element as the loader's script tag (one named currentScript replaces document.currentScript)", () => {
        const otherSite = "https://other.example.com/bundle/";
        const getBasePath = (name: string): string => name === "data-base-path" ? otherSite : null;
        const bundle = bundleUrl + "../es2022/ts-polyfills-utils-es2022.min.js";

        [
            // eg. <img name="currentScript" src="https://other.example.com/bundle/es5/a.js">
            { tagName: "IMG", src: otherSite + "es5/a.js", getAttribute: (): string => null },
            { tagName: "IMG", src: "", getAttribute: getBasePath },
            // A form, whose input named tagName replaces its tagName
            { tagName: { value: "SCRIPT" }, getAttribute: getBasePath }
        ].forEach((element, idx) => {
            const label = "Element " + idx;
            const written = _runLoader([[Array.prototype, "with"]], { src: loaderUrl }, { currentScript: element });
            assert.deepEqual(written.written, ["<script src=\"" + bundle + "\"></script>"], label);
            assert.deepEqual(written.added, [], label);

            const added = _runLoader([[Array.prototype, "with"]], { src: loaderUrl, async: true }, { currentScript: element }, "https://example.com/js/app.js");
            assert.deepEqual(added.written, [], label);
            assert.equal(added.added.length, 1, label);
            assert.equal(added.added[0].src, bundle, label);

            const notFound = _runLoader([[Array.prototype, "with"]], { src: "https://example.com/js/polyfills.js", defer: true }, { currentScript: element, readyState: "interactive" });
            assert.isNull(notFound.url, label + ", a renamed loader which isn't found loads nothing");
        });
    });

    it("adds the bundle to the document's element without a head", () => {
        const added: any[] = [];
        const result = _runLoader([[Array.prototype, "with"]], { src: loaderUrl }, { readyState: "complete", head: undefined, documentElement: {
            appendChild: (el: any) => added.push(el)
        } });

        assert.equal(added.length, 1);
        assert.equal(added[0].src, result.url);
        assert.isUndefined(added[0].nonce, "Without a nonce it isn't set");
    });

    it("loads nothing without Symbol when the full bundle has been loaded (it registered its Symbol polyfill)", () => {
        const gblCfg = _getGlobalConfig();
        const saved = gblCfg.sym;

        // Like IE 9 and 10, which have no Symbol and can't have Object.setPrototypeOf after the full bundle is run
        gblCfg.sym = saved || function() {
            // Not called
        };

        try {
            const result = _runLoader([[getGlobal(), "Symbol"], [Object, "setPrototypeOf"]], { src: loaderUrl });
            assert.isNull(result.url);
            assert.deepEqual(result.written, []);
            assert.deepEqual(result.added, []);
        } finally {
            gblCfg.sym = saved;
        }

        // Without the registered polyfill (eg. the global config of the ES5 build in the page's app) it loads the full bundle
        assert.isUndefined(gblCfg.sym);
        assert.equal(_runLoader([[getGlobal(), "Symbol"]], { src: loaderUrl }).url, bundleUrl + "../es5/ts-polyfills-utils.min.js");
    });
});
