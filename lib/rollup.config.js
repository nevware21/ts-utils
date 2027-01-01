import nodeResolve from "@rollup/plugin-node-resolve";
import cleanup from 'rollup-plugin-cleanup';
import sourcemaps from 'rollup-plugin-sourcemaps';

const UglifyJs = require('uglify-js');

const version = require("./package.json").version;
const outputName = "ts-utils";
const polyFillOutputName = "ts-polyfills-utils";
const banner = [
    `/*! https://github.com/nevware21/ts-utils v${version} */`,
    "/*",
    " * Copyright (c) NevWare21 Solutions LLC and contributors. All rights reserved.",
    " * Licensed under the MIT license.",
    " */"
].join("\n");

const polyFillBanner = [
    "/*",
    ` * NevWare21 Solutions LLC - ts-utils Polyfills, v${version}`,
    " * https://github.com/nevware21/ts-utils",
    " * Copyright (c) NevWare21 Solutions LLC and contributors. All rights reserved.",
    " * Licensed under the MIT license.",
    " */"
].join("\n");

function isSourceMapEnabled(options) {
    if (options) {
        return options.sourceMap !== false && options.sourcemap !== false;
    }

    return false;
}

function _doMinify(code, filename, options, chunkOptions) {
    var theCode = {};
    theCode[filename] = code;

    let theOptions = Object.assign({}, options);
    if (theOptions.hasOwnProperty("sourcemap")) {
        delete theOptions.sourcemap;
    }

    if (isSourceMapEnabled(options)) {
        theOptions.sourceMap = {
            filename: filename
        };
        if (filename) {
            theOptions.sourceMap.url = filename + ".map";
        }
    }

    var result = UglifyJs.minify(theCode, theOptions);

    if (result.error) {
        throw new Error(JSON.stringify(result.error));
    }

    var transform = {
        code: result.code
    };

    if (isSourceMapEnabled(options) && result.map) {
        transform.map = result.map;
    }

    return transform;
}

export function uglify3(options = {}) {

    return {
        name: "internal-rollup-uglify-js",
        renderChunk(code, chunk, chkOpt) {
            return _doMinify(code, chunk.filename, options, chkOpt);
        }
    }
}

