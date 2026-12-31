/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

// Checks that a consumer's import of the package tree-shakes with each bundler (webpack, Rspack, Rollup, Rolldown, Vite,
// esbuild and Parcel), and gives the sizes of the bundles. treeshake-check.js checks every export with Rollup (an unused
// import also with esbuild), with each dist module imported by its path. This checks what a consumer gets: the packed
// package (npm pack, run "npm run build" first) is installed into a project, which imports it by its name, so each
// bundler selects the file from the package.json "exports" map (Parcel, which doesn't read it by default, from the
// module field) and reads "sideEffects" from the package.json which it uses for the dist module (esbuild, Parcel, webpack
// and Rspack only read the one of the dist module's folder, which lib/rollup.config.js writes), with its own production
// settings and minifier.
//
// For each bundler, each build which it can select (the ES5 build is the default, a later build is selected by its
// condition) and each of the bundles (SCENARIOS) it checks that:
// - the bundler selected the build's dist module (dist/<build>/mod/ts-utils.js), and no other code of the package. With
//   its own settings each of these bundlers sets the module condition, or (Parcel) reads the module field, which gives
//   it the dist module, so esbuild is also run with its own conditions (as eg. Wrangler runs it), which leaves the import
//   to the browser condition, whose file loads the dist module (the package.json browser field): a bundle is only
//   tree-shaken when that also gives the dist module (the dist main module is UMD, which no bundler tree-shakes)
// - a bundle which imports the package and has a CommonJS file which requires it (eg. a dependency) has one copy of it, and
//   the import works before the require() runs
// - the minified bundle is within the limit of the bundle, so it only has the code of the functions which it uses (the
//   bundle which uses every export has no limit, it is what a bundle has without tree-shaking)
// - the bundle runs and logs the expected result. One more bundle calls 20 functions, most of them with the
//   annotation, and tests each result (a call which a bundler can fold wrongly), and has to log what Node logs with the
//   build's dist module, so a bundler which changes a function's result fails (tree-shaking alone doesn't show it)
//
// It also checks that:
// - webpack gives the package to a Module Federation share scope with the package's version and without a warning, for
//   each build. webpack (and Rspack) read the version of a shared module from the nearest package.json of its file, which
//   is the one of the dist module's folder: without a version there the package is shared as version 0, which the
//   range of a consumer's dependency (eg. ^0.21.1) doesn't match, so each container loads its own copy
// - an import works with Rolldown, Vite and esbuild when a config sets its own conditions, with browser and without
//   module, in a bundle which also requires the package, for each build, and an unused import adds nothing. The import
//   then uses the file of the browser condition (dist/<build>/mod/browser.js), whose "export *" they leave out unless
//   the package.json which they read lists the file in "sideEffects", and with it the call which initializes the dist
//   module (#742). Rolldown and Vite only do this for some imports, so it uses two which go through another file's
//   "export *" of the package: an import of the app's file, as an object, and an import by name of a package which
//   lists its file in "sideEffects", as docs/build-selection.md describes (with "sideEffects": false it can still
//   throw)
// - Vite 7 with the same conditions uses the dist module for an import, for each build: an import() has the functions, a
//   bundle of a few functions is tree-shaken, and one which also requires the package has one copy of it. Vite 6 and 7
//   only do this as the package.json browser field also replaces mod/browser.js, otherwise an import gets the UMD module
// - docs/bundler-sizes.md has the bundles and the bundlers (with their versions, minifiers and options) which are given
//   here, so the page is written again (--update) when one of them changes. The sizes aren't compared, as they change a
//   little with the packages which the bundlers depend on
//
// The bundlers aren't dev dependencies of the repo, they are installed once into build/bundlers-treeshake-check (which
// git ignores) with the versions given here (BUNDLERS), and reused until a version changes. Only the packages which are
// named here have a fixed version: a package which they depend on is the newest one which its range allows when they
// are installed (there is no lock file), and is given a version here (PINNED) when a release of it breaks a bundler.
// They need Node 22.22 or later (Rollup 5), and CI runs this with Node 22 only, as a run needs the network and about a
// minute.
//
// Usage:
//   npm run bundlers-treeshake-check                Check every bundler, and that docs/bundler-sizes.md names them
//   npm run bundlers-treeshake-check -- --update    Also write docs/bundler-sizes.md, with the sizes

"use strict";

const fs = require("fs");
const os = require("os");
const path = require("path");
const url = require("url");
const vm = require("vm");
const zlib = require("zlib");
const childProcess = require("child_process");
const { createRequire } = require("module");

const repoRoot = path.resolve(__dirname, "../..");
const libRoot = path.join(repoRoot, "lib");
const workRoot = path.join(repoRoot, "build", "bundlers-treeshake-check");
const appRoot = path.join(workRoot, "app");
const packageRoot = path.join(appRoot, "node_modules", "@nevware21", "ts-utils");
const docFile = path.join(repoRoot, "docs", "bundler-sizes.md");

// Loads a bundler from the folder which the bundlers are installed into
const bundlerRequire = createRequire(path.join(workRoot, "package.json"));

// The builds, with the condition which selects each (the ES5 build is the default) and its dist folder
const BUILDS = [
    { name: "ES5", condition: null, folder: "es5" },
    { name: "ES2015", condition: "es2015", folder: "es6" },
    { name: "ES2020", condition: "es2020", folder: "es2020" },
    { name: "ES2022", condition: "es2022", folder: "es2022" },
    { name: "ESNext", condition: "esnext", folder: "esnext" }
];

