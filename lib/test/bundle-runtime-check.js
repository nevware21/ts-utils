/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

// Runs the built bundles and dist modules (run "npm run build" first) to check what the unit tests can't, as they use
// the source: a minifier or bundler removing a call (eg. one which only updates module variables) or changing the
// behaviour (eg. dropping "use strict") has been missed by the unit tests before. It checks that:
// - the polyfills bundles (ts-polyfills-utils.js and .min.js) install working, non-enumerable polyfills in a runtime
//   without the native functions (also on a page with an AMD loader), add their exports to the main bundle's namespace
//   (rather than replacing it) and run when imported by a Rollup bundle (which treats them as a module, so their
//   top-level `this` is undefined)
// - each main bundle (es5 / es6, umd / iife, min / not min) only adds the expected globals, keeps "use strict" and
//   that isUnsafeTarget, objExtend and the timeout overrides work
// - two copies of the ES5 build in a runtime without Symbol use the same well-known symbols
// - no dist or bundle code contains non-ASCII characters
// - a consumer bundled from the dist modules with esbuild (minified) and Rollup works, and esbuild keeps an import of
//   the polyfills bundle (the package.json "sideEffects") while still tree-shaking the main bundle
// - the package resolved by its name through the package.json "exports" map, with no condition, with each build's
//   condition and with more than one (the latest build is used): Node's import and require load the same copy of the
//   build's dist main module and find a file by its path ("./*"), Rollup (with the node-resolve plugin and the node
//   condition, which a bundler's node target sets) selects the build's dist module, esbuild (with the neutral platform,
//   which sets neither the module nor the node condition) the dist module for an import and the dist main module for a
//   require(), esbuild (with its default conditions, or the module condition added) one copy, the dist module, for a
//   bundle which both imports and requires the package, and TypeScript (with the bundler module resolution) the types
// - each dist main module has the exports and the code of its build's dist module, only adding the UMD wrapper
// - the package.json fields which a bundler or tool that doesn't read "exports" uses (main, module, types and the esnext
//   fields) name their build's files, and its "sideEffects" names the polyfills bundles
//
// Each check runs in a new VM realm (context), so the native functions can be removed without affecting this script.
//
// Usage:
//   npm run bundle-check

"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");
const esbuild = require("esbuild");
const ts = require("typescript");
const childProcess = require("child_process");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");

const repoRoot = path.resolve(__dirname, "../..");
const libRoot = path.join(repoRoot, "lib");

const CYAN = "\x1b[36m";
const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

// The polyfills bundles
const polyfillBundles = [
    "bundle/es5/ts-polyfills-utils.js",
    "bundle/es5/ts-polyfills-utils.min.js"
];

// The main bundles, which add the "nevware21" global
const mainBundles = [
    "bundle/es5/umd/ts-utils.js",
    "bundle/es5/umd/ts-utils.min.js",
    "bundle/es5/iife/ts-utils.js",
    "bundle/es5/iife/ts-utils.min.js",
    "bundle/es6/umd/ts-utils.js",
    "bundle/es6/umd/ts-utils.min.js",
    "bundle/es6/iife/ts-utils.js",
    "bundle/es6/iife/ts-utils.min.js"
];

// The dist modules used by the consumer builds
const distModules = {
    es5: "dist/es5/mod/ts-utils.js",
    es6: "dist/es6/mod/ts-utils.js",
    es2020: "dist/es2020/mod/ts-utils.js",
    es2022: "dist/es2022/mod/ts-utils.js",
    esnext: "dist/esnext/mod/ts-utils.js"
};

// The package.json fields which a bundler or tool that doesn't read "exports" uses (eg. webpack 4, Rollup's node-resolve
// before v11 and TypeScript's node10 module resolution), and the file which each must name
const packageFields = {
    main: "dist/es5/main/ts-utils.js",
    module: "dist/es5/mod/ts-utils.js",
    types: "dist/types/ts-utils.d.ts",
    esnext: "dist/es6/mod/ts-utils.js",
    "esnext:main": "dist/es6/main/ts-utils.js",
    "esnext:module": "dist/es6/mod/ts-utils.js"
};

// The package.json "exports" map conditions and the build which they select: without a condition it is the ES5 build,
// and with more than one it is the latest build (eg. the Angular CLI's esbuild builder sets es2020 and es2015)
const conditionBuilds = [
    [[], "es5"],
    [["es2015"], "es6"],
    [["es2020"], "es2020"],
    [["es2022"], "es2022"],
    [["esnext"], "esnext"],
    [["es2015", "es2020"], "es2020"],
    [["es2015", "es2020", "es2022", "esnext"], "esnext"]
];