// Normalize the emitted spacing of PURE annotations that sit inside parentheses.
// (Token sequences are described in prose below rather than written literally so
// Rollup's own annotation scanner does not flag this comment while loading the
// config.) The wrapping parens are kept deliberately - they preserve tree-shaking
// on older Rollup/Webpack/Terser toolchains that only honor the annotation when it
// hugs the call. However TypeScript (and some source sites) emit the annotation
// with whitespace after the open paren - an open paren, a space, then the comment -
// which Rolldown (Vite 8) treats as an invalid annotation location and ignores,
// emitting [INVALID_ANNOTATION] and losing DCE. This rewrites those spaced forms
// (including the inner-space variant and the at-sign spelling) back to the
// canonical form with the comment flush against the open paren, which every
// bundler accepts. Uses magic-string so the generated sourcemap stays valid.
export function fixPureAnnotations() {
    const pureRe = /\(\s{0,5}\/\*\s{0,5}([#@])__PURE__\s{0,5}\*\//g;

    return {
        name: "fix-pure-annotations",
        async renderChunk(code) {
            // Loaded via a dynamic import (rather than a static import/require) because magic-string
            // ships as an ESM-only package - when this config is bundled as CJS (--bundleConfigAsCjs)
            // a static import would be rewritten to a require(), which throws ERR_REQUIRE_ESM on Node
            // versions that don't support requiring ESM (eg. Node 18). Dynamic import() works from a
            // CJS context on every supported Node version.
            const { MagicString } = await import('magic-string');
            const magic = new MagicString(code);

            for (const match of code.matchAll(pureRe)) {
                const canonical = "(/*" + match[1] + "__PURE__*/";
                if (match[0] !== canonical) {
                    magic.overwrite(match.index, match.index + match[0].length, canonical);
                }
            }

            if (!magic.hasChanged()) {
                return null;
            }

            return {
                code: magic.toString(),
                map: magic.generateMap({ hires: true })
            };
        }
    };
}

// The polyfills bundles are loaded for their side effect (installing the polyfills), so their UMD wrapper must not use
// AMD: on a page with an AMD loader (eg. RequireJS or almond) loading the bundle with a script tag only registered an
// anonymous module, so the polyfills were not installed and the loader threw (eg. "Mismatched anonymous define()").
// This removes the AMD branch of the wrapper, so it uses CommonJS (exports) when available, otherwise the global object.
// It fails the build when the branch isn't found (eg. a Rollup version which emits a different wrapper), so the change
// can't be lost silently. Uses magic-string so the generated sourcemap stays valid.
export function removeUmdAmd() {
    const amdRe = /^[ \t]*typeof define === 'function' && define\.amd \? define\(\['exports'\], factory\) :\r?\n/m;

    return {
        name: "remove-umd-amd",
        async renderChunk(code) {
            // See fixPureAnnotations() for why magic-string is loaded with a dynamic import
            const { MagicString } = await import('magic-string');
            const match = amdRe.exec(code);
            if (!match) {
                this.error("remove-umd-amd: the AMD branch of the UMD wrapper was not found");
            }

            const magic = new MagicString(code);
            magic.remove(match.index, match.index + match[0].length);

            return {
                code: magic.toString(),
                map: magic.generateMap({ hires: true })
            };
        }
    };
}

function sourcemapTransformer(options) {
    let githubRawUrl = "https://raw.githubusercontent.com/nevware21/ts-utils/refs/tags/" + version + "/";

    return (relativePath, sourceMapPath) => {
        let normalizePath = relativePath.replace(/\\/g, "/");
        let srcPath = normalizePath.replace(/\.\.\//g, "");
        if (srcPath.startsWith("src/")) {
            return githubRawUrl + "lib/" + srcPath;
        }

        return relativePath;
    };
}

// Whether the path is of a build after ES2015 (ES2020, ES2022 or ESNext). The source maps of these builds' files which
// a bundler doesn't read, the UMD main modules (Node), the main bundles and the minified polyfills bundles (script
// tags), leave out the source text (more than half of a map's size). A debugger loads it from the source's URL, the
// release tag's file on GitHub (see sourcemapTransformer()), which is the source before it is pre-processed for the
// build, with the same lines (ts-preproc comments out a block's lines). The maps which a bundler reads embed the text
// too, as webpack's source-map-loader warns for each source which has only a URL, and Rollup (with
// rollup-plugin-sourcemaps) resolves the URL as a path, so its text couldn't be found
function isLaterBuild(srcPath) {
    return !/\/es[56]\//.test(srcPath);
}

const rollupConfigFactory = (srcPath, destPath, isMinified, path, format = "iife", postfix = "") => {
    const taskRollupConfig = {
        input: `lib/${srcPath}/index.js`,
        output: {
            file: `lib/${destPath}/${path}/${outputName}${postfix}.js`,
            banner: banner,
            format: format,
            name: "nevware21.ts-utils",
            freeze: false,
            sourcemap: true,
            sourcemapPathTransform: sourcemapTransformer(),
            sourcemapExcludeSources: isLaterBuild(srcPath),
            exports: "named",
        },
        external: [ "fs", "path" ],
        plugins: [
            sourcemaps(),
            nodeResolve({
                module: true,
                browser: false,
                preferBuiltins: true
            }),
            cleanup({
                comments: [
                    /[#@]__/,
                    /^!/
                ]
            })
        ]
    };

    if (isMinified) {
        taskRollupConfig.output.file = `lib/${destPath}/${path}/${outputName}${postfix}.min.js`;
        taskRollupConfig.plugins.push(uglify3(uglifyOptions(srcPath.indexOf("es5") !== -1)));
    }

    // Run last so it normalizes the final emitted chunk (after uglify on minified targets)
    taskRollupConfig.plugins.push(fixPureAnnotations());

    return taskRollupConfig;
};

/**
 * The uglify options for a minified bundle, which is a script (umd / iife) rather than an ES module
 * - The "use strict" directive is kept (directives: false), otherwise uglify drops it (as it processes the input as an
 *   ES module by default, where it is implied) and the bundle runs in sloppy mode, where a primitive "this" is boxed,
 *   eg. the polyfills bundle's String.prototype.startsWith threw for every string
 * - The top level names are not changed (toplevel: false), otherwise the umd wrapper's names are moved to the top level
 *   of the script, so they are added to the global object (eg. "n" and "r")
 * - An ES5 bundle is not processed as an ES module (module: false), as uglify then writes an astral character as an
 *   ES2015 "\u{...}" escape, which is a syntax error for an ES5 runtime. An ES6 bundle is (the default), as that also
 *   allows it to replace const with let.
 * - Reading a property is not assumed to have no side effects (pure_getters: false), as with the default ("strict")
 *   uglify-js (3.19.3) can drop writes to the properties of an object, eg. when it inlines a function which is called
 *   once and assigns several properties of a module level object (an earlier _resetRunner(), which also reset a flag
 *   in a second statement, only assigned the first property, so it didn't clear the pending state of the Promise
 *   fallback's runner)
 * - The unsafe transforms (unsafe: true) save ~35 bytes, but they change the behaviour of some calls, eg. String(x) is
 *   written as "" + x, which throws for a Symbol and calls valueOf() before toString(), so the source doesn't call
 *   String() (or Array(), Object()) directly (asString is a reference to String, which isn't changed)
 * - A loop variable doesn't reuse the name of a parameter or variable of its function (mangle webkit: true), eg.
 *   "function(t){for(let t=0;...)}", which Safari 10 rejects with "SyntaxError: Cannot declare a let variable twice"
 *   (https://bugs.webkit.org/show_bug.cgi?id=171041), so nothing in the bundle runs. The output's webkit option is for
 *   another bug and doesn't change the names
 */
const uglifyOptions = (isEs5) => {
    const options = {
        toplevel: false,
        compress: {
            passes:3,
            unsafe: true,
            directives: false,
            pure_getters: false
        },
        mangle: {
            webkit: true
        },
        output: {
            comments: /^!/,
            webkit: true,
            ascii_only: true
        }
    };

    if (isEs5) {
        options.module = false;
    }

    return options;
};

const rollupConfigMainEntry = (srcPath, destPath, path, format = "umd") => {
    const taskRollupConfig = {
        input: `lib/${srcPath}/index.js`,
        output: {
            file: `lib/${destPath}/${path}/${outputName}.js`,
            banner: banner,
            format: format,
            name: "nevware21.ts-utils",
            freeze: false,
            sourcemap: true,
            sourcemapPathTransform: sourcemapTransformer(),
            sourcemapExcludeSources: path === "main" && isLaterBuild(srcPath),
            exports: "named",
        },
        external: [ "fs", "path" ],
        plugins: [
            sourcemaps(),
            cleanup({
                comments: [
                    /[#@]__/,
                    /^!/,
                    "some",
                    "ts",
                    "eslint"
                ]
            }),
            fixPureAnnotations(),
            {
                // The files which the "browser" condition gives a tool that sets it and not "module", which would
                // otherwise use the ES module for an import and the UMD module for a require(), so an application (or a
                // test) which does both had two copies of the package (eg. Jest's ES module mode with jsdom, Metro for
                // the web, Wrangler, and esbuild with its own conditions). An import gets mod/browser.js and a require()
                // main/browser.js, and both only load main/browser-impl.js, which is the UMD module, so there is one
                // copy. The "browser" field of lib/package.json replaces main/browser-impl.js with the ES module, so a
                // bundler which reads the field (eg. esbuild) uses the ES module for both, and tree-shakes an import.
                // esbuild only replaces a file which a file of the package loads, not the one which "exports" gives it, so it
                // can't be main/browser.js, and it isn't the UMD module as Browserify, which doesn't support an ES
                // module, reads the field too. Vite 6 and 7 read the field for a file which mod/browser.js loads from the
                // nearest package.json, which is the one of its folder and has no "browser" field, so lib/package.json also
                // replaces mod/browser.js, as they use its field for the file which "exports" gives an import
                name: "browser-entries",
                generateBundle() {
                    const emit = (fileName, source) => this.emitFile({ type: "asset", fileName: fileName, source: source + "\n" });
                    if (format === "es") {
                        emit("browser.js", "export * from \"../main/browser-impl.js\";");
                    } else {
                        emit("browser.js", "module.exports = require(\"./browser-impl.js\");");
                        emit("browser-impl.js", `module.exports = require("./${outputName}.js");`);
                    }
                }
            }
        ].concat(format === "es" ? [{
            // The ES module is a .js file, and the package's package.json doesn't set "type" (its main modules are UMD),
            // so the ES module's folder has a package.json which does: a tool which uses Node's rules to tell whether a
            // .js file is an ES module (eg. Jest's ES module mode, which gives an import mod/browser.js with jsdom)
            // otherwise runs it as CommonJS and fails. It is also the nearest package.json of the file, which esbuild, Parcel,
            // webpack and Rspack read "sideEffects" from, and which webpack and Rspack read the version of a Module
            // Federation shared module from (without it they share the package as version 0). It has no name, as a tool then
            // takes the folder for the package (eg. rollup-plugin-license, which finds no license in it).
            // The ES module has no side effects, but "sideEffects" lists browser.js, as esbuild otherwise leaves out its
            // "export *". When a bundle also requires the package esbuild wraps the ES module in a function, and the
            // "export *" is what calls it for an import, so without it the functions throw (#742). lib/package.json lists each
            // browser.js too, as Rolldown and Vite 8 do the same and read "sideEffects" from there
            name: "module-package-json",
            generateBundle() {
                this.emitFile({ type: "asset", fileName: "package.json", source: JSON.stringify({ type: "module", sideEffects: ["./browser.js"], version: version }, null, 4) + "\n" });
            }
        }] : [])
    };

    return taskRollupConfig;
};

// The polyfills bundles are UMD (rather than an IIFE, which assigns its namespace to the top-level `this`) as an import
// of them is kept by a bundler (package.json "sideEffects"), and a bundler which treats the file as a module (eg. Rollup)
// replaces the top-level `this` with undefined, so the IIFE threw. The UMD wrapper uses the global object (globalThis /
// self) instead, and extend adds the exports to an existing "nevware21.ts-utils" namespace (eg. the main bundle's)
// rather than replacing it. Its AMD branch is removed (see removeUmdAmd()), so it always installs the polyfills. The
// polyfills bundles of the later versions and the polyfills loader (entry polyfills_loader) have no exports, so they are
// an IIFE
const polyfillRollupConfigFactory = (srcPath, destPath, isMinified, format = "umd", postfix = "", entry = "polyfills") => {
    const taskRollupConfig = {
        input: `lib/${srcPath}/${entry}.js`,
        output: {
            file: `lib/${destPath}/${polyFillOutputName}${postfix}.js`,
            banner: polyFillBanner,
            format: format,
            name: "nevware21.ts-utils",
            extend: true,
            freeze: false,
            sourcemap: true,
            sourcemapPathTransform: sourcemapTransformer(),
            sourcemapExcludeSources: isMinified && isLaterBuild(srcPath),
            exports: "named",
        },
        external: [ "fs", "path" ],
        plugins: [
            sourcemaps(),
            cleanup({
                comments: [
                    /[#@]__/,
                    /^!/
                ]
            })
        ]
    };

    // Before uglify, which minifies the wrapper
    format === "umd" && taskRollupConfig.plugins.push(removeUmdAmd());

    if (isMinified) {
        taskRollupConfig.output.file = `lib/${destPath}/${polyFillOutputName}${postfix}.min.js`;
        taskRollupConfig.plugins.push(uglify3(uglifyOptions(srcPath.indexOf("es5") !== -1)));
    }

    // Run last so it normalizes the final emitted chunk (after uglify on minified targets)
    taskRollupConfig.plugins.push(fixPureAnnotations());

    return taskRollupConfig;
};

export default [
    //rollupModule("build/es5", "dist-es5", false),
    //rollupModule("build/es6", "dist-es6", false),

    polyfillRollupConfigFactory("build/es5/mod", "bundle/es5", true),
    polyfillRollupConfigFactory("build/es5/mod", "bundle/es5", false),

    // The polyfills bundles for a runtime of a later ES version, built from that version's build, so they only install the
    // polyfills of the functions which later versions added (there's no ESNext one, as it would install nothing). They
    // have no exports (see polyfills.ts), so they are an IIFE
    polyfillRollupConfigFactory("build/es6/mod", "bundle/es6", true, "iife", "-es2015"),
    polyfillRollupConfigFactory("build/es6/mod", "bundle/es6", false, "iife", "-es2015"),
    polyfillRollupConfigFactory("build/es2020/mod", "bundle/es2020", true, "iife", "-es2020"),
    polyfillRollupConfigFactory("build/es2020/mod", "bundle/es2020", false, "iife", "-es2020"),
    polyfillRollupConfigFactory("build/es2022/mod", "bundle/es2022", true, "iife", "-es2022"),
    polyfillRollupConfigFactory("build/es2022/mod", "bundle/es2022", false, "iife", "-es2022"),

    // The polyfills loader, a script for a page which loads the polyfills bundle that the runtime needs (or none) from the
    // bundle folders next to its own (bundle/es5), so it runs on any runtime
    polyfillRollupConfigFactory("build/es5/mod", "bundle/es5", true, "iife", "-loader", "polyfills_loader"),
    polyfillRollupConfigFactory("build/es5/mod", "bundle/es5", false, "iife", "-loader", "polyfills_loader"),

    // Set the "main" entry point for the package as a commonjs module
    rollupConfigMainEntry("build/es5/mod", "dist/es5", "main", "umd"),
    rollupConfigMainEntry("build/es6/mod", "dist/es6", "main", "umd"),

    rollupConfigMainEntry("build/es5/mod", "dist/es5", "mod", "es"),
    rollupConfigMainEntry("build/es6/mod", "dist/es6", "mod", "es"),

    // The later ES builds (selected with their exports condition), the ESNext one has no bundles
    rollupConfigMainEntry("build/es2020/mod", "dist/es2020", "main", "umd"),
    rollupConfigMainEntry("build/es2020/mod", "dist/es2020", "mod", "es"),
    rollupConfigMainEntry("build/es2022/mod", "dist/es2022", "main", "umd"),
    rollupConfigMainEntry("build/es2022/mod", "dist/es2022", "mod", "es"),
    rollupConfigMainEntry("build/esnext/mod", "dist/esnext", "main", "umd"),
    rollupConfigMainEntry("build/esnext/mod", "dist/esnext", "mod", "es"),

    rollupConfigFactory("build/es5/mod", "bundle/es5", false, "iife", "iife"),
    rollupConfigFactory("build/es5/mod", "bundle/es5", true, "iife", "iife"),
    rollupConfigFactory("build/es5/mod", "bundle/es5", false, "umd", "umd"),
    rollupConfigFactory("build/es5/mod", "bundle/es5", true, "umd", "umd"),

    rollupConfigFactory("build/es6/mod", "bundle/es6", false, "iife", "iife"),
    rollupConfigFactory("build/es6/mod", "bundle/es6", true, "iife", "iife"),
    rollupConfigFactory("build/es6/mod", "bundle/es6", false, "umd", "umd"),
    rollupConfigFactory("build/es6/mod", "bundle/es6", true, "umd", "umd"),

    rollupConfigFactory("build/es2020/mod", "bundle/es2020", false, "iife", "iife"),
    rollupConfigFactory("build/es2020/mod", "bundle/es2020", true, "iife", "iife"),
    rollupConfigFactory("build/es2020/mod", "bundle/es2020", false, "umd", "umd"),
    rollupConfigFactory("build/es2020/mod", "bundle/es2020", true, "umd", "umd"),

    rollupConfigFactory("build/es2022/mod", "bundle/es2022", false, "iife", "iife"),
    rollupConfigFactory("build/es2022/mod", "bundle/es2022", true, "iife", "iife"),
    rollupConfigFactory("build/es2022/mod", "bundle/es2022", false, "umd", "umd"),
    rollupConfigFactory("build/es2022/mod", "bundle/es2022", true, "umd", "umd"),
];