// The bundles: the code of the entry (ES5 syntax, so no bundler has to convert it), the limit of the minified bundle in
// bytes (for every bundler and build, so it is well above the largest, a bundle which isn't tree-shaken is over 40,000)
// and what the bundle logs when it runs (for the whole package it is the number of exports of the build). A bundle with
// compare logs what Node logs when it runs the entry with the build's dist module. One with requires also has that file, a
// CommonJS one which requires the package. Neither is on the page (its size isn't one which a consumer compares)
const SCENARIOS = [
    {
        name: "unused",
        title: "Unused import",
        imports: "`import \"@nevware21/ts-utils\";`, which uses nothing",
        limit: 100,
        expected: "",
        code: "import \"@nevware21/ts-utils\";\n"
    },
    {
        name: "two",
        title: "Two helpers",
        imports: "`isString` and `arrForEach`",
        limit: 2500,
        expected: "[\"a\",\"b\"]",
        code: [
            "import { arrForEach, isString } from \"@nevware21/ts-utils\";",
            "var found = [];",
            "arrForEach([\"a\", 1, \"b\"], function (value) {",
            "    isString(value) && found.push(value);",
            "});",
            "console.log(JSON.stringify(found));",
            ""
        ].join("\n")
    },
    {
        name: "helpers",
        title: "14 helpers",
        imports: "`arrFind`, `arrForEach`, `arrIncludes`, `arrMap`, `isArray`, `isFunction`, `isString`, `objAssign`, `objEntries`, `objForEachKey`, " +
            "`strEndsWith`, `strPadStart`, `strStartsWith` and `strTrim`. Several of them call a polyfill on a runtime without the native function, which the ES5 build includes and a later build leaves out",
        limit: 9000,
        expected: "{\"types\":[\"other\",\"string\",\"array\",\"function\"],\"a\":\"--x\",\"b\":\"--y\",\"found\":\"two\",\"has\":true,\"starts\":true}",
        code: [
            "import { arrFind, arrForEach, arrIncludes, arrMap, isArray, isFunction, isString, objAssign, objEntries, objForEachKey, strEndsWith, strPadStart, strStartsWith, strTrim } from \"@nevware21/ts-utils\";",
            "var values = [1, \"two\", [3], function () {}];",
            "var result = objAssign({}, {",
            "    types: arrMap(values, function (value) {",
            "        return isString(value) ? \"string\" : isArray(value) ? \"array\" : isFunction(value) ? \"function\" : \"other\";",
            "    })",
            "});",
            "objForEachKey({ a: \" x \", b: \"y\" }, function (key, value) {",
            "    result[key] = strPadStart(strTrim(value), 3, \"-\");",
            "});",
            "arrForEach(objEntries({ found: arrFind(values, isString), has: arrIncludes(values, 1) }), function (entry) {",
            "    result[entry[0]] = entry[1];",
            "});",
            "result.starts = strStartsWith(\"ts-utils\", \"ts\") && strEndsWith(\"ts-utils\", \"utils\");",
            "console.log(JSON.stringify(result));",
            ""
        ].join("\n")
    },
    {
        name: "all",
        title: "Whole package",
        imports: "`import * as utils from \"@nevware21/ts-utils\";`, which uses every export (what a bundle has without tree-shaking)",
        limit: 0,
        expected: null,
        code: "import * as utils from \"@nevware21/ts-utils\";\nconsole.log(Object.keys(utils).length);\n"
    },
    {
        // Functions with the annotation (15 of them, before #724 most returned a variable which is declared without a
        // value), each result tested, which is what a bundler can get wrong when it folds a call of such a function:
        // Rollup 4.9.2 and later gave a tested result of arrUnique, encodeAsBase64, encodeAsBase64Url and strTruncate a
        // wrong value (#724, bundle-runtime-check.js checks more functions, each in its own bundle). arrAt, arrWith,
        // strAt and strMatchAll call their polyfill (which has the annotation) only where the native function is
        // missing, so on Node they check the wrapper's result, and arrFrom only turns strMatchAll's iterator into an array
        name: "results",
        title: "Function results",
        imports: "20 functions, whose results are compared with the dist module's",
        limit: 25000,
        compare: true,
        code: [
            "import { arrAt, arrFrom, arrRotate, arrSample, arrUnique, arrUnzip, arrWith, arrZip, decodeBase64, decodeBase64Url, decodeUri, encodeAsBase64, encodeAsBase64Url, encodeAsHex, encodeAsJson, encodeAsUri, getKnownSymbol, strAt, strMatchAll, strTruncate } from \"@nevware21/ts-utils\";",
            "var results = [];",
            "var last = arrAt([1, 2, 3], -1);",
            "results.push(last ? last : \"(falsy)\");",
            "var replaced = arrWith([1, 2, 3], 1, 9);",
            "results.push(replaced ? replaced : \"(falsy)\");",
            "var rotated = arrRotate([1, 2, 3], 1);",
            "results.push(rotated ? rotated : \"(falsy)\");",
            "var sample = arrSample([7]);",
            "results.push(sample ? sample : \"(falsy)\");",
            "var zipped = arrZip([1, 2], [\"a\", \"b\"]);",
            "results.push(zipped ? zipped : \"(falsy)\");",
            "var unzipped = arrUnzip([[1, \"a\"], [2, \"b\"]]);",
            "results.push(unzipped ? unzipped : \"(falsy)\");",
            "var lastChar = strAt(\"abc\", -1);",
            "results.push(lastChar ? lastChar : \"(falsy)\");",
            "var matches = strMatchAll(\"a1b2\", /\\d/g);",
            "results.push(matches ? arrFrom(matches, function (match) { return match[0]; }) : \"(falsy)\");",
            "var iterator = getKnownSymbol(\"iterator\");",
            "results.push(iterator ? String(iterator) : \"(falsy)\");",
            "var json = encodeAsJson({ a: 1 });",
            "results.push(json ? json : \"(falsy)\");",
            "var decoded = decodeBase64(\"aGVsbG8/Pg==\");",
            "results.push(decoded ? decoded : \"(falsy)\");",
            "var decodedUrl = decodeBase64Url(\"aGVsbG8_Pg\");",
            "results.push(decodedUrl ? decodedUrl : \"(falsy)\");",
            "var hex = encodeAsHex(\"hi\");",
            "results.push(hex ? hex : \"(falsy)\");",
            "var uri = encodeAsUri(\"a b\");",
            "results.push(uri ? uri : \"(falsy)\");",
            "var decodedUri = decodeUri(\"a%20b\");",
            "results.push(decodedUri ? decodedUri : \"(falsy)\");",
            "var unique = arrUnique([4, 4])[0];",
            "results.push(unique ? unique : \"(falsy)\");",
            "var base64 = encodeAsBase64(\"hello?>\");",
            "results.push(base64 ? base64 : \"(falsy)\");",
            "var base64Url = encodeAsBase64Url(\"hello?>\");",
            "results.push(base64Url ? base64Url : \"(falsy)\");",
            "var truncated = strTruncate(\"abcdef\", 3);",
            "results.push(truncated ? truncated : \"(falsy)\");",
            "console.log(JSON.stringify(results));",
            ""
        ].join("\n")
    },
    {
        // An application which imports the package, with a dependency whose CommonJS build requires it. With two copies each
        // has its own functions and settings (eg. setTimeoutOverrides), and the bundle has the package twice. The import is
        // used before load() requires the package, as in an esbuild bundle the require() also initializes the ES module, which
        // hides an import that doesn't (#742)
        name: "copies",
        title: "One copy",
        imports: "`isString`, and a CommonJS file which requires the package",
        limit: 0,
        expected: "true",
        requires: "exports.load = function () { return require(\"@nevware21/ts-utils\"); };\n",
        code: [
            "import { isString } from \"@nevware21/ts-utils\";",
            "import { load } from \"./copies-requires.cjs\";",
            "console.log(isString(\"a\") && load().isString === isString);",
            ""
        ].join("\n")
    }
];