// Run as an ES module in lib/ (by Node with the conditions), it imports and requires the package by its name, which Node
// resolves through lib/package.json's "exports" map (as a package can import itself by its name), and returns the files
// (also of a file required by its path), whether both loaded the same copy and the export names. It needs Node 18.19+ or
// 20.6+ (an older Node has no import.meta.resolve without a flag), so with an older Node each "Node resolves the
// package" row fails and the Node rows after it are skipped
const nodeResolveScript = [
    "import { createRequire } from \"module\";",
    "import { fileURLToPath } from \"url\";",
    "const req = createRequire(import.meta.url);",
    "const imported = await import(\"@nevware21/ts-utils\");",
    "const required = req(\"@nevware21/ts-utils\");",
    "console.log(JSON.stringify({",
    "    import: fileURLToPath(import.meta.resolve(\"@nevware21/ts-utils\")),",
    "    require: req.resolve(\"@nevware21/ts-utils\"),",
    "    byPath: req.resolve(\"@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.js\"),",
    "    oneCopy: imported.default === required,",
    "    names: Object.keys(required)",
    "}));"
].join("\n");

// The files which must not contain non-ASCII characters (outside of comments)
const asciiOnlyFiles = [
    "dist/es5/main/ts-utils.js",
    "dist/es5/mod/ts-utils.js",
    "dist/es6/main/ts-utils.js",
    "dist/es6/mod/ts-utils.js",
    "dist/es2020/main/ts-utils.js",
    "dist/es2020/mod/ts-utils.js",
    "dist/es2022/main/ts-utils.js",
    "dist/es2022/mod/ts-utils.js",
    "dist/esnext/main/ts-utils.js",
    "dist/esnext/mod/ts-utils.js"
].concat(mainBundles, polyfillBundles);

// The globals a main bundle may add
const allowedGlobals = ["nevware21", "__tsUtils$gblCfg"];

// The native functions removed from the realm before a polyfills bundle is loaded, like a runtime (eg. ES5) without them
const removedNatives = {
    "Object": ["entries", "values", "fromEntries", "is", "hasOwn"],
    "Array": ["from"],
    "Array.prototype": ["includes", "at", "fill", "find", "findIndex", "findLast", "findLastIndex", "flatMap", "with"],
    "String.prototype": ["startsWith", "endsWith", "padStart", "padEnd", "includes", "trimStart", "trimEnd", "replaceAll", "at"]
};

