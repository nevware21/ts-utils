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
// - the polyfills bundle for a later ES version (eg. ts-polyfills-utils-es2020.js) does the same in a runtime of its
//   version, installing the functions added after its version and leaving out the others
// - a later build (one which leaves out the polyfills of its ES version, eg. ESNext) works when loaded after the
//   polyfills bundle for its runtime: an ES5 runtime without Symbol (eg. a build transpiled for IE) and the full bundle,
//   or a runtime of a later ES version and its bundle
// - the polyfills loaders (ts-polyfills-utils-loader.js and .min.js), run with a document like a page which loads them
//   with a script tag, load the latest polyfills bundle which installs the functions that the runtime doesn't have
//   (written into the page while it is parsed, otherwise added to its head), for each function which a bundle installs
// - each main bundle (es5 / es6 / es2020 / es2022, umd / iife, min / not min) only adds the expected globals, keeps
//   "use strict" and that isUnsafeTarget, objExtend and the timeout overrides work, and each one which isn't minified has
//   the code of its build's dist module, only adding the wrapper
// - no dist or bundle code contains non-ASCII characters
// - no ES2015 dist or bundle code has a for loop which Safari 10, the earliest Safari which the build supports, rejects
//   with a syntax error (see findSafariForLoop)
// - a consumer bundled from the dist modules with esbuild (minified) and Rollup works, and esbuild keeps an import of
//   the polyfills bundle (the package.json "sideEffects") while still tree-shaking the main bundle
// - the package resolved by its name through the package.json "exports" map, with no condition, with each build's
//   condition and with more than one (the latest build is used): Node's import and require load the same copy of the
//   build's dist main module and find a file by its path ("./*"), Rollup (with the node-resolve plugin and the node
//   condition, which a bundler's node target sets) selects the build's dist module, esbuild (with the neutral platform,
//   which sets neither the module nor the node condition) the dist module for an import and the dist main module for a
//   require(), esbuild (with its default conditions, or the module condition added) one copy, the dist module, for a
//   bundle which both imports and requires the package (the dist main module with the react-native condition), and
//   TypeScript (with the bundler module resolution) the types
// - a tool which sets the browser condition and not module or node (eg. Jest's ES module mode with jsdom, Metro for the
//   web, Wrangler and esbuild with its own conditions) has one copy for an import and a require(): esbuild, which reads
//   the package.json "browser" field, has the dist module for both (and tree-shakes an import), and the files which the
//   condition gives a tool that doesn't read the field load the dist main module for both
// - an import works in an esbuild bundle whose require() is never called, with and without the module condition, and an
//   unused import adds nothing to an esbuild bundle for the browser
// - each dist main module has the exports and the code of its build's dist module, only adding the UMD wrapper
// - each dist module's folder has a package.json with "type": "module" (and "sideEffects" with only browser.js and the
//   package's version), as the dist module is a .js file and lib/package.json doesn't set "type", so Node imports it by its
//   path as an ES module, as does a tool which uses Node's rules for the file which the import condition gives it (eg.
//   Jest's ES module mode with jsdom)
// - a call of a function whose result is tested gives the right result in a consumer bundled with Rollup and the
//   node-resolve plugin, when it is made from the entry, from a library which has no side effects and from a lazily
//   loaded module (see resultChecks), and with two calls in one bundle (see twoCallsCheck)
// - the package.json fields which a bundler or tool that doesn't read "exports" uses (main, module, types and the esnext
//   fields) name their build's files, and its "sideEffects" names the polyfills bundles and each build's mod/browser.js
// - the package.json "jsdelivr" field, the file which jsDelivr serves for the package's default URL, names the ES5 build's
//   UMD module, which runs as a script and adds the global
// - the sources of each source map are the release tag's files on GitHub, which exist in the repo and have each function on
//   the line which the map gives, and each map which a bundler reads embeds the source text (which webpack's
//   source-map-loader and Rollup need)
// - each main bundle, dist main module and polyfills bundle loads and works when Object.prototype has a get, set, value or
//   writable property, which Object.defineProperty() reads for a descriptor that inherits it (see inheritedDescriptorCheck)
//
// Each check runs in a new VM realm (context), so the native functions can be removed without affecting this script, except
// the last one, which runs in a new process.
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
const { SourceMap } = require("module");
const { rollup } = require("rollup");
const { nodeResolve } = require("@rollup/plugin-node-resolve");

const repoRoot = path.resolve(__dirname, "../..");
const libRoot = path.join(repoRoot, "lib");

const CYAN = "\x1b[36m";
const GREEN = "\x1b[32m";
const RED = "\x1b[31m";
const RESET = "\x1b[0m";

// The polyfills bundles: the full one, for an ES5 runtime, and one for a runtime of each later ES version (with the ES
// version as a postfix), built from that version's build, which only installs the functions added after its version
const polyfillBundles = [
    "bundle/es5/ts-polyfills-utils.js",
    "bundle/es5/ts-polyfills-utils.min.js",
    "bundle/es6/ts-polyfills-utils-es2015.js",
    "bundle/es6/ts-polyfills-utils-es2015.min.js",
    "bundle/es2020/ts-polyfills-utils-es2020.js",
    "bundle/es2020/ts-polyfills-utils-es2020.min.js",
    "bundle/es2022/ts-polyfills-utils-es2022.js",
    "bundle/es2022/ts-polyfills-utils-es2022.min.js"
];