/**
 * Bundles the entry with webpack or Rspack (which has webpack's options) for production, which minifies the bundle,
 * returning its code, the files which it read and its warnings. With shared (webpack only: the modules which a Module
 * Federation container shares) the bundle is such a container, and it isn't minified, so that its code shows the
 * version which it gives the share scope for each of them
 */
function packBundle(pack, entryFile, condition, outDir, shared) {
    return new Promise((resolve, reject) => {
        pack(Object.assign({
            mode: "production",
            context: appRoot,
            entry: entryFile,
            target: "web",
            devtool: false,
            performance: false,
            output: { path: outDir, filename: "out.js" },
            resolve: condition ? { conditionNames: [condition, "..."] } : {}
        }, shared ? {
            optimization: { minimize: false },
            plugins: [new pack.container.ModuleFederationPlugin({ name: "host", shared: shared })]
        } : {}), (err, stats) => {
            // This is called later, so an error of reading the result has to be given to the promise (thrown here it
            // would end the run, where it is a failure of this bundle)
            try {
                if (err || stats.hasErrors()) {
                    reject(err || new Error(stats.toString({ all: false, errors: true })));
                } else {
                    resolve({
                        code: fs.readFileSync(path.join(outDir, "out.js"), "utf8"),
                        inputs: Array.from(stats.compilation.fileDependencies),
                        warnings: stats.toJson({ all: false, warnings: true }).warnings.map((warning) => warning.message)
                    });
                }
            } catch (e) {
                reject(e);
            }
        });
    });
}

/**
 * Bundles the entry with esbuild and the conditions (undefined for its default conditions, which include module)
 */
function esbuildBundle(entryFile, conditions) {
    const result = bundlerRequire("esbuild").buildSync(Object.assign({
        entryPoints: [entryFile],
        absWorkingDir: appRoot,
        bundle: true,
        minify: true,
        format: "iife",
        write: false,
        metafile: true,
        logLevel: "silent"
    }, conditions ? { conditions: conditions } : {}));

    return { code: result.outputFiles[0].text, inputs: Object.keys(result.metafile.inputs) };
}

/**
 * Bundles the entry with Rolldown and the conditions (undefined for its default conditions, which include module)
 */
async function rolldownBundle(entryFile, conditions) {
    const bundle = await bundlerRequire("rolldown").rolldown({
        input: entryFile,
        cwd: appRoot,
        platform: "browser",
        logLevel: "silent",
        resolve: conditions ? { conditionNames: conditions } : {}
    });
    const output = (await bundle.generate({ format: "iife", minify: true })).output;
    await bundle.close();

    return { code: output[0].code, inputs: output[0].moduleIds };
}

/**
 * Bundles the entry with Vite and the conditions (undefined for its default conditions, which include module). With
 * vite7Dir it uses Vite 7 (which has Rollup's options), and writes the bundle into that folder as ES modules for Node, as an
 * import() then loads another chunk
 */
async function viteBundle(entryFile, conditions, vite7Dir) {
    const options = vite7Dir
        ? { outDir: vite7Dir, emptyOutDir: true, rollupOptions: { input: entryFile, output: { entryFileNames: "[name].mjs", chunkFileNames: "[name].mjs" } } }
        : { write: false, rolldownOptions: { input: entryFile, output: { format: "iife" } } };
    const result = await bundlerRequire(vite7Dir ? "vite-7" : "vite").build({
        root: appRoot,
        configFile: false,
        logLevel: "silent",
        resolve: conditions ? { conditions: conditions } : {},
        build: Object.assign({ minify: true, modulePreload: false }, options)
    });
    const chunks = (Array.isArray(result) ? result[0] : result).output.filter((chunk) => chunk.type === "chunk");

    return { code: chunks.map((chunk) => chunk.code).join(""), inputs: [].concat.apply([], chunks.map((chunk) => chunk.moduleIds)) };
}