// The expressions run (and their expected results) after a polyfills bundle is loaded
const polyfillChecks = [
    // Static functions are called with their arguments as-is
    ["Object.entries({ a: 1 })", [["a", 1]]],
    ["Object.values({ a: 1 })", [1]],
    ["Object.fromEntries([['a', 1]])", { a: 1 }],
    ["Object.is(NaN, NaN)", true],
    ["Object.hasOwn({ a: 1 }, 'a')", true],
    ["Array.from({ length: 2, 0: 'a', 1: 'b' })", ["a", "b"]],
    ["Array.from('ab', function (value, idx) { return value + idx; })", ["a0", "b1"]],

    // An empty slot of a sparse array is an own undefined value (#644), and an iterator function which isn't a function
    // throws a TypeError (rather than the value being used as an array-like), like the native function
    ["(function () { var r = Array.from([1, , 3]); return r.length + ':' + (1 in r) + ':' + r[1]; })()", "3:true:undefined"],
    ["(function () { var v = { length: 1, 0: 'a' }; v[Symbol.iterator] = true; try { Array.from(v); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],

    // Array.from adds each value as an own property, even when Array.prototype has a setter for the index, like the
    // native function (the setter is removed again before the result is returned)
    ["(function () { var calls = 0; Object.defineProperty(Array.prototype, '0', { set: function () { calls++; }, configurable: true }); try { var r = Array.from(['a']); return calls + ':' + Object.prototype.hasOwnProperty.call(r, '0') + ':' + r[0]; } finally { delete Array.prototype[0]; } })()", "0:true:a"],

    // String.prototype.includes converts the value (eg. an array) to a string, like the native function
    ["String.prototype.includes.call(['abc'], 'b')", true],

    // Prototype functions are called with the instance as the first argument
    ["[1, NaN].includes(NaN)", true],
    ["[1, 2, 3].at(-1)", 3],
    ["[1, 2, 3].fill(0, 1)", [1, 0, 0]],
    ["[1, 2, 3].find(function (value) { return value > 1; })", 2],
    ["[1, 2, 3].findIndex(function (value) { return value > 1; })", 1],
    ["[1, 2, 3].findLast(function (value) { return value < 3; })", 2],
    ["[1, 2, 3].findLastIndex(function (value) { return value < 3; })", 1],
    ["[1, [2], 3].flatMap(function (value) { return value; })", [1, 2, 3]],
    ["[1, 2, 3].with(1, 5)", [1, 5, 3]],
    ["'abc'.startsWith('ab')", true],
    ["'abc'.endsWith('bc')", true],
    ["'abc'.padStart(5, '-')", "--abc"],
    ["'abc'.padEnd(5, '-')", "abc--"],
    ["'abc'.includes('b')", true],
    ["'  abc  '.trimStart()", "abc  "],
    ["'  abc  '.trimEnd()", "  abc"],
    ["'a.b.c'.replaceAll('.', '-')", "a-b-c"],
    ["'abc'.at(-1)", "c"],

    // The string polyfills work with a String object and convert a value which is not a string, like the native
    // functions (this is a String object when a function is called from a String object, or in sloppy mode)
    ["new String('abc').startsWith('ab')", true],
    ["new String('abc').endsWith('bc')", true],
    ["new String('abc').padStart(5, '-')", "--abc"],
    ["new String('abc').padEnd(5, '-')", "abc--"],
    ["new String('abc').includes('b')", true],
    ["new String('  abc  ').trimStart()", "abc  "],
    ["new String('  abc  ').trimEnd()", "  abc"],
    ["new String('a.b.c').replaceAll('.', '-')", "a-b-c"],
    ["new String('abc').at(-1)", "c"],
    ["String.prototype.startsWith.call(123, '12')", true],
    ["String.prototype.endsWith.call(123, '23')", true],

    // A null or undefined this throws a TypeError, like the native functions (in sloppy mode it would be the global)
    ["(function () { try { String.prototype.startsWith.call(null, 'a'); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],
    ["(function () { try { Array.prototype.includes.call(undefined, 1); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],

    // A RegExp searchString throws a TypeError, like the native functions
    ["(function () { try { 'abc'.startsWith(/a/); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],
    ["(function () { try { 'abc'.endsWith(/c/); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],

    // Like the native functions the polyfills are not enumerable, so for...in doesn't include them
    ["(function () { var keys = []; for (var key in [1]) { keys.push(key); } return keys; })()", ["0"]],
    ["(function () { var keys = []; for (var key in new String('a')) { keys.push(key); } return keys; })()", ["0"]],
    ["(function (desc) { return [desc.writable, desc.enumerable, desc.configurable]; })(Object.getOwnPropertyDescriptor(Object, 'entries'))", [true, false, true]],
    ["(function (desc) { return [desc.writable, desc.enumerable, desc.configurable]; })(Object.getOwnPropertyDescriptor(Array.prototype, 'includes'))", [true, false, true]]
];

// The expressions run (and their expected results) after a main bundle is loaded, where u is the ts-utils namespace
const mainBundleChecks = [
    // The built-in prototypes, including those from the class names list and the %TypedArray% prototype
    ["u.isUnsafeTarget(Object.prototype)", true],
    ["u.isUnsafeTarget(TypeError.prototype)", true],
    ["u.isUnsafeTarget(Map.prototype)", true],
    ["u.isUnsafeTarget(Promise.prototype)", true],
    ["u.isUnsafeTarget(Uint8Array.prototype)", true],
    ["u.isUnsafeTarget(Object.getPrototypeOf(Uint8Array.prototype))", true],
    ["u.isUnsafeTarget({})", false],
    ["(u.objExtend(Map.prototype, { polluted: 1 }), Map.prototype.polluted)", undefined]
];

let failures = 0;

/**
 * Reports the result of a check
 * @param {string} label - What was checked
 * @param {boolean} passed - Whether the check passed
 * @param {string} [details] - The details to report when it failed
 */
function check(label, passed, details) {
    if (passed) {
        console.log("  " + GREEN + "ok" + RESET + "    " + label);
    } else {
        failures++;
        console.log("  " + RED + "FAIL" + RESET + "  " + label + (details ? " - " + details : ""));
    }
}

/**
 * Runs the code in the realm, returning the result (as JSON so it can be compared outside of the realm) or the error
 * @param {object} realm - The VM context to run the code in
 * @param {string} code - The expression to run
 * @returns {{ json?: string, error?: string }}
 */
function runInRealm(realm, code) {
    try {
        return { json: vm.runInContext("JSON.stringify(" + code + ")", realm) };
    } catch (e) {
        return { error: e.name + ": " + e.message };
    }
}

/**
 * Runs the function in the realm, the function is converted to its source, so it can't use any of the variables of
 * this script and is called with the realm's global as this
 * @param {object} realm - The VM context to run the function in
 * @param {Function} fn - The function to run
 * @returns {{ json?: string, error?: string }}
 */
function runFnInRealm(realm, fn) {
    return runInRealm(realm, "(" + fn.toString() + ").call(this)");
}

/**
 * Runs each [expression, expected] check in the realm
 * @param {object} realm - The VM context to run the expressions in
 * @param {Array} checks - The [expression, expected] checks
 * @param {(expr: string) => string} [wrap] - Returns the code to run for the expression
 */
function runChecks(realm, checks, wrap) {
    checks.forEach(([expr, expected]) => {
        const result = runInRealm(realm, wrap ? wrap(expr) : expr);
        const expectedJson = JSON.stringify(expected);
        check(expr + " is " + expectedJson, !result.error && result.json === expectedJson, result.error || "returned " + result.json);
    });
}

/**
 * Removes the native functions (removedNatives) from the realm
 * @param {object} realm - The VM context to remove the functions from
 */
function removeNatives(realm) {
    Object.keys(removedNatives).forEach((target) => {
        removedNatives[target].forEach((name) => {
            vm.runInContext("delete " + target + "." + name + ";", realm);
        });
    });
}

/**
 * Returns the names of the realm's global properties
 * @param {object} realm - The VM context
 * @returns {string[]}
 */
function getGlobalNames(realm) {
    return JSON.parse(vm.runInContext("JSON.stringify(Object.getOwnPropertyNames(this))", realm));
}

/**
 * Checks that a class which is defined after the first isUnsafeTarget() call (eg. by a polyfill) is identified, run
 * in a realm where WeakRef was removed before the bundle was loaded
 */
function lateClassCheck() {
    var u = this.nevware21["ts-utils"];
    var first = u.isUnsafeTarget({});

    // Like a WeakRef polyfill
    var LateClass = function () {};
    this.WeakRef = LateClass;

    return [first, u.isUnsafeTarget(LateClass.prototype)];
}

/**
 * Checks that the timeout overrides are used without a global setTimeout and clearTimeout
 */
function timeoutOverridesCheck() {
    var u = this.nevware21["ts-utils"];
    var calls = [];
    var timer = u.scheduleTimeoutWith([
        function (callback, timeout) {
            calls.push("set " + timeout);
            return 42;
        },
        function (id) {
            calls.push("clear " + id);
        }
    ], function () {}, 10);

    timer.cancel();

    return calls;
}

/**
 * The checks run by a consumer bundled (with esbuild and Rollup) from the dist modules, where WeakRef was removed
 * from the realm before it is loaded
 * @param {Function} isUnsafeTarget - The bundled isUnsafeTarget function
 * @param {Function} objExtend - The bundled objExtend function
 */
function consumerChecks(isUnsafeTarget, objExtend) {
    var results = {
        "TypeError.prototype is unsafe": isUnsafeTarget(TypeError.prototype),
        "Map.prototype is unsafe": isUnsafeTarget(Map.prototype),
        "%TypedArray%.prototype is unsafe": isUnsafeTarget(Object.getPrototypeOf(Uint8Array.prototype)),
        "{} is not unsafe": !isUnsafeTarget({})
    };

    objExtend(Map.prototype, { polluted: 1 });
    results["objExtend doesn't change Map.prototype"] = Map.prototype.polluted === undefined;

    // Like a WeakRef polyfill, defined after the first isUnsafeTarget() call
    var LateClass = function () {};
    globalThis.WeakRef = LateClass;
    results["a class defined later is unsafe"] = isUnsafeTarget(LateClass.prototype);

    globalThis.__consumerResults = results;
}

/**
 * Checks the polyfills bundles in a realm without the native functions
 */
function checkPolyfillBundles() {
    polyfillBundles.forEach((file) => {
        console.log(CYAN + file + RESET);
        const code = fs.readFileSync(path.join(libRoot, file), "utf8");
        check("keeps \"use strict\"", hasUseStrictDirective(code));

        const realm = vm.createContext({});
        removeNatives(realm);
        vm.runInContext(code, realm);

        Object.keys(removedNatives).forEach((target) => {
            const missing = removedNatives[target].filter((name) => runInRealm(realm, "typeof " + target + "." + name).json !== "\"function\"");
            check("installs " + target + " " + removedNatives[target].join(", "), missing.length === 0, "missing " + missing.join(", "));
        });

        runChecks(realm, polyfillChecks);

        // A runtime without Symbol (eg. IE), checks the polyfills bundle in a realm without Symbol, where a String object has no iterator function, so it
        // is split into its code points like a string (the surrogate pair is created in the realm, as this file is ASCII)
        const noSymbolRealm = vm.createContext({});
        removeNatives(noSymbolRealm);
        vm.runInContext("delete Symbol;", noSymbolRealm);
        vm.runInContext(code, noSymbolRealm);
        runChecks(noSymbolRealm, [
            ["typeof Symbol", "undefined"],
            ["Array.from(new String('a' + String.fromCharCode(0xD83D, 0xDE00) + 'b')).length", 3],
            ["Array.from('a' + String.fromCharCode(0xD83D, 0xDE00) + 'b').length", 3],
            ["Array.from({ length: 2, 0: 'a', 1: 'b' })", ["a", "b"]]
        ]);

        // A runtime without the ES5 Object.getOwnPropertyNames and Object.keys (eg. ES3 with a bind shim), the installed
        // Object.entries and Object.values use the Object.getOwnPropertyNames polyfill which the bundle installs (there was
        // no native one when the bundle was loaded)
        const noEs5KeysRealm = vm.createContext({});
        removeNatives(noEs5KeysRealm);
        vm.runInContext("delete Object.getOwnPropertyNames; delete Object.keys;", noEs5KeysRealm);
        vm.runInContext(code, noEs5KeysRealm);
        runChecks(noEs5KeysRealm, [
            ["typeof Object.getOwnPropertyNames", "function"],
            ["Object.keys({ a: 1, b: 2 })", ["a", "b"]],
            ["Object.entries({ a: 1, b: 2 })", [["a", 1], ["b", 2]]],
            ["Object.values({ a: 1, b: 2 })", [1, 2]]
        ]);

        // Two copies of the ES5 build in one realm without Symbol (eg. one in an application's bundle and another in a
        // library's) use the same well-known symbols, as they are kept in the global registry, so an iterable which one copy
        // creates is iterable to the other
        const copiesRealm = vm.createContext({});
        const es5Code = fs.readFileSync(path.join(libRoot, "dist/es5/main/ts-utils.js"), "utf8");
        removeNatives(copiesRealm);
        vm.runInContext("delete Symbol; var module = { exports: {} }; var exports = module.exports;", copiesRealm);
        vm.runInContext(es5Code, copiesRealm);
        vm.runInContext("var firstCopy = module.exports; firstCopy.getKnownSymbol('iterator'); module = { exports: {} }; exports = module.exports;", copiesRealm);
        vm.runInContext(es5Code, copiesRealm);
        console.log("  two copies of dist/es5/main/ts-utils.js");
        runChecks(copiesRealm, [
            ["a !== b && a.getKnownSymbol('iterator') === b.getKnownSymbol('iterator')", true],
            ["(function () { var i = 0; var r = []; var it = a.createIterable({ n: function () { this.v = ++i; return i > 2; } }); b.iterForOf(it, function (value) { r.push(value); }); return [b.isIterable(it), r]; })()",
                [true, [1, 2]]],
            ["(function () { var i = 0; var r = []; var it = b.createIterable({ n: function () { this.v = ++i; return i > 2; } }); a.iterForOf(it, function (value) { r.push(value); }); return [a.isIterable(it), r]; })()",
                [true, [1, 2]]]
        ], (expr) => "(function (a, b) { return " + expr + "; })(firstCopy, module.exports)");

        // Loaded after a main bundle (eg. both with a script tag), its exports are added to the main bundle's namespace
        // rather than replacing it
        const withMainRealm = vm.createContext({});
        removeNatives(withMainRealm);
        vm.runInContext(fs.readFileSync(path.join(libRoot, "bundle/es5/umd/ts-utils.min.js"), "utf8"), withMainRealm);
        vm.runInContext(code, withMainRealm);
        runChecks(withMainRealm, [
            ["typeof nevware21['ts-utils'].isString", "function"],
            ["typeof nevware21['ts-utils'].polyArrAt", "function"],
            ["'a'.padStart(3, '-')", "--a"]
        ]);

        // A page with an AMD loader (eg. RequireJS), loading the bundle with a script tag still installs the polyfills
        // (rather than only registering an anonymous AMD module, which the loader rejects)
        const amdRealm = vm.createContext({});
        removeNatives(amdRealm);
        vm.runInContext("var defineCalls = 0; var define = function () { defineCalls++; }; define.amd = {};", amdRealm);
        vm.runInContext(code, amdRealm);
        runChecks(amdRealm, [
            ["defineCalls", 0],
            ["'a'.padStart(3, '-')", "--a"],
            ["typeof nevware21['ts-utils'].polyArrAt", "function"]
        ]);
    });
}

/**
 * Checks that an import of each polyfills bundle bundled by Rollup runs and installs the polyfills, Rollup treats the
 * bundle as a module (as does any bundler without a CommonJS plugin), so its top-level `this` is undefined
 */
async function checkPolyfillImports() {
    console.log(CYAN + "polyfills bundles imported by a Rollup bundle" + RESET);
    for (const file of polyfillBundles) {
        const code = await rollupBundle("import \"" + toImportPath(path.join(libRoot, file)) + "\";");
        const realm = vm.createContext({});
        removeNatives(realm);

        let error = null;
        try {
            vm.runInContext(code, realm);
        } catch (e) {
            error = e.name + ": " + e.message;
        }

        check("an import of " + file + " runs", !error, error);
        if (!error) {
            runChecks(realm, [
                ["'a'.padStart(3, '-')", "--a"],
                ["[1, 2, 3].at(-1)", 3]
            ]);
        }
    }
}

/**
 * Checks the main bundles
 */
function checkMainBundles() {
    mainBundles.forEach((file) => {
        console.log(CYAN + file + RESET);
        const code = fs.readFileSync(path.join(libRoot, file), "utf8");
        check("keeps \"use strict\"", hasUseStrictDirective(code));

        const realm = vm.createContext({});
        const before = getGlobalNames(realm);
        vm.runInContext(code, realm);
        const added = getGlobalNames(realm).filter((name) => before.indexOf(name) === -1);
        check("only adds the expected globals " + JSON.stringify(added), added.every((name) => allowedGlobals.indexOf(name) !== -1));

        runChecks(realm, mainBundleChecks, (expr) => "(function (u) { return " + expr + "; })(nevware21['ts-utils'])");

        // A class defined after the first check
        const lateRealm = vm.createContext({});
        vm.runInContext("delete this.WeakRef;", lateRealm);
        vm.runInContext(code, lateRealm);
        const late = runFnInRealm(lateRealm, lateClassCheck);
        check("a class defined after the first isUnsafeTarget() call is identified", late.json === "[false,true]", late.error || "returned " + late.json);

        // The timeout overrides without the global timers (a VM realm doesn't have them, they are removed in case it does)
        const timerRealm = vm.createContext({});
        vm.runInContext("delete this.setTimeout; delete this.clearTimeout;", timerRealm);
        vm.runInContext(code, timerRealm);
        const timers = runFnInRealm(timerRealm, timeoutOverridesCheck);
        check("scheduleTimeoutWith uses the overrides without a global setTimeout", timers.json === "[\"set 10\",\"clear 42\"]", timers.error || "returned " + timers.json);
    });
}

/**
 * Returns whether the code has a "use strict" directive, as the first statement of the program or of a function body,
 * rather than only containing the string (eg. as the value of a variable)
 * @param {string} code - The code to check
 * @returns {boolean}
 */
function hasUseStrictDirective(code) {
    // A block comment is matched with the "unrolled" pattern (\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/), which can't continue
    // past the first "*/", so (unlike a lazy [\s\S]*?) there is only one way to match a run of comments and a string
    // which isn't a directive (eg. many "*//*") fails in linear time rather than exponential time
    return /^\s*(?:\/\*[^*]*\*+(?:[^/*][^*]*\*+)*\/\s*|\/\/[^\n]*\n\s*)*["']use strict["']/.test(code) ||
        /(?:function\b[^(){};]*\([^)]*\)|=>)\s*\{\s*["']use strict["']\s*[;,}\r\n]/.test(code);
}

/**
 * Returns the first token of the code (not a comment) which contains a non-ASCII character, the code is parsed so a
 * comment is never checked (even on a line with code) while the raw text of every string, regular expression and
 * template is (including the code on a line which starts with a comment)
 * @param {string} code - The code to check
 * @returns {string | null} The token, or null when the code is ASCII only
 */
function findNonAsciiToken(code) {
    const sourceFile = ts.createSourceFile("bundle.js", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    let found = null;

    function visit(node) {
        // A JSDoc comment is a node of a JavaScript file, so it is skipped like the other comments (which are trivia)
        if (found || (node.kind >= ts.SyntaxKind.FirstJSDocNode && node.kind <= ts.SyntaxKind.LastJSDocNode)) {
            return;
        }

        const children = node.getChildren(sourceFile);
        if (!children.length && /[^\x00-\x7F]/.test(node.getText(sourceFile))) {
            found = node.getText(sourceFile);
        }

        children.forEach(visit);
    }

    visit(sourceFile);

    return found;
}

/**
 * Checks that the dist and bundle code (outside of comments) is ASCII only
 */
function checkAsciiOnly() {
    console.log(CYAN + "ASCII only code" + RESET);
    asciiOnlyFiles.forEach((file) => {
        const nonAscii = findNonAsciiToken(fs.readFileSync(path.join(libRoot, file), "utf8"));
        check(file, !nonAscii, nonAscii ? nonAscii.substring(0, 80) : "");
    });
}

/**
 * Returns the path with forward slashes, for an import
 * @param {string} value - The path
 * @returns {string}
 */
function toImportPath(value) {
    return value.split(path.sep).join("/");
}

/**
 * Bundles the source (an entry module) with esbuild
 * @param {string} source - The entry module source
 * @param {string} format - The output format
 * @returns {string} The bundled code
 */
function esbuildBundle(source, format) {
    return esbuild.buildSync({
        stdin: { contents: source, resolveDir: repoRoot },
        bundle: true,
        minify: true,
        format: format,
        write: false,
        logLevel: "silent"
    }).outputFiles[0].text;
}

/**
 * Bundles the source (an entry module) with Rollup
 * @param {string} source - The entry module source
 * @returns {Promise<string>} The bundled code
 */
async function rollupBundle(source) {
    const bundle = await rollup({
        input: "entry",
        plugins: [{
            name: "entry",
            resolveId: (id) => id === "entry" ? id : null,
            load: (id) => id === "entry" ? source : null
        }],
        onwarn: () => {}
    });

    return (await bundle.generate({ format: "iife" })).output[0].code;
}

/**
 * Checks that esbuild keeps an import of the polyfills bundles (package.json "sideEffects") and still tree-shakes the
 * main bundle
 */
function checkSideEffects() {
    console.log(CYAN + "package.json sideEffects (esbuild)" + RESET);
    polyfillBundles.forEach((file) => {
        const code = esbuildBundle("import \"" + toImportPath(path.join(libRoot, file)) + "\";", "esm");
        check("an import of " + file + " is kept (" + code.length + " bytes)", code.length > 5000);
    });

    const mainModule = toImportPath(path.join(libRoot, distModules.es5));
    const used = esbuildBundle("import { isString } from \"" + mainModule + "\"; console.log(isString(1));", "esm");
    check("the main module is tree-shaken (" + used.length + " bytes)", used.length < 1000);

    const unused = esbuildBundle("import \"" + mainModule + "\";", "esm");
    check("an unused import of the main module is removed (" + unused.length + " bytes)", unused.length < 100);
}

/**
 * Checks a consumer of isUnsafeTarget and objExtend bundled from each dist module with esbuild (minified) and Rollup
 */
async function checkConsumers() {
    for (const build of Object.keys(distModules)) {
        console.log(CYAN + "consumer of " + distModules[build] + RESET);
        const source = "import { isUnsafeTarget, objExtend } from \"" + toImportPath(path.join(libRoot, distModules[build])) + "\";\n" +
            "(" + consumerChecks.toString() + ")(isUnsafeTarget, objExtend);";

        const bundles = [
            ["esbuild --minify", esbuildBundle(source, "iife")],
            ["rollup", await rollupBundle(source)]
        ];

        bundles.forEach(([name, code]) => {
            const realm = vm.createContext({});
            vm.runInContext("delete this.WeakRef;", realm);
            let results;
            try {
                vm.runInContext(code, realm);
                results = JSON.parse(vm.runInContext("JSON.stringify(__consumerResults)", realm));
            } catch (e) {
                check(name + " bundle runs", false, e.name + ": " + e.message);
                return;
            }

            Object.keys(results).forEach((key) => {
                check(name + ": " + key, results[key] === true);
            });
        });
    }
}

async function main() {
    // The fields of lib/package.json (the published one) which a bundler or tool that doesn't read "exports" uses. They
    // are checked first, as a later check stops at the first file which doesn't exist
    console.log(CYAN + "package.json fields" + RESET);
    const libPackage = JSON.parse(fs.readFileSync(path.join(libRoot, "package.json"), "utf8"));
    Object.keys(packageFields).forEach((field) => {
        const file = packageFields[field];
        const exists = fs.existsSync(path.join(libRoot, file));
        check("lib/package.json's " + field + " is ./" + file, exists && libPackage[field] === "./" + file,
            "it is " + JSON.stringify(libPackage[field]) + (exists ? "" : " and " + file + " doesn't exist"));
    });

    // Without its sideEffects (or with an extra entry) esbuild still keeps an import of the polyfills bundles and
    // removes an unused import of the main module (its code has no side effects), so the esbuild checks pass
    const sideEffects = polyfillBundles.map((file) => "./" + file);
    check("lib/package.json's sideEffects is " + sideEffects.join(", "),
        JSON.stringify(libPackage.sideEffects) === JSON.stringify(sideEffects),
        "it is " + JSON.stringify(libPackage.sideEffects));

    checkPolyfillBundles();
    checkMainBundles();
    checkAsciiOnly();
    checkSideEffects();
    await checkPolyfillImports();
    await checkConsumers();

    // The package resolved by its name through the "exports" map, with no condition, each build's condition and more
    // than one condition. The paths are compared relative to lib/, as the drive letter's case may differ on Windows
    const entry = path.join(libRoot, "test", "exports-entry.js");
    for (const [conditions, build] of conditionBuilds) {
        console.log(CYAN + "@nevware21/ts-utils with " + (conditions.length ? "the " + conditions.join(", ") + " condition" + (conditions.length > 1 ? "s" : "") : "no condition") + RESET);
        const mainModule = "dist/" + build + "/main/ts-utils.js";
        const modModule = distModules[build];

        // Node, which never sets the module condition
        let result = null;
        let error = null;
        try {
            const args = conditions.map((condition) => "--conditions=" + condition).concat(["--input-type=module", "-e", nodeResolveScript]);
            result = JSON.parse(childProcess.execFileSync(process.execPath, args, { cwd: libRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 }));
        } catch (e) {
            // The child's error (eg. ERR_MODULE_NOT_FOUND) rather than the command line
            error = String(e.stderr || "").split(/\r?\n/).filter((line) => /^\w*Error\b/.test(line))[0] || e.message.split("\n")[0];
        }

        check("Node resolves the package", !error, error);
        if (result) {
            const [imported, required, byPath] = [result.import, result.require, result.byPath].map((file) => toImportPath(path.relative(libRoot, file)));
            check("Node's import resolves " + mainModule, imported === mainModule, "resolved " + imported);
            check("Node's require resolves " + mainModule, required === mainModule, "resolved " + required);
            check("Node's import and require load the same copy", result.oneCopy === true);
            check("Node resolves bundle/es5/ts-polyfills-utils.js by its path", byPath === "bundle/es5/ts-polyfills-utils.js", "resolved " + byPath);
        }

        // The build's own checks, once for each build (a row with more than one condition selects the build of an earlier
        // row): its dist main module has the exports of its dist module, and its code, only adding the UMD wrapper (so it
        // isn't the main module of another build, which has the same exports)
        if (conditions.length < 2) {
            if (result) {
                const outputs = esbuild.buildSync({
                    entryPoints: [path.join(libRoot, modModule)],
                    metafile: true,
                    write: false,
                    format: "esm",
                    logLevel: "silent"
                }).metafile.outputs;
                const modNames = outputs[Object.keys(outputs)[0]].exports;
                const missing = modNames.filter((name) => result.names.indexOf(name) === -1);
                const extra = result.names.filter((name) => modNames.indexOf(name) === -1);
                check(mainModule + " has the " + modNames.length + " exports of " + modModule, modNames.length > 0 && !missing.length && !extra.length,
                    "missing " + JSON.stringify(missing) + ", extra " + JSON.stringify(extra));
            }

            // The trimmed lines without the "export { ... }" and "exports.name = name;" lines
            const [mainLines, modLines] = [mainModule, modModule].map((file) => fs.readFileSync(path.join(libRoot, file), "utf8").split(/\r?\n/)
                .map((line) => line.trim()).filter((line) => line && !/^exports?[\s.{]/.test(line)));
            const mainSet = new Set(mainLines);
            const modSet = new Set(modLines);
            const missingLines = modLines.filter((line) => !mainSet.has(line));
            const addedLines = mainLines.filter((line) => !modSet.has(line));
            check(mainModule + " has the code of " + modModule + ", only adding the UMD wrapper", !missingLines.length && addedLines.length <= 5,
                missingLines.length + " of its lines are missing and " + addedLines.length + " are added (the UMD wrapper is 5)");
        }

        // Rollup with the node-resolve plugin and the node condition, which a bundler's node target sets (so the map must
        // have module before node), from an entry module in lib/ so that the package imports itself. The entry imports no
        // names, so a file without the exports (eg. a main module) is reported by the check, rather than Rollup throwing
        const bundle = await rollup({
            input: entry,
            plugins: [{
                name: "entry",
                resolveId: (id) => id === entry ? id : null,
                load: (id) => id === entry ? "import \"@nevware21/ts-utils\";" : null
            }, nodeResolve({ exportConditions: ["node"].concat(conditions) })],
            onwarn: () => {}
        });
        const resolved = bundle.watchFiles.filter((file) => file !== entry).map((file) => toImportPath(path.relative(libRoot, file)));
        check("Rollup (with the node condition) resolves " + modModule, resolved.length === 1 && resolved[0] === modModule, "resolved " + JSON.stringify(resolved));

        // esbuild with the neutral platform, which sets neither the module nor the node condition, so an import uses the
        // import target and a require() the default target
        for (const [source, format, expected] of [
            ["export * from \"@nevware21/ts-utils\";", "esm", modModule],
            ["module.exports = require(\"@nevware21/ts-utils\");", "cjs", mainModule]
        ]) {
            let inputs;
            try {
                inputs = Object.keys(esbuild.buildSync({
                    stdin: { contents: source, resolveDir: path.join(libRoot, "test") },
                    absWorkingDir: libRoot,
                    bundle: true,
                    platform: "neutral",
                    conditions: conditions,
                    format: format,
                    metafile: true,
                    write: false,
                    logLevel: "silent"
                }).metafile.inputs).filter((file) => file !== "<stdin>");
            } catch (e) {
                inputs = [e.errors && e.errors[0] ? e.errors[0].text : e.message.split("\n")[0]];
            }

            check("esbuild (with the neutral platform) resolves " + expected + " for " + (format === "esm" ? "an import" : "a require()"),
                inputs.length === 1 && inputs[0] === expected, "resolved " + JSON.stringify(inputs));
        }

        // esbuild with a bundle which both imports and requires the package: its default conditions (on the browser and
        // node platforms, as it only adds module when no conditions are set and the platform isn't neutral) or the module
        // condition added to the build's conditions, so module matches first for both and the bundle has one copy, the
        // dist module (without module an import matches import and a require() default, so it has two copies)
        const withModule = conditions.concat(["module"]);
        for (const [platform, platformConditions] of [
            ["browser", conditions.length ? withModule : undefined],
            ["node", conditions.length ? withModule : undefined],
            ["neutral", withModule]
        ]) {
            let inputs;
            try {
                inputs = Object.keys(esbuild.buildSync({
                    stdin: { contents: "import * as imported from \"@nevware21/ts-utils\";\nexport default [imported, require(\"@nevware21/ts-utils\")];", resolveDir: path.join(libRoot, "test") },
                    absWorkingDir: libRoot,
                    bundle: true,
                    platform: platform,
                    conditions: platformConditions,
                    format: "esm",
                    metafile: true,
                    write: false,
                    logLevel: "silent"
                }).metafile.inputs).filter((file) => file !== "<stdin>");
            } catch (e) {
                inputs = [e.errors && e.errors[0] ? e.errors[0].text : e.message.split("\n")[0]];
            }

            check("esbuild (with the " + platform + " platform and " + (platformConditions ? "the module condition" : "its default conditions") + ") bundles one copy, " + modModule + ", for an import and a require()",
                inputs.length === 1 && inputs[0] === modModule, "bundled " + JSON.stringify(inputs));
        }

        // TypeScript with the bundler module resolution, which uses the types with every condition
        const types = ts.resolveModuleName("@nevware21/ts-utils", path.join(libRoot, "test", "exports-entry.ts"), {
            module: ts.ModuleKind.ESNext,
            moduleResolution: ts.ModuleResolutionKind.Bundler,
            customConditions: conditions
        }, ts.sys).resolvedModule;
        const typesFile = types ? toImportPath(path.relative(libRoot, types.resolvedFileName)) : "nothing";
        check("TypeScript (bundler) resolves dist/types/ts-utils.d.ts", typesFile === "dist/types/ts-utils.d.ts", "resolved " + typesFile);
    }

    console.log("");
    if (failures) {
        console.log(RED + failures + " bundle check(s) failed" + RESET);
        process.exit(1);
    }

    console.log(GREEN + "All bundle checks passed" + RESET);
}

main().catch((e) => {
    console.error(RED + "Bundle checks failed: " + (e && e.stack || e) + RESET);
    process.exit(1);
});