// The polyfills loaders, a script for a page which loads the polyfills bundle that the runtime needs (or none)
const loaderBundles = [
    "bundle/es5/ts-polyfills-utils-loader.js",
    "bundle/es5/ts-polyfills-utils-loader.min.js"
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
    "bundle/es6/iife/ts-utils.min.js",
    "bundle/es2020/umd/ts-utils.js",
    "bundle/es2020/umd/ts-utils.min.js",
    "bundle/es2020/iife/ts-utils.js",
    "bundle/es2020/iife/ts-utils.min.js",
    "bundle/es2022/umd/ts-utils.js",
    "bundle/es2022/umd/ts-utils.min.js",
    "bundle/es2022/iife/ts-utils.js",
    "bundle/es2022/iife/ts-utils.min.js"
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
// before v11 and TypeScript's node10 module resolution), and the one which jsDelivr uses rather than "exports" (jsdelivr),
// and the file which each must name
const packageFields = {
    main: "dist/es5/main/ts-utils.js",
    module: "dist/es5/mod/ts-utils.js",
    jsdelivr: "dist/es5/main/ts-utils.js",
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

// Calls whose result is tested, each of which is true. For a module which is marked as free of side effects, Rollup 4.9.2
// and later take the value which a variable is declared with (eg. undefined for `let result;` or [] for `let result = [];`)
// as what a function with the #__NO_SIDE_EFFECTS__ annotation returns, when no other code of the bundle uses the function,
// so the test was replaced with its wrong branch and the call removed (#724). Each of these was wrong with the Rollup which
// this uses, until the functions had a second return (see annotated-result-check.js). Functions which only older Rollup
// releases get wrong (eg. arrSample up to 4.60) are left to annotated-result-check.js
const resultChecks = {
    arrChunk: "arrChunk([1, 2], 1)[0]",
    arrCompact: "arrCompact([0, 1])[0]",
    arrDifference: "arrDifference([1, 2], [1])[0]",
    arrFlatten: "arrFlatten([[1], 2])[0]",
    arrIndexKeys: "arrIndexKeys([1, 2])[1]",
    arrIntersection: "arrIntersection([1, 2], [2])[0]",
    arrUnion: "arrUnion([1], [2])[0]",
    arrUnique: "arrUnique([1, 1])[0]",
    decodeBase64: "decodeBase64(\"aGk=\") === \"hi\"",
    decodeBase64Url: "decodeBase64Url(\"aGk\") === \"hi\"",
    decodeUri: "decodeUri(\"a%20b\") === \"a b\"",
    encodeAsBase64: "encodeAsBase64(\"hello?>\")",
    encodeAsBase64Url: "encodeAsBase64Url(\"hello?>\")",
    encodeAsHex: "encodeAsHex(\"hi\") === \"6869\"",
    encodeAsUri: "encodeAsUri(\"a b\") === \"a%20b\"",
    iterDifference: "iterDifference([1, 2], [1])[0]",
    iterIntersection: "iterIntersection([1, 2], [2])[0]",
    iterUnion: "iterUnion([1], [2])[0]",
    polyObjEntries: "polyObjEntries({ a: 1 })[0]",
    polyObjKeys: "polyObjKeys({ a: 1 })[0]",
    strTruncate: "strTruncate(\"abcdef\", 3)"
};

// The resultChecks which only the ES5 build exports
const es5ResultChecks = ["polyObjEntries", "polyObjKeys"];

// Two calls in one bundle, as Rollup 4.19 and later can take a known null or undefined, which an earlier call of the
// bundle passes to a function, as the value of its parameter in every call, eg. after encodeAsBase64(null) isArrayLike()
// was always false, so arrUnique() returned [] (#724)
const twoCallsCheck = "import { arrUnique, encodeAsBase64 } from \"@nevware21/ts-utils\";\nconst encoded = encodeAsBase64(null);\nconst ids = arrUnique([4, 4]);\nexport default encoded === \"\" && ids.length === 1 ? \"right\" : \"wrong\";\n";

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
].concat(mainBundles, polyfillBundles, loaderBundles);

// The files which must not contain a for loop that Safari 10 rejects: the ES2015 build's, as the ES5 build has no let or
// const and the later builds need a Safari which has the fix
const safari10Files = asciiOnlyFiles.filter((file) => /\/es6\//.test(file));

// The globals a main bundle may add
const allowedGlobals = ["nevware21", "__tsUtils$gblCfg"];

// The native functions removed from the realm before a polyfills bundle is loaded, like a runtime (eg. ES5) without them,
// and the ES version which added each (a runtime of a later version has those added up to its version)
const removedNatives = {
    "Object": { entries: 2017, values: 2017, fromEntries: 2019, is: 2015, hasOwn: 2022, setPrototypeOf: 2015, getOwnPropertyDescriptors: 2017 },
    "Array": { from: 2015 },
    "Array.prototype": { includes: 2016, at: 2022, fill: 2015, find: 2015, findIndex: 2015, findLast: 2023, findLastIndex: 2023, flatMap: 2019, with: 2023, keys: 2015 },
    "String.prototype": { startsWith: 2015, endsWith: 2015, padStart: 2017, padEnd: 2017, includes: 2015, trimStart: 2019, trimEnd: 2019, replaceAll: 2021, at: 2022, repeat: 2015, matchAll: 2020 },
    "Number": { isInteger: 2015 },
    "Math": { trunc: 2015 }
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
    ["(function (desc) { return [desc.writable, desc.enumerable, desc.configurable]; })(Object.getOwnPropertyDescriptor(Array.prototype, 'includes'))", [true, false, true]],

    // The ES2015 functions which the ES2015 and later builds leave out the polyfills of, so an ES5 runtime needs them
    ["(function () { var it = ['a', 'b'].keys(); var r = []; var next; while (!(next = it.next()).done) { r.push(next.value); } return r; })()", [0, 1]],
    // Like the native Array Iterator an iterator has no own properties, a result has its value before its done, and its
    // prototype's next() throws a TypeError for a value which isn't an Array Iterator
    ["(function () { var it = ['a'].keys(); return [Object.getOwnPropertyNames(it).length, JSON.stringify(it.next()), Object.prototype.toString.call(it)]; })()",
        [0, "{\"value\":0,\"done\":false}", "[object Array Iterator]"]],
    ["(function () { var it = ['a'].keys(); try { it.next.call(Object.create(it)); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],
    ["(function (next) { return [next.name, next.length]; })([].keys().next)", ["next", 0]],
    ["[Number.isInteger(2), Number.isInteger(2.5), Number.isInteger('2')]", [true, false, false]],
    ["[Math.trunc(-1.5), Math.trunc('2.7'), Object.is(Math.trunc(-0.5), -0)]", [-1, 2, true]],
    ["'ab'.repeat(2)", "abab"],
    ["(function () { try { 'ab'.repeat(-1); return 'no error'; } catch (e) { return e.name; } })()", "RangeError"],
    ["(function () { var proto = { x: 1 }; var obj = {}; return [Object.setPrototypeOf(obj, proto) === obj, obj.x, Object.getPrototypeOf(obj) === proto]; })()", [true, 1, true]],
    ["(function () { try { Object.setPrototypeOf({}, 1); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"],
    ["Object.keys(Object.getOwnPropertyDescriptors({ a: 1 }))", ["a"]],
    ["Array.from('a1b2'.matchAll(/\\d/g), function (match) { return match[0]; })", ["1", "2"]],
    ["(function (desc) { return [desc.writable, desc.enumerable, desc.configurable]; })(Object.getOwnPropertyDescriptor(Array.prototype, 'keys'))", [true, false, true]]
];

// The helper calls (and their expected results) of a later build (one which leaves out the polyfills of its ES version,
// eg. ESNext), loaded after the polyfills bundle for its runtime, where u is the build's exports. Each uses one of the
// removed native functions (removedNatives), which the bundle installs
const laterBuildChecks = [
    ["u.arrFrom(u.arrKeys(['a', 'b']))", [0, 1]],
    ["u.arrFill([1, 2], 0)", [0, 0]],
    ["u.arrFind([1, 2], function (value) { return value > 1; })", 2],
    ["u.arrFindIndex([1, 2], function (value) { return value > 1; })", 1],
    ["u.arrFrom({ length: 1, 0: 'a' })", ["a"]],
    ["u.isInteger(2)", true],
    ["u.mathTrunc(-1.5)", -1],
    ["u.objIs(NaN, NaN)", true],
    ["(function () { var proto = { x: 1 }; return u.objSetPrototypeOf({}, proto).x; })()", 1],
    ["u.strEndsWith('abc', 'c')", true],
    ["u.strIncludes('abc', 'b')", true],
    ["u.strRepeat('ab', 2)", "abab"],
    ["u.strStartsWith('abc', 'a')", true],
    ["u.isSymbol(u.getKnownSymbol('iterator'))", true],
    ["u.newSymbol('a').description", "a"],
    ["u.symbolKeyFor(u.symbolFor('k'))", "k"],
    ["(function () { var r = []; u.iterForOf([1, 2], function (value) { r.push(value); }); return r; })()", [1, 2]],
    ["(function () { var MyError = u.createCustomError('MyError'); return new MyError('m') instanceof Error; })()", true],
    ["u.arrIncludes([1, NaN], NaN)", true],
    ["Object.keys(u.objGetOwnPropertyDescriptors({ a: 1 }))", ["a"]],
    ["u.objEntries({ a: 1 })", [["a", 1]]],
    ["u.objValues({ a: 1 })", [1]],
    ["u.strPadStart('a', 3, '-')", "--a"],
    ["u.strPadEnd('a', 3, '-')", "a--"],
    ["u.arrFlatMap([1, [2]], function (value) { return value; })", [1, 2]],
    ["u.objFromEntries([['a', 1]])", { a: 1 }],
    ["u.strTrimStart('  a ')", "a "],
    ["u.strTrimEnd(' a  ')", " a"],
    ["u.arrFrom(u.strMatchAll('a1b2', /\\d/g), function (match) { return match[0]; })", ["1", "2"]],
    ["u.strReplaceAll('a.b.c', '.', '-')", "a-b-c"],
    ["u.arrAt([1, 2, 3], -1)", 3],
    ["u.objHasOwn({ a: 1 }, 'a')", true],
    ["u.strAt('abc', -1)", "c"],
    ["u.arrFindLast([1, 2, 3], function (value) { return value < 3; })", 2],
    ["u.arrFindLastIndex([1, 2, 3], function (value) { return value < 3; })", 1],
    ["u.arrWith([1, 2, 3], 1, 5)", [1, 5, 3]]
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
 * Removes the native functions (removedNatives) from the realm, those added after the ES version (like a runtime of that
 * version), or all of them without a version
 * @param {object} realm - The VM context to remove the functions from
 * @param {number} [version] - The ES version of the runtime (eg. 5 or 2020)
 */
function removeNatives(realm, version) {
    Object.keys(removedNatives).forEach((target) => {
        Object.keys(removedNatives[target]).forEach((name) => {
            if (!version || removedNatives[target][name] > version) {
                vm.runInContext("delete " + target + "." + name + ";", realm);
            }
        });
    });
}

/**
 * Returns the ES version of the runtime which the polyfills bundle is for, its postfix (eg. 2020) or 5 for the full one
 * @param {string} file - The polyfills bundle
 * @returns {number}
 */
function getPolyfillsVersion(file) {
    const match = /-es(\d{4})\.(?:min\.)?js$/.exec(file);

    return match ? +match[1] : 5;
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
 * Checks each polyfills bundle in a realm of its ES version (without the native functions added after it), so the full
 * bundle in a realm without any of the native functions
 */
function checkPolyfillBundles() {
    polyfillBundles.forEach((file) => {
        console.log(CYAN + file + RESET);
        const version = getPolyfillsVersion(file);
        const code = fs.readFileSync(path.join(libRoot, file), "utf8");
        check("keeps \"use strict\"", hasUseStrictDirective(code));

        const realm = vm.createContext({});
        removeNatives(realm, version);
        vm.runInContext(code, realm);

        // Only the full bundle has exports, which it adds to the nevware21["ts-utils"] namespace, the bundles of the later
        // versions don't add the namespace
        const exportsCheck = [
            "typeof nevware21 === 'undefined' ? null : Object.keys(nevware21['ts-utils']).sort()",
            version < 2015 ? ["polyArrAt", "polyArrFill", "polyArrFlatMap", "polyArrWith", "polyStrReplaceAll"] : null
        ];
        runChecks(realm, [exportsCheck]);

        Object.keys(removedNatives).forEach((target) => {
            const installs = Object.keys(removedNatives[target]).filter((name) => removedNatives[target][name] > version);
            const missing = installs.filter((name) => runInRealm(realm, "typeof " + target + "." + name).json !== "\"function\"");
            installs.length && check("installs " + target + " " + installs.join(", "), missing.length === 0, "missing " + missing.join(", "));
        });

        runChecks(realm, polyfillChecks);

        if (version < 2015) {
            // A runtime without Symbol (eg. IE), checks the polyfills bundle in a realm without Symbol, where a String object has no iterator function, so it
            // is split into its code points like a string (the surrogate pair is created in the realm, as this file is ASCII)
            const noSymbolRealm = vm.createContext({});
            removeNatives(noSymbolRealm, version);
            vm.runInContext("delete Symbol;", noSymbolRealm);
            vm.runInContext(code, noSymbolRealm);
            runChecks(noSymbolRealm, [
                ["typeof Symbol", "undefined"],
                ["Array.from(new String('a' + String.fromCharCode(0xD83D, 0xDE00) + 'b')).length", 3],
                ["Array.from('a' + String.fromCharCode(0xD83D, 0xDE00) + 'b').length", 3],
                ["Array.from({ length: 2, 0: 'a', 1: 'b' })", ["a", "b"]],

                // The Symbol polyfill is registered for the later builds (which leave it out), not as the global Symbol
                ["typeof __tsUtils$gblCfg.sym", "function"]
            ]);

            // Nothing is registered with the native Symbol
            runChecks(realm, [
                ["typeof __tsUtils$gblCfg.sym", "undefined"]
            ]);

            // A runtime without the ES5 Object.getOwnPropertyNames and Object.keys (eg. ES3 with a bind shim), the installed
            // Object.entries and Object.values use the Object.getOwnPropertyNames polyfill which the bundle installs (there was
            // no native one when the bundle was loaded)
            const noEs5KeysRealm = vm.createContext({});
            removeNatives(noEs5KeysRealm, version);
            vm.runInContext("delete Object.getOwnPropertyNames; delete Object.keys;", noEs5KeysRealm);
            vm.runInContext(code, noEs5KeysRealm);
            runChecks(noEs5KeysRealm, [
                ["typeof Object.getOwnPropertyNames", "function"],
                ["Object.keys({ a: 1, b: 2 })", ["a", "b"]],
                ["Object.entries({ a: 1, b: 2 })", [["a", 1], ["b", 2]]],
                ["Object.values({ a: 1, b: 2 })", [1, 2]]
            ]);

            // A runtime without Symbol or WeakMap (eg. IE 9 and 10), where an iterator of the installed
            // Array.prototype.keys keeps its state in a property which isn't enumerable
            const noWeakMapRealm = vm.createContext({});
            removeNatives(noWeakMapRealm, version);
            vm.runInContext("delete Symbol; delete WeakMap;", noWeakMapRealm);
            vm.runInContext(code, noWeakMapRealm);
            runChecks(noWeakMapRealm, [
                ["(function () { var it = ['a', 'b'].keys(); var keys = []; for (var key in it) { keys.push(key); } return [keys, it.next(), it.next(), it.next()]; })()",
                    [[], { value: 0, done: false }, { value: 1, done: false }, { done: true }]],
                ["(function () { var it = ['a'].keys(); try { it.next.call(Object.create(it)); return 'no error'; } catch (e) { return e.name; } })()", "TypeError"]
            ]);

            // An engine which added Symbol.iterator before %IteratorPrototype%, where the prototype of the array iterators
            // has its own [Symbol.iterator]() and inherits from Object.prototype, so the iterators need their own
            const noIterProtoRealm = vm.createContext({});
            removeNatives(noIterProtoRealm, version);
            runFnInRealm(noIterProtoRealm, function () {
                var arrayIterProto = Object.getPrototypeOf([][Symbol.iterator]());
                arrayIterProto[Symbol.iterator] = Object.getPrototypeOf(arrayIterProto)[Symbol.iterator];
                Reflect.setPrototypeOf(arrayIterProto, Object.prototype);
            });
            vm.runInContext(code, noIterProtoRealm);
            runChecks(noIterProtoRealm, [
                ["typeof Object.getPrototypeOf(Object.getPrototypeOf([][Symbol.iterator]()))[Symbol.iterator]", "undefined"],
                ["(function () { var r = []; for (var key of ['a', 'b'].keys()) { r.push(key); } return r; })()", [0, 1]],
                ["Array.from(['a', 'b'].keys())", [0, 1]]
            ]);

            // The Symbol helpers of each build on a runtime without Symbol after the bundle (which registers its Symbol
            // polyfill for the later builds) is loaded, also when they were used before it was loaded (as the bundle can
            // be loaded later, eg. by the polyfills loader): like the ES5 build (which has its own polyfill) hasSymbol()
            // is only true with a native Symbol and a noPoly call doesn't return a polyfill symbol, every build uses the
            // well-known symbols of the global registry (so they are the registered polyfill's) and the helpers which use
            // them work
            ["es5", "es6", "esnext"].forEach((build) => [true, false].forEach((usedBefore) => {
                const symbolRealm = vm.createContext({});
                const wrap = (expr) => "(function (u) { return " + expr + "; })(module.exports)";
                removeNatives(symbolRealm, version);
                vm.runInContext("delete Symbol; var module = { exports: {} }; var exports = module.exports;", symbolRealm);
                vm.runInContext(fs.readFileSync(path.join(libRoot, "dist", build, "main/ts-utils.js"), "utf8"), symbolRealm);
                usedBefore && runInRealm(symbolRealm, wrap("[u.hasSymbol(), u.getKnownSymbol('iterator', true), u.isSymbol(u.newSymbol('a', true)), u.isIterable([1])]"));
                vm.runInContext(code, symbolRealm);
                console.log("  dist/" + build + "/main/ts-utils.js " + (usedBefore ? "used before it and after it" : "used after it"));
                runChecks(symbolRealm, [
                    ["u.hasSymbol()", false],
                    ["u.getSymbol()", null],
                    ["typeof u.getKnownSymbol('iterator', true)", "undefined"],
                    ["u.newSymbol('a', true)", null],
                    ["u.isSymbol(u.getKnownSymbol('iterator'))", true],
                    ["u.getKnownSymbol('iterator') === __tsUtils$gblCfg.sym.iterator", true],
                    ["u.newSymbol('a').description", "a"],
                    ["u.symbolKeyFor(u.symbolFor('k'))", "k"],
                    ["(function () { var i = 0; var r = []; var it = u.createIterable({ n: function () { this.v = ++i; return i > 2; } }); u.iterForOf(it, function (value) { r.push(value); }); return [u.isIterable(it), r]; })()",
                        [true, [1, 2]]]
                ], wrap);
            }));

            // Two copies of the builds in one realm without Symbol (eg. the ES5 build in an application's bundle and another
            // copy in a library's, or the ES2015 build after the polyfills bundle) use the same well-known symbols, as they
            // are kept in the global registry (also when the first copy created one before the bundle was loaded), so an
            // iterable which one copy creates is iterable to the other
            [["es5", "es5", false], ["es5", "es6", true], ["es5", "esnext", true]].forEach(([first, second, withBundle]) => {
                const copiesRealm = vm.createContext({});
                removeNatives(copiesRealm, version);
                vm.runInContext("delete Symbol; var module = { exports: {} }; var exports = module.exports;", copiesRealm);
                vm.runInContext(fs.readFileSync(path.join(libRoot, "dist", first, "main/ts-utils.js"), "utf8"), copiesRealm);
                vm.runInContext("var firstCopy = module.exports; firstCopy.getKnownSymbol('iterator'); module = { exports: {} }; exports = module.exports;", copiesRealm);
                withBundle && vm.runInContext(code, copiesRealm);
                vm.runInContext(fs.readFileSync(path.join(libRoot, "dist", second, "main/ts-utils.js"), "utf8"), copiesRealm);
                console.log("  dist/" + first + "/main/ts-utils.js and dist/" + second + "/main/ts-utils.js" + (withBundle ? " (with the bundle between them)" : ""));
                runChecks(copiesRealm, [
                    ["a !== b && a.getKnownSymbol('iterator') === b.getKnownSymbol('iterator')", true],
                    ["(function () { var i = 0; var r = []; var it = a.createIterable({ n: function () { this.v = ++i; return i > 2; } }); b.iterForOf(it, function (value) { r.push(value); }); return [b.isIterable(it), r]; })()",
                        [true, [1, 2]]],
                    ["(function () { var i = 0; var r = []; var it = b.createIterable({ n: function () { this.v = ++i; return i > 2; } }); a.iterForOf(it, function (value) { r.push(value); }); return [a.isIterable(it), r]; })()",
                        [true, [1, 2]]]
                ], (expr) => "(function (a, b) { return " + expr + "; })(firstCopy, module.exports)");
            });
        } else {
            // Without the native functions of its version and earlier versions, the bundle leaves them out. The realm has
            // every later function, as installing one uses some of those removed (eg. the ES2022 build's objDefine uses
            // Object.hasOwn), so one which this version of Node doesn't have (eg. Array.prototype.with before Node 20) is
            // replaced with an empty function
            const leavesOut = {};
            const leftOutRealm = vm.createContext({});
            Object.keys(removedNatives).forEach((target) => {
                leavesOut[target] = Object.keys(removedNatives[target]).filter((name) => removedNatives[target][name] <= version);
                Object.keys(removedNatives[target]).forEach((name) => {
                    const native = target + "." + name;
                    vm.runInContext(leavesOut[target].includes(name) ? "delete " + native + ";" : native + " = " + native + " || function () {};", leftOutRealm);
                });
            });

            let error = null;
            try {
                vm.runInContext(code, leftOutRealm);
            } catch (e) {
                error = e.name + ": " + e.message;
            }

            check("runs without the functions of ES" + version + " and earlier", !error, error);
            Object.keys(leavesOut).forEach((target) => {
                const installed = leavesOut[target].filter((name) => runInRealm(leftOutRealm, "typeof " + target + "." + name).json !== "\"undefined\"");
                leavesOut[target].length && check("leaves out " + target + " " + leavesOut[target].join(", "), installed.length === 0, "installed " + installed.join(", "));
            });
        }

        // A later build (which leaves out the polyfills of its ES version) loaded after the bundle (eg. both with a script
        // tag), as CommonJS: on an ES5 runtime without Symbol (eg. transpiled for IE) the ES2015 and ESNext builds, or on
        // a runtime of a later ES version its build and the ESNext build. Without the bundle some of the ESNext build's
        // helpers fail (and on an ES5 runtime the ES2015 build's), the build of the bundle's version has the polyfills it
        // needs on a runtime of its version
        [version < 2020 ? "es6" : "es" + version, "esnext"].forEach((build) => {
            [true, false].forEach((withBundle) => {
                const buildRealm = vm.createContext({});
                removeNatives(buildRealm, version);
                version < 2015 && vm.runInContext("delete Symbol;", buildRealm);
                withBundle && vm.runInContext(code, buildRealm);
                vm.runInContext("var module = { exports: {} }; var exports = module.exports;", buildRealm);
                vm.runInContext(fs.readFileSync(path.join(libRoot, "dist", build, "main/ts-utils.js"), "utf8"), buildRealm);

                const wrap = (expr) => "(function (u) { return " + expr + "; })(module.exports)";
                if (withBundle) {
                    console.log("  dist/" + build + "/main/ts-utils.js loaded after it");
                    runChecks(buildRealm, laterBuildChecks, wrap);
                } else if (build !== "esnext" && version >= 2015) {
                    console.log("  dist/" + build + "/main/ts-utils.js without it");
                    runChecks(buildRealm, laterBuildChecks, wrap);
                } else {
                    const failed = laterBuildChecks.filter(([expr, expected]) => runInRealm(buildRealm, wrap(expr)).json !== JSON.stringify(expected));
                    check("without it some of dist/" + build + "/main/ts-utils.js's helpers fail (" + failed.length + " of " + laterBuildChecks.length + ")", failed.length > 0);
                }
            });
        });

        // Loaded after a main bundle (eg. both with a script tag), its exports (of the full bundle) are added to the main
        // bundle's namespace rather than replacing it
        const withMainRealm = vm.createContext({});
        removeNatives(withMainRealm, version);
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
        removeNatives(amdRealm, version);
        vm.runInContext("var defineCalls = 0; var define = function () { defineCalls++; }; define.amd = {};", amdRealm);
        vm.runInContext(code, amdRealm);
        runChecks(amdRealm, [
            ["defineCalls", 0],
            ["'a'.padStart(3, '-')", "--a"],
            ["[1, 2, 3].with(1, 5)", [1, 5, 3]],
            exportsCheck
        ]);
    });
}

/**
 * Runs the polyfills loader in the realm with a document like a page which is loading it with a script tag, and returns
 * each script which it loaded, with its file (relative to the lib folder of the page's root, eg.
 * bundle/es2020/ts-polyfills-utils-es2020.js)
 * @param {object} realm - The VM context
 * @param {string} file - The loader bundle
 * @param {object} options - The root (eg. https://example.com/lib/) which has the package's files, the script tag's src
 * (the default is the loader's URL with a query and hash, which the loader removes, and empty for an inline loader),
 * async, defer, nonce (nonceAttr: only as an attribute, eg. Firefox before 75) and data-base-path (basePath), whether
 * there is no document.currentScript (noCurrentScript, eg. IE), the src and data-base-path of an <img> which is named
 * currentScript (namedElement), so it replaces document.currentScript, the src of a script after the loader's (after, eg.
 * the page's app when the loader is async or defer), the document's readyState (the default is "loading") and whether
 * the browser ignores a write (writeIgnored, as for a loader which another script added) or it throws (writeThrows, eg.
 * in an XHTML page)
 * @returns {Array<{ how: string, file: string, nonce: string, html: string }>}
 */
function runLoader(realm, file, options) {
    const src = options.root + file + "?v=1/2#a/b";

    // Adds a document to the realm (which has no DOM), run in the realm (as its source, so it can't use this script's
    // variables), which records each script which the loader writes into the page or adds to its head (in __loaded)
    vm.runInContext("(" + function (opts) {
        var loaded = this.__loaded = [];
        var attrs = { "data-base-path": opts.basePath, nonce: opts.nonceAttr };
        var script = {
            tagName: "SCRIPT",
            src: opts.src,
            async: !!opts.async,
            defer: !!opts.defer,
            nonce: opts.nonce || "",
            getAttribute: function (name) {
                return attrs[name] || null;
            }
        };
        var newScript = function (scriptSrc) {
            return {
                src: scriptSrc,
                getAttribute: function () {
                    return null;
                }
            };
        };

        // The page's scripts, a live list like a browser's (a written script is added to it), another script before the
        // loader's and the one after it
        var scripts = [newScript("https://example.com/other.js"), script];
        opts.after && scripts.push(newScript(opts.after));

        var currentScript = opts.noCurrentScript ? null : script;
        if (opts.namedElement) {
            currentScript = {
                tagName: "IMG",
                src: opts.namedElement,
                getAttribute: function (name) {
                    return name === "data-base-path" ? opts.namedElement : null;
                }
            };
        }

        this.document = {
            readyState: opts.readyState || "loading",
            currentScript: currentScript,
            getElementsByTagName: function () {
                return scripts;
            },
            write: function (html) {
                if (opts.writeThrows) {
                    var error = new Error("document.write isn't supported");
                    error.name = "InvalidStateError";
                    throw error;
                }

                if (!opts.writeIgnored) {
                    var match = /^<script src="([^"]*)"(?: nonce="([^"]*)")?><\/script>$/.exec(html);
                    loaded.push({ how: "write", html: html, src: match ? match[1] : "", nonce: match && match[2] });
                    scripts.push(newScript(match ? match[1] : ""));
                }
            },
            createElement: function (tagName) {
                return {
                    tagName: tagName,
                    setAttribute: function (name, value) {
                        this[name] = value;
                    }
                };
            },
            head: {
                appendChild: function (el) {
                    loaded.push({ how: "append " + el.tagName + (el.async ? " async" : ""), src: el.src, nonce: el.nonce });
                }
            }
        };
    } + ").call(this, " + JSON.stringify(Object.assign({ src: src }, options)) + ");", realm);
    try {
        vm.runInContext(fs.readFileSync(path.join(libRoot, file), "utf8"), realm);
    } catch (e) {
        return [{ how: "throws " + e.name + ": " + e.message, file: "" }];
    }

    // A written script's attribute values are escaped
    const unescapeAttr = (value) => value && value.replace(/&quot;/g, "\"").replace(/&amp;/g, "&");

    return JSON.parse(vm.runInContext("JSON.stringify(__loaded)", realm)).map((entry) => {
        const href = new URL(unescapeAttr(entry.src), src).href;

        return Object.assign(entry, { nonce: unescapeAttr(entry.nonce), file: href.indexOf(options.root) === 0 ? href.substring(options.root.length) : href });
    });
}

/**
 * Checks the polyfills loaders: the polyfills bundle which each loads (written into the page while it is parsed,
 * otherwise added to its head) for a runtime of each ES version, and for a runtime without only one of the functions
 * which the full bundle installs (so the loader's functions match those which the bundles install)
 */
function checkPolyfillsLoaders() {
    const root = "https://example.com/lib/";
    const nonMinBundles = polyfillBundles.filter((file) => !/\.min\.js$/.test(file));

    // The ES2016 and ES2017 functions, without which the loader loads the full bundle (as the runtimes which have them
    // support the ES2015 syntax of the later bundles) although the ES2015 bundle installs them
    const syntaxFunctions = ["Array.prototype.includes", "Object.entries", "Object.values", "Object.getOwnPropertyDescriptors", "String.prototype.padStart", "String.prototype.padEnd"];

    // The functions which the full bundle installs (each is removed on its own, a function which it needs to run, eg.
    // Object.defineProperty, isn't installed) and the latest polyfills bundle which installs it on a runtime without only
    // that function, which the loader must load
    const installed = [];
    const targets = ["Object", "Array", "Array.prototype", "String.prototype", "Number", "Math"];
    targets.forEach((target) => {
        const names = JSON.parse(vm.runInContext("JSON.stringify(Object.getOwnPropertyNames(" + target + ").filter(function (name) { return name !== 'constructor' && typeof Object.getOwnPropertyDescriptor(" + target + ", name).value === 'function'; }))", vm.createContext({})));
        names.forEach((name) => {
            // Whether the bundle installs the function (as an own property, eg. Array.prototype.toString is also inherited)
            const installs = (file) => {
                const realm = vm.createContext({});
                vm.runInContext("delete " + target + "." + name + ";", realm);
                try {
                    vm.runInContext(fs.readFileSync(path.join(libRoot, file), "utf8"), realm);
                } catch (e) {
                    return false;
                }

                return runInRealm(realm, "typeof (Object.getOwnPropertyDescriptor(" + target + ", '" + name + "') || {}).value").json === "\"function\"";
            };

            if (installs(nonMinBundles[0])) {
                const latest = nonMinBundles.filter(installs).pop();
                installed.push([target, name, syntaxFunctions.indexOf(target + "." + name) !== -1 ? nonMinBundles[0] : latest]);
            }
        });
    });

    loaderBundles.forEach((file) => {
        console.log(CYAN + file + RESET);
        const code = fs.readFileSync(path.join(libRoot, file), "utf8");
        const min = /\.min\.js$/.test(file) ? ".min.js" : ".js";
        const toMin = (bundle) => bundle.replace(/\.js$/, min);
        check("keeps \"use strict\"", hasUseStrictDirective(code));

        // The loader's code can be inline in the page's script tag, where "</script" ends the script and "<!--" changes
        // how the HTML parser finds its end
        check("can be inline in a page's script tag (it has no \"</script\" or \"<!--\")", !/<\/script|<!--/i.test(code));

        // esbuild can't convert const, let or default parameters to ES5 (unlike eg. arrow functions), so it fails for the
        // code of a build for a later ES version
        let es5Error = null;
        try {
            esbuild.transformSync(code, { target: "es5", loader: "js", logLevel: "silent" });
        } catch (e) {
            es5Error = e.errors && e.errors[0] ? e.errors[0].text : e.message;
        }

        check("has no const, let or default parameters (it runs on an ES5 runtime)", !es5Error, es5Error);

        // How the bundle is loaded, on a runtime without Array.prototype.with (so it loads the ES2022 bundle), from the
        // loader's location or the data-base-path's folder (whose bundle is relative to the page, as the realm's loaded
        // files are relative to the root, a path which isn't in it is the bundle's URL)
        const es2022Bundle = toMin("bundle/es2022/ts-polyfills-utils-es2022.js");
        [
            ["a script tag while the page is parsed writes the bundle into the page", { root: root }, "write", undefined],
            ["a script tag with a nonce adds it to the bundle (and the values are escaped)", { root: "https://example.com/a&b/lib/", nonce: "n\"1" }, "write", "n\"1"],
            ["without document.currentScript (eg. IE) the page's last script is the loader", { root: root, noCurrentScript: true }, "write", undefined],
            ["an <img> named currentScript (which replaces document.currentScript) isn't used as the loader", { root: root, namedElement: "https://other.example.com/bundle/" }, "write", undefined],
            ["after the page is parsed the bundle is added to the head", { root: root, readyState: "complete", nonce: "n1" }, "append script", "n1"],
            ["an async script tag adds the bundle to the head", { root: root, async: true }, "append script", undefined],
            ["loaded from a CDN (eg. jsDelivr) it loads the bundle from the same CDN and version", { root: "https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@1.2.3/" }, "write", undefined],
            ["a data-base-path loads the bundle from that folder (eg. a CDN)", { root: root, basePath: "https://cdn.example.com/a&b/bundle/", nonce: "n\"1" }, "write", "n\"1",
                "https://cdn.example.com/a&b/" + es2022Bundle],
            ["a relative data-base-path without a trailing / (relative to the page)", { root: root, basePath: "/static/bundle", readyState: "complete" }, "append script", undefined,
                "https://example.com/static/" + es2022Bundle],
            ["an inline loader (without a src) loads the minified bundle from its data-base-path", { root: root, src: "", basePath: "https://cdn.example.com/bundle/", nonce: "n\"1" }, "write", "n\"1",
                "https://cdn.example.com/bundle/es2022/ts-polyfills-utils-es2022.min.js"],
            ["an inline loader without document.currentScript (eg. IE) is the page's last script", { root: root, src: "", basePath: "/static/bundle", noCurrentScript: true }, "write", undefined,
                "https://example.com/static/bundle/es2022/ts-polyfills-utils-es2022.min.js"],
            ["a script tag which another script added (the browser ignores its write) adds the bundle to the head", { root: root, writeIgnored: true, nonce: "n1" }, "append script", "n1"],
            ["a script tag in an XHTML page (where document.write throws) adds the bundle to the head", { root: root, writeThrows: true }, "append script", undefined],
            ["without document.currentScript an async loader followed by another script is the last script with its file name", { root: root, async: true, noCurrentScript: true, after: "https://example.com/js/app.js" },
                "append script", undefined],
            ["without document.currentScript a renamed loader file is the last script with a data-base-path", { root: root, src: "https://example.com/js/polyfills.js", basePath: "https://cdn.example.com/bundle/",
                defer: true, readyState: "interactive", noCurrentScript: true, after: "https://example.com/js/app.js" }, "append script", undefined, "https://cdn.example.com/bundle/es2022/ts-polyfills-utils-es2022.js"],
            ["an inline loader with an async or defer attribute writes the bundle (as it is run while the page is parsed)", { root: root, src: "", basePath: "https://cdn.example.com/bundle/", async: true, defer: true },
                "write", undefined, "https://cdn.example.com/bundle/es2022/ts-polyfills-utils-es2022.min.js"],
            ["the spaces around a data-base-path are removed", { root: root, basePath: " https://cdn.example.com/bundle/ " }, "write", undefined, "https://cdn.example.com/" + es2022Bundle],
            ["a nonce which is only an attribute (eg. Firefox before 75) is added to the bundle", { root: root, nonceAttr: "n\"1" }, "write", "n\"1"],
            ["a src with only a hash (which is removed)", { root: root, src: root + file + "#a/b.min.js" }, "write", undefined]
        ].forEach(([label, options, how, nonce, bundle = es2022Bundle]) => {
            const realm = vm.createContext({});
            vm.runInContext("delete Array.prototype.with;", realm);
            const loaded = runLoader(realm, file, options);
            const passed = loaded.length === 1 && loaded[0].how === how && loaded[0].file === bundle && loaded[0].nonce === nonce &&
                (how !== "write" || (/^<script src="[^"<>]*"(?: nonce="n&quot;1")?><\/script>$/.test(loaded[0].html) && !/&(?!amp;|quot;)/.test(loaded[0].html)));
            check(label + " (" + bundle + ")", passed, "loaded " + JSON.stringify(loaded));
        });

        const inlineRealm = vm.createContext({});
        vm.runInContext("delete Array.prototype.with;", inlineRealm);
        const inlineLoaded = runLoader(inlineRealm, file, { root: root, src: "" });
        check("an inline loader without a data-base-path loads nothing (it has no location)", !inlineLoaded.length, "loaded " + JSON.stringify(inlineLoaded));

        // Without document.currentScript, a renamed loader file (without a data-base-path) which is run after the page is
        // parsed (eg. it is defer) isn't found, so it loads nothing (rather than a bundle relative to another script)
        const renamedRealm = vm.createContext({});
        vm.runInContext("delete Array.prototype.with;", renamedRealm);
        const renamedLoaded = runLoader(renamedRealm, file, { root: root, src: "https://example.com/js/polyfills.js", defer: true, readyState: "interactive", noCurrentScript: true,
            after: "https://example.com/js/app.js" });
        check("without document.currentScript a renamed loader file after the page is parsed loads nothing (it isn't found)", !renamedLoaded.length, "loaded " + JSON.stringify(renamedLoaded));

        const noDocRealm = vm.createContext({});
        let noDocError = null;
        try {
            vm.runInContext("delete Array.prototype.with;", noDocRealm);
            vm.runInContext(code, noDocRealm);
        } catch (e) {
            noDocError = e.name + ": " + e.message;
        }

        check("without a document (eg. in a worker) it loads nothing", !noDocError, noDocError);

        // A runtime of each ES version (without the functions added after it), the loader loads the bundle which installs
        // the missing functions, after which the ESNext build (which leaves out every polyfill) works. An ES2015 or ES2016
        // runtime loads the full bundle, as the ES2015 bundle needs the ES2017 functions
        [
            [5, "bundle/es5/ts-polyfills-utils.js"],
            [2015, "bundle/es5/ts-polyfills-utils.js"],
            [2016, "bundle/es5/ts-polyfills-utils.js"],
            [2017, "bundle/es6/ts-polyfills-utils-es2015.js"],
            [2019, "bundle/es6/ts-polyfills-utils-es2015.js"],
            [2020, "bundle/es2020/ts-polyfills-utils-es2020.js"],
            [2021, "bundle/es2020/ts-polyfills-utils-es2020.js"],
            [2022, "bundle/es2022/ts-polyfills-utils-es2022.js"]
        ].forEach(([version, bundle]) => {
            const realm = vm.createContext({});
            removeNatives(realm, version);
            version < 2015 && vm.runInContext("delete Symbol;", realm);
            const loaded = runLoader(realm, file, { root: root });
            const loadedFile = loaded.length === 1 ? loaded[0].file : "";
            check("on an ES" + version + " runtime" + (version < 2015 ? " without Symbol" : "") + " it loads " + toMin(bundle), loadedFile === toMin(bundle), "loaded " + JSON.stringify(loaded));

            if (loadedFile === toMin(bundle)) {
                vm.runInContext(fs.readFileSync(path.join(libRoot, loadedFile), "utf8"), realm);
                vm.runInContext("var module = { exports: {} }; var exports = module.exports;", realm);
                vm.runInContext(fs.readFileSync(path.join(libRoot, "dist/esnext/main/ts-utils.js"), "utf8"), realm);
                const failed = laterBuildChecks.filter(([expr, expected]) => runInRealm(realm, "(function (u) { return " + expr + "; })(module.exports)").json !== JSON.stringify(expected));
                check("  after it the ESNext build's helpers work", !failed.length, "failed " + failed.map(([expr]) => expr).join(" | "));
            }
        });

        // A runtime with every function (the full bundle is run first, eg. Node 18 doesn't have Array.prototype.with)
        const latestRealm = vm.createContext({});
        vm.runInContext(fs.readFileSync(path.join(libRoot, nonMinBundles[0]), "utf8"), latestRealm);
        const latestLoaded = runLoader(latestRealm, file, { root: root });
        check("on a runtime with every function it loads nothing", !latestLoaded.length, "loaded " + JSON.stringify(latestLoaded));

        // After another polyfill library (eg. core-js) on a runtime without Symbol (eg. IE 11), which added its own Symbol
        // (whose symbols are objects) and the functions, the runtime may not support the syntax of the later bundles, so
        // any function which the library didn't add loads the full bundle
        vm.runInContext("Symbol = function () {}; Symbol.iterator = {};", latestRealm);
        const libraryLoaded = runLoader(latestRealm, file, { root: root });
        check("on a runtime with another library's Symbol and every function it loads nothing", !libraryLoaded.length, "loaded " + JSON.stringify(libraryLoaded));
        ["Array.prototype.with", "Object.hasOwn", "String.prototype.matchAll"].forEach((name) => {
            vm.runInContext("delete " + name + ";", latestRealm);
            const loaded = runLoader(latestRealm, file, { root: root });
            check("on a runtime with another library's Symbol and without " + name + " it loads " + toMin(nonMinBundles[0]), loaded.length === 1 && loaded[0].file === toMin(nonMinBundles[0]),
                "loaded " + JSON.stringify(loaded));
        });

        // A runtime without Symbol loads the full bundle, which registers its Symbol polyfill
        const noSymbolRealm = vm.createContext({});
        vm.runInContext("delete Symbol;", noSymbolRealm);
        const noSymbolLoaded = runLoader(noSymbolRealm, file, { root: root });
        check("on a runtime without only Symbol it loads " + toMin(nonMinBundles[0]), noSymbolLoaded.length === 1 && noSymbolLoaded[0].file === toMin(nonMinBundles[0]),
            "loaded " + JSON.stringify(noSymbolLoaded));

        // A runtime without Symbol where the full bundle has been loaded (eg. by the page, before the loader) loads
        // nothing, as loading it again doesn't install any other function (eg. IE 9 and 10 can't have Object.setPrototypeOf)
        const fullLoadedRealm = vm.createContext({});
        removeNatives(fullLoadedRealm, 5);
        vm.runInContext("delete Symbol;", fullLoadedRealm);
        vm.runInContext(fs.readFileSync(path.join(libRoot, nonMinBundles[0]), "utf8"), fullLoadedRealm);
        vm.runInContext("delete Object.setPrototypeOf;", fullLoadedRealm);
        const fullLoaded = runLoader(fullLoadedRealm, file, { root: root });
        check("on a runtime without Symbol where the full bundle has been loaded it loads nothing", !fullLoaded.length, "loaded " + JSON.stringify(fullLoaded));

        // A runtime without only one of the functions which the full bundle installs loads the latest bundle which
        // installs it (or the full bundle, for an ES2016 or ES2017 function)
        const wrong = installed.filter(([target, name, bundle]) => {
            const realm = vm.createContext({});
            vm.runInContext("delete " + target + "." + name + ";", realm);
            const loaded = runLoader(realm, file, { root: root });

            return loaded.length !== 1 || loaded[0].file !== toMin(bundle);
        });

        check("on a runtime without only one of the " + installed.length + " functions which the full bundle installs it loads the latest bundle which installs it",
            installed.length > 40 && !wrong.length, "wrong for " + wrong.map(([target, name, bundle]) => target + "." + name + " (" + bundle + ")").join(", "));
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
        removeNatives(realm, getPolyfillsVersion(file));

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
                ["[1, 2, 3].at(-1)", 3],
                ["[1, 2, 3].with(1, 5)", [1, 5, 3]]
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

        if (!/\.min\.js$/.test(file)) {
            checkSameCode(file, distModules[file.split("/")[1]]);
        }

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
 * Loads each file as a script while Object.prototype has the property and writes (as JSON) the error or the result of each,
 * run in a new process, so it can't use any of the variables of this script. The unit tests can't check the load, as the
 * modules are loaded before a test adds the property. The property is removed before the result is written
 * @param {string} name - The name of the property (get, set, value or writable)
 * @param {{ file: string, isPoly: boolean, removes: string[][] }[]} files - The files, whether each is a polyfills bundle
 * and the [target, name] of each native function which is removed while it is loaded and used
 */
function inheritedDescriptorCheck(name, files) {
    const nodeFs = require("fs");
    const nodeVm = require("vm");
    const codes = files.map((entry) => nodeFs.readFileSync(entry.file, "utf8"));
    const targets = { "Object": Object, "Array": Array, "Array.prototype": Array.prototype, "String.prototype": String.prototype, "Number": Number, "Math": Math };
    const hasOwn = Object.prototype.hasOwnProperty;

    // Node adds these globals for the -e option, without them the files run like a script of a page
    delete globalThis.module;
    delete globalThis.exports;

    const results = files.map((entry, idx) => {
        let result;

        const natives = entry.removes.map(([target, fnName]) => {
            const native = Object.getOwnPropertyDescriptor(targets[target], fnName);
            delete targets[target][fnName];

            return native;
        });

        delete globalThis.nevware21;
        delete globalThis["__tsUtils$gblCfg"];
        Object.prototype[name] = name === "value" ? "polluted" : (name === "writable" ? true : function () {
            return "polluted";
        });

        try {
            nodeVm.runInThisContext(codes[idx]);

            if (entry.isPoly) {
                const missing = entry.removes.filter(([target, fnName]) => {
                    return typeof targets[target][fnName] !== "function" || targets[target][fnName].name !== fnName;
                }).map((remove) => remove.join("."));

                // The functions which define a property: the iterators, and fromEntries for a key which is inherited
                result = missing.length ? "missing " + missing.join(", ") : [
                    [7].keys().next().value, "ab".matchAll(/b/g).next().value.index, Object.fromEntries([[name, 2]])[name]
                ];
            } else {
                const u = globalThis.nevware21["ts-utils"];
                const writable = u.getWritableLazy(() => 1);
                const deferred = u.getWritableDeferred(() => 1);
                const timer = u.scheduleTimeout(() => {}, 100000);
                const enabled = timer.enabled;
                timer.cancel();
                writable.v = 4;
                deferred.v = 5;

                result = [
                    u.createCachedValue(1).v, u.getDeferred(() => 2).v, u.getLazy(() => 3).v, writable.v, deferred.v,
                    u.safeGetLazy(() => 6, 0).v, u.createEnum({ A: 7 }).A, enabled, timer.enabled,
                    u.iterToArray(u.createArrayIterator([8]))[0], u.objDefine({}, "a", { v: 9 }).a,
                    u.arrKeys([7]).next().value,

                    // Only the ES5 build has the Symbol polyfill
                    u.polyNewSymbol ? u.polyNewSymbol("a").description : "a",
                    u.polySymbolFor ? u.polySymbolKeyFor(u.polySymbolFor("b")) : "b"
                ];
            }
        } catch (e) {
            result = e.name + ": " + e.message;
        }

        delete Object.prototype[name];

        // Put the native functions back, so the next file doesn't run with the polyfills which this one installed (a
        // function which this version of Node doesn't have is only removed)
        entry.removes.forEach(([target, fnName], removeIdx) => {
            delete targets[target][fnName];
            natives[removeIdx] && Object.defineProperty(targets[target], fnName, natives[removeIdx]);
        });

        return result;
    });

    // The JSON is only the results when every property was removed. The process exits once it is written, as a timer which
    // a failure left running would keep it alive until the timeout, which hides the failure
    process.stdout.write(JSON.stringify(hasOwn.call(Object.prototype, name) ? "not removed" : results), () => process.exit());
}

/**
 * Checks that each main bundle, dist main module and polyfills bundle loads and works when a page or another library has
 * added a get, set, value or writable property to Object.prototype (#733). It runs in a new process for each property, as
 * Node aborts ("Invalid property descriptor") when a script of a VM context whose Object.prototype has a get or set
 * assigns a global (eg. the global which the bundle adds). Each file is loaded without the native functions which were
 * added after the ES version of its build, so a main bundle uses its own versions of them
 */
function checkInheritedDescriptor() {
    const versions = { es5: 5, es6: 2015, es2020: 2020, es2022: 2022, esnext: Infinity };
    const files = mainBundles.concat(Object.keys(distModules).map((build) => "dist/" + build + "/main/ts-utils.js"), polyfillBundles).map((file) => {
        const version = versions[file.split("/")[1]];
        const removes = [];
        Object.keys(removedNatives).forEach((target) => {
            Object.keys(removedNatives[target]).forEach((name) => {
                removedNatives[target][name] > version && removes.push([target, name]);
            });
        });

        return { file: file, isPoly: polyfillBundles.includes(file), removes: removes };
    });

    ["get", "set", "value", "writable"].forEach((name) => {
        console.log(CYAN + "Object.prototype." + name + RESET);

        let results;
        let error;
        try {
            results = JSON.parse(childProcess.execFileSync(process.execPath, [
                "-e",
                "(" + inheritedDescriptorCheck.toString() + ")(" + JSON.stringify(name) + ", " + JSON.stringify(files) + ")"
            ], { cwd: libRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 }));
        } catch (e) {
            error = String(e.stderr || "").split(/\r?\n/).filter((line) => /^\w*Error\b/.test(line))[0] || e.message.split("\n")[0];
        }

        files.forEach((entry, idx) => {
            const result = JSON.stringify(results && results[idx]);
            check(entry.file + (entry.isPoly ? " installs the polyfills" : " loads and works"),
                result === (entry.isPoly ? "[0,1,2]" : "[1,2,3,4,5,6,7,true,false,8,9,0,\"a\",\"b\"]"), error || "returned " + result);
        });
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
 * Checks that the file has the code of its build's dist module, only adding the UMD or IIFE wrapper (so it isn't the file
 * of another build, which has the same exports)
 * @param {string} file - The file (relative to lib/)
 * @param {string} modModule - The build's dist module (relative to lib/)
 */
function checkSameCode(file, modModule) {
    // The trimmed lines without the comments (a bundle has fewer) and the "export { ... }" and "exports.name = name;" lines
    const [lines, modLines] = [file, modModule].map((name) => fs.readFileSync(path.join(libRoot, name), "utf8").split(/\r?\n/)
        .map((line) => line.trim()).filter((line) => line && !/^(\/\/|exports?[\s.{])/.test(line)));
    const lineSet = new Set(lines);
    const modSet = new Set(modLines);
    const missingLines = modLines.filter((line) => !lineSet.has(line));
    const addedLines = lines.filter((line) => !modSet.has(line));
    check(file + " has the code of " + modModule + ", only adding the wrapper", !missingLines.length && addedLines.length <= 5,
        missingLines.length + " of its lines are missing and " + addedLines.length + " are added (the UMD wrapper is 5)");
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
 * Returns the first for loop of the code which Safari 10 rejects with "SyntaxError: Cannot declare a let variable twice",
 * so nothing in the file runs (https://bugs.webkit.org/show_bug.cgi?id=171041): a loop directly in the body of a function
 * (or at the top level of the file, but not in a block, an if or a label) with a let or const variable that has the name
 * of a parameter, a var or a function of that function. It is valid code, which a minifier creates as it reuses the names
 * @param {string} code - The code to check
 * @returns {string | null} The start of the loop with its line and column, or null when there is no such loop
 */
function findSafariForLoop(code) {
    const sourceFile = ts.createSourceFile("bundle.js", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    let found = null;

    // Adds the names which a parameter or variable declares, more than one when it is destructured
    function addNames(name, names) {
        if (ts.isIdentifier(name)) {
            names.add(name.text);
        } else {
            name.elements.forEach((element) => element.name && addNames(element.name, names));
        }
    }

    // Adds the names of the vars in the node (a var in a block is a variable of the function), not of a nested function
    function addVars(node, names) {
        if (ts.isVariableDeclarationList(node) && !(node.flags & ts.NodeFlags.BlockScoped)) {
            node.declarations.forEach((declaration) => addNames(declaration.name, names));
        }

        if (!ts.isFunctionLike(node)) {
            ts.forEachChild(node, (child) => addVars(child, names));
        }
    }

    // Checks the statements of a function's body (or of the file, which has no parameters)
    function checkStatements(statements, parameters) {
        const loops = statements.filter((node) => (ts.isForStatement(node) || ts.isForInStatement(node) || ts.isForOfStatement(node)) &&
            node.initializer && ts.isVariableDeclarationList(node.initializer) && (node.initializer.flags & ts.NodeFlags.BlockScoped));
        if (loops.length) {
            const names = new Set();
            parameters.forEach((parameter) => addNames(parameter.name, names));
            statements.forEach((node) => {
                ts.isFunctionDeclaration(node) && node.name && names.add(node.name.text);
                addVars(node, names);
            });

            loops.forEach((loop) => {
                const loopNames = new Set();
                loop.initializer.declarations.forEach((declaration) => addNames(declaration.name, loopNames));
                if (!found && Array.from(loopNames).some((name) => names.has(name))) {
                    const start = sourceFile.getLineAndCharacterOfPosition(loop.getStart(sourceFile));
                    found = (start.line + 1) + ":" + (start.character + 1) + " " + loop.getText(sourceFile).substring(0, 60);
                }
            });
        }
    }

    function visit(node) {
        if (ts.isFunctionLike(node) && node.body && ts.isBlock(node.body)) {
            checkStatements(node.body.statements, node.parameters);
        }

        ts.forEachChild(node, visit);
    }

    checkStatements(sourceFile.statements, []);
    visit(sourceFile);

    return found;
}

/**
 * Checks that the ES2015 dist and bundle code has no for loop which Safari 10 rejects
 */
function checkSafariForLoops() {
    console.log(CYAN + "No for loop which Safari 10 rejects" + RESET);
    safari10Files.forEach((file) => {
        const loop = findSafariForLoop(fs.readFileSync(path.join(libRoot, file), "utf8"));
        check(file, !loop, loop);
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
        // A removed import bundles to nothing, the smallest polyfills bundle (ES2022) is ~3 kb
        check("an import of " + file + " is kept (" + code.length + " bytes)", code.length > 2000);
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
    // The fields of lib/package.json (the published one) which a bundler or tool that doesn't read "exports" uses, and the
    // one which jsDelivr uses. They are checked first, as a later check stops at the first file which doesn't exist
    console.log(CYAN + "package.json fields" + RESET);
    const libPackage = JSON.parse(fs.readFileSync(path.join(libRoot, "package.json"), "utf8"));
    Object.keys(packageFields).forEach((field) => {
        const file = packageFields[field];
        const exists = fs.existsSync(path.join(libRoot, file));
        check("lib/package.json's " + field + " is ./" + file, exists && libPackage[field] === "./" + file,
            "it is " + JSON.stringify(libPackage[field]) + (exists ? "" : " and " + file + " doesn't exist"));
    });

    // jsDelivr serves the jsdelivr field's file for a URL of the package without a file path, which a page loads with a
    // script tag. Without the field it serves the file which the browser condition gives, a CommonJS module, so the page
    // failed with "module is not defined" (#730)
    let cdnResult;
    try {
        const cdnRealm = vm.createContext({});
        vm.runInContext(fs.readFileSync(path.join(libRoot, libPackage.jsdelivr || libPackage.exports["."].browser.default), "utf8"), cdnRealm);
        cdnResult = vm.runInContext("nevware21['ts-utils'].strLeft('jsdelivr', 2)", cdnRealm);
    } catch (e) {
        cdnResult = e.name + ": " + e.message;
    }

    check("jsDelivr's default file runs as a script and adds the nevware21[\"ts-utils\"] global", cdnResult === "js", "returned " + cdnResult);

    // Without its sideEffects (or with an extra entry) esbuild still keeps an import of the polyfills bundles and
    // removes an unused import of the main module (its code has no side effects), so the esbuild checks pass. Each build's
    // mod/browser.js is listed for Rolldown and Vite, which otherwise leave out its "export *" (#742, esbuild reads the
    // package.json of its folder), see bundlers-treeshake-check.js
    const sideEffects = polyfillBundles.concat(loaderBundles, Object.keys(distModules).map((build) => path.posix.dirname(distModules[build]) + "/browser.js"))
        .map((file) => "./" + file);
    check("lib/package.json's sideEffects is " + sideEffects.join(", "),
        JSON.stringify(libPackage.sideEffects) === JSON.stringify(sideEffects),
        "it is " + JSON.stringify(libPackage.sideEffects));

    // The maps of the later builds' main modules, main bundles and minified polyfills bundles don't embed the source text
    // (see lib/rollup.config.js), so a debugger can only show the source from its URL, the release tag's file, which is the
    // source before it is pre-processed for the build. So the lines of each map must be those of the repo's file, which is
    // checked for each function of a file which isn't minified
    console.log(CYAN + "Source maps" + RESET);
    const tagUrl = "https://raw.githubusercontent.com/nevware21/ts-utils/refs/tags/" + libPackage.version + "/";
    const sourceLines = {};
    asciiOnlyFiles.forEach((file) => {
        const map = JSON.parse(fs.readFileSync(path.join(libRoot, file + ".map"), "utf8"));
        const problems = map.sources.filter((source) => {
            const sourceFile = path.join(repoRoot, source.replace(tagUrl, ""));
            const exists = source.indexOf(tagUrl) === 0 && fs.existsSync(sourceFile);
            if (exists && !sourceLines[source]) {
                sourceLines[source] = fs.readFileSync(sourceFile, "utf8").split(/\r?\n/);
            }

            return !exists;
        }).map((source) => source + " isn't a file of the release tag");

        const embeds = !/^dist\/es(20\d\d|next)\/main\/|^bundle\/es20\d\d\/((umd|iife)\/|.*\.min\.js$)/.test(file);
        const embedded = (map.sourcesContent || []).filter((content) => !!content).length;
        if (embedded !== (embeds ? map.sources.length : 0)) {
            problems.push(embedded + " of its " + map.sources.length + " sources have their text");
        }

        if (!problems.length && !/\.min\.js$/.test(file)) {
            const sourceMap = new SourceMap(map);
            fs.readFileSync(path.join(libRoot, file), "utf8").split(/\r?\n/).forEach((line, idx) => {
                const match = /^(\s*(?:export )?function )(\w+)\(/.exec(line);
                const entry = match && sourceMap.findEntry(idx, match[1].length);
                if (entry && entry.originalSource && (sourceLines[entry.originalSource][entry.originalLine] || "").indexOf(match[2]) === -1) {
                    problems.push(match[2] + "() isn't on line " + (entry.originalLine + 1) + " of " + entry.originalSource.replace(tagUrl, "") + " (run \"npm run build\" after changing the source)");
                }
            });
        }

        check(file + ".map " + (embeds ? "embeds" : "only has the URLs of") + " its sources", !problems.length, problems.length + " problem(s), eg. " + problems[0]);
    });

    checkPolyfillBundles();
    checkPolyfillsLoaders();
    checkMainBundles();
    checkInheritedDescriptor();
    checkAsciiOnly();
    checkSafariForLoops();
    checkSideEffects();
    await checkPolyfillImports();
    await checkConsumers();

    // The package resolved by its name through the "exports" map, with no condition, each build's condition and more
    // than one condition. The paths are compared relative to lib/, as the drive letter's case may differ on Windows
    const entry = path.join(libRoot, "test", "exports-entry.js");
    // A consumer of the package, for resultChecks: it has its own package.json, as node-resolve doesn't use the
    // "sideEffects" of a package which imports itself (the repo's package.json has the package's name). Each call is made
    // from the consumer's entry (entry-<name>.js), from a library which has no side effects (result-lib/<name>.js) and
    // from a lazily loaded module (lazy-<name>.js), and twoCallsCheck from the entry (two-calls.js)
    const consumerRoot = path.join(repoRoot, "build", "bundle-runtime-check");
    const consumerPackage = path.join(consumerRoot, "node_modules", "@nevware21", "ts-utils");
    fs.rmSync(consumerRoot, { recursive: true, force: true });
    ["package.json"].concat(Object.keys(distModules).map((build) => distModules[build])).forEach((file) => {
        const target = path.join(consumerPackage, file);
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(path.join(libRoot, file), target);
    });

    fs.mkdirSync(path.join(consumerRoot, "node_modules", "result-lib"));
    fs.writeFileSync(path.join(consumerRoot, "package.json"), JSON.stringify({ name: "bundle-runtime-check", private: true }, null, 4) + "\n");
    fs.writeFileSync(path.join(consumerRoot, "node_modules", "result-lib", "package.json"), JSON.stringify({ name: "result-lib", version: "1.0.0", sideEffects: false }, null, 4) + "\n");
    Object.keys(resultChecks).forEach((name) => {
        const caller = "import { " + name + " } from \"@nevware21/ts-utils\";\nexport function result() {\n    return " + resultChecks[name] + " ? \"right\" : \"wrong\";\n}\n";
        fs.writeFileSync(path.join(consumerRoot, "node_modules", "result-lib", name + ".js"), caller);
        fs.writeFileSync(path.join(consumerRoot, "lazy-" + name + ".js"), caller);
        fs.writeFileSync(path.join(consumerRoot, "entry-" + name + ".js"), "import { " + name + " } from \"@nevware21/ts-utils\";\nexport default " + resultChecks[name] + " ? \"right\" : \"wrong\";\n");
        fs.writeFileSync(path.join(consumerRoot, "library-" + name + ".js"), "import { result } from \"result-lib/" + name + ".js\";\nexport default result();\n");
        fs.writeFileSync(path.join(consumerRoot, "lazy-entry-" + name + ".js"), "export default import(\"./lazy-" + name + ".js\").then((lazy) => lazy.result());\n");
    });
    fs.writeFileSync(path.join(consumerRoot, "two-calls.js"), twoCallsCheck);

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
            // The dist module is a .js file and lib/package.json doesn't set "type" (the dist main modules are UMD), so its
            // folder has a package.json which does (written by lib/rollup.config.js), which is also the one that esbuild,
            // Parcel, webpack and Rspack read the file's "sideEffects" from, and that webpack and Rspack read the version
            // of a Module Federation shared module from, so it has the package's version (and nothing else, eg. a name).
            // Without it a tool which uses Node's rules to tell whether a .js file is an ES module runs the dist module as
            // CommonJS and fails, eg. Jest's ES module mode with jsdom, which only sets the browser condition, so an
            // import matches the import condition. Node is given the dist module by its path, without its detection of
            // the module syntax
            // (Node 20.19+ and 22.7+), so that only the package.json decides
            const modFolder = path.dirname(modModule);
            const modPackageFile = path.join(libRoot, modFolder, "package.json");
            const modPackage = fs.existsSync(modPackageFile) ? fs.readFileSync(modPackageFile, "utf8") : "";
            check(modFolder + "/package.json has \"type\": \"module\", \"sideEffects\": [\"./browser.js\"] and the version " + libPackage.version,
                modPackage.replace(/\s/g, "") === JSON.stringify({ type: "module", sideEffects: ["./browser.js"], version: libPackage.version }), "it is " + (modPackage || "missing"));

            let modImport = null;
            let modError = null;
            try {
                modImport = JSON.parse(childProcess.execFileSync(process.execPath,
                    (process.allowedNodeEnvironmentFlags.has("--experimental-detect-module") ? ["--no-experimental-detect-module"] : []).concat([
                        "--input-type=module",
                        "-e",
                        "const m = await import(\"@nevware21/ts-utils/" + modModule + "\"); console.log(JSON.stringify({ names: Object.keys(m).length, isCommonJs: \"default\" in m }));"
                    ]), { cwd: libRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 }));
            } catch (e) {
                modError = String(e.stderr || "").split(/\r?\n/).filter((line) => /^\w*Error\b/.test(line))[0] || e.message.split("\n")[0];
            }

            check("Node imports " + modModule + " by its path as an ES module", !!modImport && modImport.names > 0 && !modImport.isCommonJs, modError || JSON.stringify(modImport));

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

            checkSameCode(mainModule, modModule);

            // The files of the browser condition, loaded by their path as Node always sets the node condition, which matches
            // first. Jest's ES module mode with jsdom loads the same files, as neither reads the browser field
            let browserFiles = null;
            let browserError = null;
            try {
                browserFiles = JSON.parse(childProcess.execFileSync(process.execPath, [
                    "--input-type=module",
                    "-e",
                    "import { createRequire } from \"module\"; const req = createRequire(process.cwd() + \"/package.json\"); const main = req(\"./" + mainModule + "\");" +
                    " const imported = await import(\"@nevware21/ts-utils/" + modFolder + "/browser.js\"); const names = Object.keys(main);" +
                    " console.log(JSON.stringify({ names: names.length, imported: names.filter((name) => imported[name] === main[name]).length, required: req(\"./" + path.posix.dirname(mainModule) + "/browser.js\") === main }));"
                ], { cwd: libRoot, encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], timeout: 60000 }));
            } catch (e) {
                browserError = String(e.stderr || "").split(/\r?\n/).filter((line) => /^\w*Error\b/.test(line))[0] || e.message.split("\n")[0];
            }

            check(modFolder + "/browser.js (an import with the browser condition) and " + path.posix.dirname(mainModule) + "/browser.js (a require()) are one copy, " + mainModule,
                !!browserFiles && browserFiles.names > 0 && browserFiles.imported === browserFiles.names && browserFiles.required, browserError || JSON.stringify(browserFiles));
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

        // Once for each build, with the consumer (see consumerRoot). Each call has its own bundle, as another use of the
        // function in the bundle hides a wrong result
        if (conditions.length < 2) {
            const wrong = [];
            const used = [];
            const names = Object.keys(resultChecks).filter((name) => build === "es5" || es5ResultChecks.indexOf(name) === -1);
            const inputs = [];
            names.forEach((name) => {
                [["entry-", "entry"], ["library-", "library"], ["lazy-entry-", "lazy module"]].forEach(([entryName, from]) => {
                    inputs.push([entryName + name + ".js", name + " (" + from + ")"]);
                });
            });
            inputs.push(["two-calls.js", "arrUnique after encodeAsBase64(null)"]);
            for (const [input, label] of inputs) {
                const resultBundle = await rollup({
                    input: path.join(consumerRoot, input),
                    plugins: [nodeResolve({ exportConditions: conditions })],
                    onwarn: () => {}
                });
                const code = (await resultBundle.generate({ format: "iife", name: "result", inlineDynamicImports: true })).output[0].code;
                (await vm.runInNewContext(code + "\nresult;")) === "right" || wrong.push(label);
                resultBundle.watchFiles.forEach((file) => {
                    const usedFile = toImportPath(path.relative(consumerPackage, file));
                    usedFile.indexOf("..") !== 0 && used.indexOf(usedFile) === -1 && used.push(usedFile);
                });
            }

            check("Rollup (with the package in a consumer's node_modules) uses " + modModule, used.join() === modModule, "used " + JSON.stringify(used));
            check("Rollup gives the right result for a tested call of " + names.length + " functions of " + modModule + ", from the entry, a library which has no side effects and a lazily loaded module, and for two calls in one bundle",
                !wrong.length, "wrong for " + wrong.join(", "));
        }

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
        // dist module (without module an import matches import and a require() default, so it has two copies). The
        // react-native condition (which Metro sets, but not module) added to the build's conditions also has one copy,
        // the dist main module
        const withModule = conditions.concat(["module"]);
        for (const [platform, platformConditions, expected] of [
            ["browser", conditions.length ? withModule : undefined, modModule],
            ["node", conditions.length ? withModule : undefined, modModule],
            ["neutral", withModule, modModule],
            ["neutral", conditions.concat(["react-native"]), mainModule]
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

            check("esbuild (with the " + platform + " platform and " + (platformConditions ? "the " + platformConditions[platformConditions.length - 1] + " condition" : "its default conditions") + ") bundles one copy, " + expected + ", for an import and a require()",
                inputs.length === 1 && inputs[0] === expected, "bundled " + JSON.stringify(inputs));
        }

        // esbuild's browser platform with its own conditions (as eg. Wrangler runs it, and its default before v0.16), which
        // sets browser and import (or require) but not module. The package.json browser field gives both the dist module, so
        // a bundle which imports and requires the package has one copy, and an import on its own is tree-shaken. The size of
        // the import is compared with the same bundle with the module condition
        for (const [name, source] of [
            ["an import and a require()", "import * as imported from \"@nevware21/ts-utils\";\nexport default [imported, require(\"@nevware21/ts-utils\")];"],
            ["an import", "import { isString } from \"@nevware21/ts-utils\";\nconsole.log(isString(\"a\"));"]
        ]) {
            const both = /require/.test(name);
            const bundles = [conditions, withModule].map((browserConditions) => {
                try {
                    const built = esbuild.buildSync({
                        stdin: { contents: source, resolveDir: path.join(libRoot, "test") },
                        absWorkingDir: libRoot,
                        bundle: true,
                        minify: true,
                        platform: "browser",
                        conditions: browserConditions,
                        format: "esm",
                        metafile: true,
                        write: false,
                        logLevel: "silent"
                    });
                    return { size: built.outputFiles[0].contents.length, inputs: Object.keys(built.metafile.inputs).filter((file) => file !== "<stdin>").sort() };
                } catch (e) {
                    return { size: 0, inputs: [e.errors && e.errors[0] ? e.errors[0].text : e.message.split("\n")[0]] };
                }
            });
            const modBrowser = path.posix.join(path.posix.dirname(modModule), "browser.js");
            const mainBrowser = path.posix.join(path.posix.dirname(mainModule), "browser.js");
            check("esbuild (with the browser platform and its own conditions) bundles " + (both ? "one copy, " : "and tree-shakes ") + modModule + ", for " + name,
                bundles[0].inputs.join() === (both ? [mainBrowser] : []).concat([modBrowser, modModule]).join() && (both || (bundles[0].size > 0 && bundles[0].size === bundles[1].size)), "bundled " + JSON.stringify(bundles));
        }

        // A bundle which runs, with the same conditions, and with the module condition (or esbuild's defaults, which add it):
        // as it also requires the package, esbuild wraps the dist module in a function, which the import has to call (#742).
        // The require() is never called, as it would also initialize the dist module, but it has to be in the bundle, as
        // esbuild otherwise doesn't wrap it, so another run (in its own realm) calls it. An unused import has to add nothing
        for (const [runConditions, conditionsName] of [
            [conditions, "its own conditions"],
            [conditions.length ? withModule : undefined, conditions.length ? "the module condition" : "its default conditions"]
        ]) {
            const browserBundle = (contents) => esbuild.buildSync({
                stdin: { contents: contents, resolveDir: path.join(libRoot, "test") },
                absWorkingDir: libRoot,
                bundle: true,
                minify: true,
                platform: "browser",
                conditions: runConditions,
                format: "iife",
                write: false,
                logLevel: "silent"
            }).outputFiles[0].text;
            let result;
            let loads = null;
            let unused;
            try {
                const code = browserBundle("import { arrSlice } from \"@nevware21/ts-utils\";\nif (globalThis.neverSet) {\n    globalThis.loaded = require(\"@nevware21/ts-utils\");\n}\nglobalThis.result = arrSlice([1, 2], 1).join();");
                const loadRealm = vm.createContext({ neverSet: true });
                vm.runInContext(code, loadRealm);
                loads = !!loadRealm.loaded;

                const realm = vm.createContext({});
                vm.runInContext(code, realm);
                result = realm.result;
            } catch (e) {
                result = e.errors && e.errors[0] ? e.errors[0].text : e.name + ": " + e.message.split("\n")[0];
            }

            try {
                unused = browserBundle("import \"@nevware21/ts-utils\";") === browserBundle("") ? "" : "the bundle has code of the package";
            } catch (e) {
                unused = e.message.split("\n")[0];
            }

            check("esbuild (with the browser platform and " + conditionsName + ") runs an import in a bundle whose require() is never called",
                loads && result === "2", (loads === false ? "the bundle doesn't have the require(), " : "") + "the result is " + result);
            check("esbuild (with the browser platform and " + conditionsName + ") removes an unused import", !unused, unused);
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