// The bundlers: the npm packages to install (the first is the bundler), the minifier which its production settings use,
// the option which selects a later build (as the README gives it for webpack, Vite, esbuild and Rollup, with the ES2015
// build's condition, null when the bundler has no option for a condition, so it only has the ES5 build), and the function
// which bundles the entry as a minified script for the browser (an IIFE, so the bundle can be run), returning its code
// and the files which it read. Both esbuild entries use the same esbuild
const esbuildPackages = { "esbuild": "0.28.2" };
const BUNDLERS = [
    {
        name: "webpack",
        packages: { "webpack": "5.114.1" },
        minifier: "webpack (built-in)",
        option: "`resolve: { conditionNames: [\"es2015\", \"...\"] }`",
        bundle: (entryFile, condition, outDir) => packBundle(bundlerRequire("webpack"), entryFile, condition, outDir)
    },
    {
        name: "Rspack",
        packages: { "@rspack/core": "2.3.7" },
        minifier: "SWC",
        option: "`resolve: { conditionNames: [\"es2015\", \"...\"] }`",
        bundle: (entryFile, condition, outDir) => packBundle(bundlerRequire("@rspack/core").rspack, entryFile, condition, outDir)
    },
    {
        name: "Rollup",
        packages: { "rollup": "5.1.0", "@rollup/plugin-node-resolve": "16.1.0", "@rollup/plugin-terser": "1.1.0" },
        minifier: "terser",
        option: "`nodeResolve({ exportConditions: [\"es2015\"] })`",
        // Rollup only supports a require() with another plugin (@rollup/plugin-commonjs)
        noRequire: true,
        bundle: async (entryFile, condition) => {
            const bundle = await bundlerRequire("rollup").rollup({
                input: entryFile,
                plugins: [bundlerRequire("@rollup/plugin-node-resolve").nodeResolve({ browser: true, exportConditions: condition ? [condition] : [] })],
                onwarn: () => {}
            });
            const output = (await bundle.generate({ format: "iife", plugins: [bundlerRequire("@rollup/plugin-terser")()] })).output;
            await bundle.close();

            return { code: output[0].code, inputs: output[0].moduleIds };
        }
    },
    {
        // Rolldown sets the module condition by default, and no longer when a config sets its own conditions, so the
        // option names it too: with only the build's condition the import would use the import condition
        name: "Rolldown",
        packages: { "rolldown": "1.5.1" },
        minifier: "Oxc",
        option: "`resolve: { conditionNames: [\"es2015\", \"module\"] }`",
        bundle: (entryFile, condition) => rolldownBundle(entryFile, condition ? [condition, "module"] : undefined)
    },
    {
        name: "Vite",
        packages: { "vite": "8.4.4" },
        minifier: "Oxc",
        option: "`resolve: { conditions: [\"es2015\", ...defaultClientConditions] }`",
        bundle: (entryFile, condition) => viteBundle(entryFile, condition ? [condition].concat(bundlerRequire("vite").defaultClientConditions) : undefined)
    },
    {
        name: "esbuild",
        packages: esbuildPackages,
        minifier: "esbuild",
        option: "`conditions: [\"es2015\", \"module\"]`",
        bundle: (entryFile, condition) => esbuildBundle(entryFile, condition ? [condition, "module"] : undefined)
    },
    {
        // esbuild only sets its module condition when a config doesn't set its own conditions, so with these the import
        // uses the browser condition (the platform is the browser)
        name: "esbuild (own conditions)",
        packages: esbuildPackages,
        minifier: "esbuild",
        option: "`conditions: [\"es2015\"]`, and `conditions: []` for the ES5 build. esbuild then doesn't set its `module` condition (as with eg. Wrangler), so the import uses the `browser` condition",
        bundle: (entryFile, condition) => esbuildBundle(entryFile, condition ? [condition] : [])
    },
    {
        // Parcel only reads "exports" with the packageExports option in a project's package.json, which a consumer has
        // to set, so this runs its default, which uses the module field (the ES5 build's dist module). As "parcel build"
        // does, it uses the default target of the project (a script for the browser), which production mode minifies and
        // tree-shakes (scope hoisting)
        name: "Parcel",
        packages: { "@parcel/core": "2.16.4", "@parcel/config-default": "2.16.4" },
        minifier: "SWC",
        option: null,
        bundle: async (entryFile, condition, outDir) => {
            const Parcel = bundlerRequire("@parcel/core").Parcel;
            const result = await new Parcel({
                entries: entryFile,
                defaultConfig: bundlerRequire.resolve("@parcel/config-default"),
                mode: "production",
                logLevel: "none",
                shouldDisableCache: true,
                cacheDir: path.join(workRoot, "parcel-cache"),
                defaultTargetOptions: { distDir: outDir, sourceMaps: false }
            }).run();
            const bundles = result.bundleGraph.getBundles();
            const inputs = [];
            bundles.forEach((bundle) => bundle.traverseAssets((asset) => {
                inputs.push(asset.filePath);
            }));

            return { code: bundles.map((bundle) => fs.readFileSync(bundle.filePath, "utf8")).join(""), inputs: inputs };
        }
    }
];

// A package which is installed with the bundlers at this version: Parcel 2.16.4 fails with "Undefined dialect json
// specified" with @lezer/lr 1.4.14, which npm otherwise installs for its @mischnic/json-sourcemap
const PINNED = { "@lezer/lr": "1.4.2" };

// Vite 7, which uses Rollup and esbuild and not Rolldown, is installed next to Vite 8 with another name. It is only used
// with its own conditions, so it isn't on the page
const VITE_7 = { "vite-7": "npm:vite@7.3.8" };

/**
 * Runs npm (the one which runs this script as an npm script, otherwise npm from the path, which needs a shell on
 * Windows), returning its output
 */
function runNpm(args, cwd) {
    const npmCli = /npm-cli\.c?js$/.test(process.env.npm_execpath || "") ? process.env.npm_execpath : null;
    const result = childProcess.spawnSync(npmCli ? process.execPath : "npm", (npmCli ? [npmCli] : []).concat(args),
        { cwd: cwd, encoding: "utf8", shell: !npmCli && process.platform === "win32" });
    if (result.status !== 0) {
        throw new Error("npm " + args.join(" ") + " failed\n" + (result.error || "") + result.stdout + result.stderr);
    }

    return result.stdout;
}

(async () => {
    const update = process.argv.indexOf("--update") !== -1;
    const failures = [];

    // Rollup 5 needs Node 22.22, the other bundlers an earlier version
    const nodeVersion = process.versions.node.split(".").map(Number);
    if (nodeVersion[0] < 22 || (nodeVersion[0] === 22 && nodeVersion[1] < 22)) {
        throw new Error("The bundlers need Node 22.22 or later, this is Node " + process.versions.node);
    }

    if (!fs.existsSync(path.join(libRoot, "dist", "es5", "mod", "ts-utils.js"))) {
        throw new Error("The dist modules were not found, run \"npm run build\" first");
    }

    console.log("Checking that an import of the package tree-shakes with each bundler (minified bytes, with the gzip bytes in brackets)...");

    // Install the bundlers, when a package isn't installed with its version (npm removes every package which isn't
    // named, so it is always given them all)
    const packages = Object.assign.apply(null, [{}, PINNED, VITE_7].concat(BUNDLERS.map((bundler) => bundler.packages)));
    if (Object.keys(packages).some((name) => {
        const packageFile = path.join(workRoot, "node_modules", name, "package.json");
        return !fs.existsSync(packageFile) || JSON.parse(fs.readFileSync(packageFile, "utf8")).version !== packages[name].replace(/^npm:.*@/, "");
    })) {
        console.log(" - installing " + Object.keys(packages).map((name) => name + "@" + packages[name]).join(" ") + "...");
        fs.mkdirSync(workRoot, { recursive: true });

        // The folder has its own package.json so npm installs into it, rather than the parent (repo) project
        fs.writeFileSync(path.join(workRoot, "package.json"), JSON.stringify({ name: "bundlers-treeshake-check", private: true }, null, 2));
        runNpm(["install", "--no-save", "--no-package-lock", "--no-audit", "--no-fund", "--loglevel=error"].concat(Object.keys(packages).map((name) => name + "@" + packages[name])), workRoot);
    }

    // The project: the packed package is installed into its node_modules, as a consumer has it (so this also checks the
    // files which are published), and it has an entry for each bundle. npm adds the package to its package.json and
    // writes its lock file, which makes it the root of the project for Parcel (otherwise that is the repo, which has
    // one), and the bundlers run in it, as a consumer's do (Parcel uses the package.json of the current folder)
    fs.rmSync(appRoot, { recursive: true, force: true });
    fs.mkdirSync(appRoot, { recursive: true });
    fs.writeFileSync(path.join(appRoot, "package.json"), JSON.stringify({ name: "bundlers-treeshake-check-app", private: true }, null, 2));
    runNpm(["pack", "--ignore-scripts", "--loglevel=error", "--pack-destination", path.relative(libRoot, appRoot)], libRoot);
    runNpm(["install", "--no-audit", "--no-fund", "--loglevel=error", "./" + fs.readdirSync(appRoot).filter((file) => /\.tgz$/.test(file))[0]], appRoot);
    SCENARIOS.forEach((scenario) => {
        fs.writeFileSync(path.join(appRoot, scenario.name + ".js"), scenario.code);
        scenario.requires && fs.writeFileSync(path.join(appRoot, scenario.name + "-requires.cjs"), scenario.requires);
    });
    process.chdir(appRoot);

    // The number of exports of each build, which the bundle that uses the whole package logs. The published package has
    // the package.json of each dist module's folder (with "type": "module"), without it Node (without its detection of
    // the module syntax) can't import the dist module
    const exportCounts = {};
    // distLogs[build][scenario] is what Node logs when it runs the entry of a bundle with compare with the build's dist
    // module (imported by its path, so no bundler is involved), which is what the bundle has to log
    const distLogs = {};
    for (let lp = 0; lp < BUILDS.length; lp++) {
        const modFolder = path.join(packageRoot, "dist", BUILDS[lp].folder, "mod");
        const modUrl = url.pathToFileURL(path.join(modFolder, "ts-utils.js")).href;
        if (!fs.existsSync(path.join(modFolder, "package.json"))) {
            failures.push("The packed package has no dist/" + BUILDS[lp].folder + "/mod/package.json");
        }

        try {
            exportCounts[BUILDS[lp].name] = Object.keys(await import(modUrl)).length;
        } catch (e) {
            failures.push("Node can't import dist/" + BUILDS[lp].folder + "/mod/ts-utils.js of the packed package: " + String(e && e.message || e).split("\n")[0]);
        }

        distLogs[BUILDS[lp].name] = {};
        SCENARIOS.filter((scenario) => scenario.compare).forEach((scenario) => {
            const entryFile = path.join(workRoot, "out", "node", BUILDS[lp].name, scenario.name + ".mjs");
            fs.mkdirSync(path.dirname(entryFile), { recursive: true });
            fs.writeFileSync(entryFile, scenario.code.replace("from \"@nevware21/ts-utils\"", "from " + JSON.stringify(modUrl)));
            const result = childProcess.spawnSync(process.execPath, [entryFile], { encoding: "utf8", timeout: 30000 });
            if (result.status !== 0) {
                failures.push("Node, " + BUILDS[lp].name + " build, " + scenario.title.toLowerCase() + " -> failed: " + String(result.error || result.stderr).split("\n").slice(0, 3).join(" "));
            } else {
                distLogs[BUILDS[lp].name][scenario.name] = result.stdout.replace(/\r?\n$/, "");
            }
        });
    }

    // sizes[bundler][build][scenario] is the minified size of the bundle with its gzip size in brackets (an empty bundle
    // has none), as the page has it
    const sizes = {};
    for (let lp = 0; lp < BUNDLERS.length; lp++) {
        const bundler = BUNDLERS[lp];
        sizes[bundler.name] = {};
        for (let buildIdx = 0; buildIdx < (bundler.option ? BUILDS.length : 1); buildIdx++) {
            const build = BUILDS[buildIdx];
            const expectedInput = "dist/" + build.folder + "/mod/ts-utils.js";
            // The files of the browser condition for an import and a require(), which only load the dist module
            const browserInputs = ["dist/" + build.folder + "/mod/browser.js", "dist/" + build.folder + "/main/browser.js"];
            const buildSizes = sizes[bundler.name][build.name] = {};
            const scenarios = SCENARIOS.filter((scenario) => !scenario.requires || !bundler.noRequire);
            for (let scenarioIdx = 0; scenarioIdx < scenarios.length; scenarioIdx++) {
                const scenario = scenarios[scenarioIdx];
                const label = bundler.name + ", " + build.name + " build, " + scenario.title.toLowerCase();

                // An error of the bundler, or of reading its result (eg. when a release changes it), is a failure of this bundle
                try {
                    const result = await bundler.bundle(path.join(appRoot, scenario.name + ".js"), build.condition, path.join(workRoot, "out", bundler.name.replace(/\W+/g, "-"), build.name, scenario.name));
                    const size = Buffer.byteLength(result.code);
                    buildSizes[scenario.name] = size.toLocaleString("en-US") + (size ? " (" + zlib.gzipSync(result.code, { level: 9 }).length.toLocaleString("en-US") + ")" : "");

                    // The files of the package which the bundler read (a bundler can leave out a file which nothing uses)
                    const inputs = result.inputs.map((file) => path.relative(packageRoot, path.resolve(appRoot, file.split("?")[0])).split(path.sep).join("/"))
                        .filter((file, idx, files) => /\.js$/.test(file) && file.indexOf("..") !== 0 && !path.isAbsolute(file) && files.indexOf(file) === idx);
                    if (inputs.some((file) => file !== expectedInput && browserInputs.indexOf(file) === -1) || (inputs.indexOf(expectedInput) === -1 && scenario.name !== "unused")) {
                        failures.push(label + " -> selected " + (inputs.join(", ") || "no file of the package") + ", not " + expectedInput);
                    }

                    if (scenario.limit && size > scenario.limit) {
                        failures.push(label + " -> the bundle is " + size + " bytes, over the limit of " + scenario.limit + ", so it isn't tree-shaken");
                    }

                    const logs = [];
                    try {
                        vm.runInNewContext(result.code, { console: { log: (value) => logs.push(String(value)) } }, { timeout: 30000 });
                    } catch (e) {
                        logs.push("it throws " + (e && e.message || e));
                    }

                    // The number of exports, or the dist module's logs, aren't known when Node couldn't import or run the
                    // dist module, which is a failure above
                    const expected = scenario.compare ? distLogs[build.name][scenario.name] : scenario.expected === null ? exportCounts[build.name] : scenario.expected;
                    if (expected !== undefined && logs.join("\n") !== String(expected)) {
                        failures.push(label + " -> the bundle logs " + (logs.join("\n") || "nothing") + ", not " + expected);
                    }
                } catch (e) {
                    failures.push(label + " -> failed: " + String(e && e.message || e).split("\n").slice(0, 3).join(" "));
                }
            }

            console.log(" - " + bundler.name + ", " + build.name + " build: " + scenarios.map((scenario) => scenario.title.toLowerCase() + " " + (buildSizes[scenario.name] || "failed")).join(", "));
        }
    }

    // webpack's Module Federation with the package as a shared module: webpack takes the version which it gives the share
    // scope from the nearest package.json of the module's file (the one of the dist module's folder), and warns when that
    // has none
    const packageVersion = JSON.parse(fs.readFileSync(path.join(packageRoot, "package.json"), "utf8")).version;
    for (let lp = 0; lp < BUILDS.length; lp++) {
        const label = "webpack, " + BUILDS[lp].name + " build, Module Federation shared module";
        try {
            const result = await packBundle(bundlerRequire("webpack"), path.join(appRoot, "two.js"), BUILDS[lp].condition, path.join(workRoot, "out", "webpack-shared", BUILDS[lp].name), ["@nevware21/ts-utils"]);
            const shared = /register\("@nevware21\/ts-utils",\s*"([^"]*)"/.exec(result.code);
            if (!shared || shared[1] !== packageVersion) {
                failures.push(label + " -> the package is shared as " + (shared ? "version " + shared[1] : "no version (the bundle doesn't register it)") + ", not as version " + packageVersion);
            }

            if (result.warnings.length) {
                failures.push(label + " -> webpack warns: " + result.warnings.join(" ").replace(/\s+/g, " ").slice(0, 300));
            }

            console.log(" - " + label + ": " + (shared ? "version " + shared[1] : "not registered") + ", " + result.warnings.length + " warning(s)");
        } catch (e) {
            failures.push(label + " -> failed: " + String(e && e.message || e).split("\n").slice(0, 3).join(" "));
        }
    }

    // Rolldown, Vite and esbuild with their own conditions, which give an import dist/<build>/mod/browser.js (#742)
    fs.writeFileSync(path.join(appRoot, "own-exports.js"), "export * from \"@nevware21/ts-utils\";\n");
    fs.writeFileSync(path.join(appRoot, "own.js"), [
        "import * as utils from \"./own-exports.js\";",
        "import { load } from \"./copies-requires.cjs\";",
        "const { isString } = utils;",
        "console.log(isString(\"a\") && load().isString === isString);",
        ""
    ].join("\n"));
    const ownPackageRoot = path.join(appRoot, "node_modules", "own-package");
    fs.mkdirSync(ownPackageRoot);
    fs.writeFileSync(path.join(ownPackageRoot, "package.json"), JSON.stringify({ name: "own-package", version: "1.0.0", main: "index.js", sideEffects: ["./index.js"] }, null, 2));
    fs.writeFileSync(path.join(ownPackageRoot, "index.js"), "export * from \"@nevware21/ts-utils\";\n");
    fs.writeFileSync(path.join(appRoot, "own-package.js"), [
        "import { isString } from \"own-package\";",
        "import { load } from \"./copies-requires.cjs\";",
        "console.log(isString(\"a\") && load().isString === isString);",
        ""
    ].join("\n"));
    const ownImports = [
        { name: "own", title: "an import and a require()" },
        { name: "own-package", title: "an import through another package and a require()" }
    ];
    const ownBundlers = { "Rolldown": rolldownBundle, "Vite": viteBundle, "esbuild": esbuildBundle };
    for (const name of Object.keys(ownBundlers)) {
        for (let lp = 0; lp < BUILDS.length; lp++) {
            const conditions = (BUILDS[lp].condition ? [BUILDS[lp].condition] : []).concat("browser");
            const label = name + ", " + BUILDS[lp].name + " build, own conditions " + JSON.stringify(conditions);
            try {
                const browserFile = "dist/" + BUILDS[lp].folder + "/mod/browser.js";
                const results = [];
                for (let idx = 0; idx < ownImports.length; idx++) {
                    const title = ownImports[idx].title;
                    const result = await ownBundlers[name](path.join(appRoot, ownImports[idx].name + ".js"), conditions);
                    const usesBrowser = result.inputs.some((file) => path.resolve(appRoot, file.split("?")[0]) === path.join(packageRoot, browserFile));
                    const logs = [];
                    try {
                        vm.runInNewContext(result.code, { console: { log: (value) => logs.push(String(value)) } }, { timeout: 30000 });
                    } catch (e) {
                        logs.push("it throws " + (e && e.message || e));
                    }

                    if (logs.join("\n") !== "true") {
                        failures.push(label + " -> the bundle of " + title + " logs " + (logs.join("\n") || "nothing") + ", not true");
                    } else if (!usesBrowser) {
                        // Without the call the bundler leaves the file out, but a bundle which works has to use it
                        failures.push(label + " -> the bundle of " + title + " doesn't use " + browserFile + ", so this doesn't check it");
                    }

                    results.push(title + " logs " + (logs.join(", ") || "nothing"));
                }

                const unused = (await ownBundlers[name](path.join(appRoot, "unused.js"), conditions)).code;
                if (unused.length > SCENARIOS[0].limit) {
                    failures.push(label + " -> an unused import adds " + unused.length + " bytes");
                }

                console.log(" - " + label + ": " + results.join(", ") + ", unused import " + unused.length + " bytes");
            } catch (e) {
                failures.push(label + " -> failed: " + String(e && e.message || e).split("\n").slice(0, 3).join(" "));
            }
        }
    }

    // Vite 7 with its own conditions, which has to use the dist module for an import, and not the UMD module: with that an
    // import() doesn't have the functions, two helpers add the whole package, and a require() gets another copy
    fs.writeFileSync(path.join(appRoot, "own-dynamic.js"), [
        "import(\"@nevware21/ts-utils\").then(function (utils) {",
        "    console.log(utils.isString(\"a\"));",
        "}).catch(function (e) {",
        "    console.log(\"it throws \" + e.message);",
        "});",
        ""
    ].join("\n"));
    const vite7Bundles = [{ name: "own-dynamic", title: "An import()", limit: 0, expected: "true" }]
        .concat(SCENARIOS.filter((scenario) => scenario.name === "two" || scenario.name === "copies"));
    for (let lp = 0; lp < BUILDS.length; lp++) {
        const conditions = (BUILDS[lp].condition ? [BUILDS[lp].condition] : []).concat("browser");
        const label = "Vite 7, " + BUILDS[lp].name + " build, own conditions " + JSON.stringify(conditions);
        const results = [];
        for (let idx = 0; idx < vite7Bundles.length; idx++) {
            const title = vite7Bundles[idx].title.toLowerCase();
            try {
                const outDir = path.join(workRoot, "out", "vite-7", BUILDS[lp].name, vite7Bundles[idx].name);
                const code = (await viteBundle(path.join(appRoot, vite7Bundles[idx].name + ".js"), conditions, outDir)).code;
                const run = childProcess.spawnSync(process.execPath, [path.join(outDir, vite7Bundles[idx].name + ".mjs")], { encoding: "utf8", timeout: 30000 });
                const logs = run.status === 0 ? run.stdout.trim() : "it throws " + (run.error || (/^\w*Error: .*/m.exec(run.stderr) || [run.stderr])[0]);
                if (logs !== vite7Bundles[idx].expected) {
                    failures.push(label + ", " + title + " -> the bundle logs " + (logs || "nothing") + ", not " + vite7Bundles[idx].expected);
                }

                if (vite7Bundles[idx].limit && code.length > vite7Bundles[idx].limit) {
                    failures.push(label + ", " + title + " -> the bundle is " + code.length + " bytes, over the limit of " + vite7Bundles[idx].limit + ", so it isn't tree-shaken");
                }

                results.push(title + " logs " + logs + " (" + code.length.toLocaleString("en-US") + " bytes)");
            } catch (e) {
                failures.push(label + ", " + title + " -> failed: " + String(e && e.message || e).split("\n").slice(0, 3).join(" "));
            }
        }

        console.log(" - " + label + ": " + results.join(", "));
    }

    // The lines of the page before its sizes: the bundles and the bundlers. A run which doesn't write the page checks
    // that the page has them, so the page can't be left with other bundles, versions, minifiers or options than these.
    // A bundle with compare or requires isn't on the page
    const pageScenarios = SCENARIOS.filter((scenario) => !scenario.compare && !scenario.requires);
    const lines = [
        "# Bundle Sizes by Bundler",
        "",
        "The size of a bundle which imports `@nevware21/ts-utils` by its name, with each bundler and each build which it can select. A bundler only keeps the code of the functions which the bundle uses (tree-shaking), as an import gives it the build's ES module, so the size depends on what you import, not on the size of the package.",
        "",
        "> This page is generated by `npm run bundlers-treeshake-check -- --update` ([lib/test/bundlers-treeshake-check.js](https://github.com/nevware21/ts-utils/blob/main/lib/test/bundlers-treeshake-check.js)), which also checks that each bundle is within its limit, that the bundler selected the build's ES module and that the bundle runs, and, with two more bundles which aren't in the tables, that 20 of the functions give the same results as in the build's ES module and that a bundle which both imports and requires the package has one copy of it. The sizes change a little with each release of the package and of a bundler.",
        "",
        "## The Bundles",
        "",
        "| Bundle | Imports |",
        "|--------|---------|"
    ].concat(pageScenarios.map((scenario) => "| " + scenario.title + " | " + scenario.imports + " |"), [
        "",
        "Each bundle is a minified script for the browser, built with the bundler's production settings and its own minifier. The sizes are in bytes, with the gzip size in brackets. The bundle of an unused import only has the bundler's own wrapper, if any.",
        "",
        "## The Bundlers",
        "",
        "| Bundler | Version | Minifier | Selects a later build with |",
        "|---------|---------|----------|----------------------------|"
    ], BUNDLERS.map((bundler) => "| " + bundler.name + " | " + Object.keys(bundler.packages).map((name) => "`" + name + "` " + bundler.packages[name]).join(", ") + " | " + bundler.minifier + " | " +
        (bundler.option || "No option for a condition, so it uses the ES5 build") + " |"), [
        "",
        "The option is the one for the ES2015 build, use `es2020`, `es2022` or `esnext` for the others, see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils/blob/main/README.md#using-the-es2015-and-later-builds) and [How a Bundler Selects a Build](./build-selection.md).",
        "",
        "Parcel's default minifier (SWC) keeps some of the package's code which a bundle doesn't use, so its bundles of a few functions are larger than the other bundlers' (see the two helpers bundle). With terser as its minifier they are about the same size: install `@parcel/optimizer-terser` and add a `.parcelrc` with `{ \"extends\": \"@parcel/config-default\", \"optimizers\": { \"*.{js,mjs,cjs}\": [\"@parcel/optimizer-terser\"] } }`.",
        "",
        "Rspack before 1.4 only tree-shakes part of the package with its production settings. Use Rspack 1.4 or later, or set `optimization: { concatenateModules: false }`, with which 1.2 and 1.3 tree-shake it (1.0 and 1.1 still keep part of it)."
    ]);

    if (!update) {
        const page = fs.existsSync(docFile) ? fs.readFileSync(docFile, "utf8").split(/\r?\n/) : [];
        const differs = lines.findIndex((line, idx) => line !== page[idx]);
        if (differs !== -1) {
            failures.push("docs/bundler-sizes.md doesn't have the bundles and the bundlers of this check (its line " + (differs + 1) + " differs), write it again with \"npm run bundlers-treeshake-check -- --update\"");
        }
    }

    if (failures.length) {
        console.error("\nBundler tree-shaking check failed (" + failures.length + "):");
        failures.forEach((failure) => console.error(" - " + failure));
        process.exit(1);
    }

    if (update) {
        BUILDS.forEach((build) => {
            lines.push("", "## " + build.name + " Build", "", build.condition ? "Selected by the `" + build.condition + "` condition." : "The default, which every bundler uses without an option.", "",
                "| Bundler | " + pageScenarios.map((scenario) => scenario.title).join(" | ") + " |",
                "|---------|" + pageScenarios.map((scenario) => "-".repeat(scenario.title.length + 1) + ":|").join(""));
            BUNDLERS.forEach((bundler) => {
                if (sizes[bundler.name][build.name]) {
                    lines.push("| " + bundler.name + " | " + pageScenarios.map((scenario) => sizes[bundler.name][build.name][scenario.name]).join(" | ") + " |");
                }
            });
        });

        fs.writeFileSync(docFile, lines.join(os.EOL) + os.EOL);
        console.log(" - wrote " + path.relative(repoRoot, docFile).split(path.sep).join("/"));
    }

    console.log("Bundler tree-shaking check passed.");
    process.exit(0);
})().catch((e) => {
    console.error(e && e.stack || e);
    process.exit(1);
});
