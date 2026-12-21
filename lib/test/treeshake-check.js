/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

// Checks that the published module bundles (lib/dist/<build>/mod of the es5, es6, es2020, es2022 and esnext builds)
// tree-shake, so a consumer's bundle only includes the code of the functions it uses. Only the annotations (#__PURE__
// and #__NO_SIDE_EFFECTS__) and the code decide what a bundler keeps once anything is imported (package.json's
// sideEffects only lets it drop the whole file when nothing is used), so a top-level call without #__PURE__ would be
// kept in every consumer's bundle. So package.json's sideEffects isn't used here: Rollup (without the node-resolve
// plugin) doesn't read it, and esbuild (which uses the sideEffects of the package.json which contains a file, also for
// an import by its path) is given the bundles as having side effects. bundlers-treeshake-check.js checks a consumer's
// import of the packed package by its name, with each bundler and its own settings.
//
// 1. The source (lib/src) has no top-level code which runs when a module is loaded (other than polyfills.ts, which installs
//    the polyfills, and polyfills_loader.ts, which loads a polyfills bundle), and no top-level variable is initialized by a call or `new` without a #__PURE__ annotation.
// 2. An import which uses nothing bundles to nothing, with Rollup and esbuild.
// 3. Each export imported on its own with Rollup keeps only the top-level statements which are reachable from it. Rollup
//    can keep a declaration whose only use it removes after it included it (eg. fnCall, when it finds that a function is
//    never passed the callback which it calls with fnCall), which a second pass (or a minifier) drops, so a bundle which
//    keeps unreachable code is bundled again, and only what that keeps fails.
// 4. Each export which calls a polyfill inside a "//#if ES_VERSION < yyyy" block (see preproc.json), imported on its own
//    with Rollup, keeps the polyfill from a build for an earlier ES version (eg. ES5) and leaves it out of a build for
//    that version or a later one (eg. the ES2015 build for ES2015, and the ESNext build for every version), and no bundle
//    has a directive or an excluded line. A function which the module bundles don't export (NOT_EXPORTED) is checked by
//    bundle-runtime-check.js instead.
// 5. Only the ES5 build exports the polyfill functions (the poly* exports), the ES2015 and later builds leave them out.
//
// Usage: node lib/test/treeshake-check.js   (after the build)

"use strict";

const fs = require("fs");
const path = require("path");
const ts = require("typescript");
const esbuild = require("esbuild");
const { rollup } = require("rollup");

const libRoot = path.join(__dirname, "..");
const srcRoot = path.join(libRoot, "src");
const bundles = ["es5", "es6", "es2020", "es2022", "esnext"].map((target) => path.join(libRoot, "dist", target, "mod", "ts-utils.js"));

// The modules whose top-level code runs when they are loaded
const SIDE_EFFECT_MODULES = ["polyfills.ts", "polyfills_loader.ts"];
const PURE = /^\/\*\s*[#@]__PURE__\s*\*\/$/;

const failures = [];

function collectTsFiles(rootPath, output) {
    fs.readdirSync(rootPath, { withFileTypes: true }).forEach((entry) => {
        const fullPath = path.join(rootPath, entry.name);
        if (entry.isDirectory()) {
            collectTsFiles(fullPath, output);
        } else if (entry.isFile() && entry.name.endsWith(".ts") && !entry.name.endsWith(".d.ts")) {
            output.push(fullPath);
        }
    });

    return output;
}

/**
 * Returns whether the expression is annotated with #__PURE__, the annotation may be before any of the parentheses or type
 * assertions around the call (eg. `(/*#__PURE__*\/fn() as T)`)
 */
function isPure(text, expr) {
    let positions = [];
    let node = expr;
    for (;;) {
        positions.push(node.getFullStart(), node.getStart());
        if (ts.isParenthesizedExpression(node) || ts.isAsExpression(node) || ts.isTypeAssertionExpression(node) || ts.isNonNullExpression(node)) {
            node = node.expression;
        } else {
            break;
        }
    }

    const annotated = positions.some((pos) => (ts.getLeadingCommentRanges(text, pos) || []).concat(ts.getTrailingCommentRanges(text, pos) || [])
        .some((range) => PURE.test(text.substring(range.pos, range.end))));

    return { annotated, inner: node };
}

function checkSource() {
    let count = 0;
    collectTsFiles(srcRoot, []).forEach((file) => {
        const text = fs.readFileSync(file, "utf8");
        const source = ts.createSourceFile(file, text, ts.ScriptTarget.ES2020, true);
        const rel = path.relative(srcRoot, file).replace(/\\/g, "/");
        source.statements.forEach((statement) => {
            const where = rel + ":" + (source.getLineAndCharacterOfPosition(statement.getStart()).line + 1);
            const snippet = statement.getText().replace(/\s+/g, " ").substring(0, 100);
            count++;
            if (ts.isVariableStatement(statement)) {
                statement.declarationList.declarations.forEach((decl) => {
                    if (decl.initializer) {
                        const pure = isPure(text, decl.initializer);
                        if (!pure.annotated && (ts.isCallExpression(pure.inner) || ts.isNewExpression(pure.inner))) {
                            failures.push(where + " -> a top-level variable is initialized by a call without #__PURE__, so it is kept in every bundle: " + snippet);
                        }
                    }
                });
            } else if (!(ts.isImportDeclaration(statement) || ts.isExportDeclaration(statement) || ts.isFunctionDeclaration(statement) ||
                    ts.isClassDeclaration(statement) || ts.isInterfaceDeclaration(statement) || ts.isTypeAliasDeclaration(statement) ||
                    ts.isEnumDeclaration(statement) || ts.isModuleDeclaration(statement) || ts.isEmptyStatement(statement)) &&
                    SIDE_EFFECT_MODULES.indexOf(rel) === -1) {
                failures.push(where + " -> top-level code which runs when the module is loaded, so it is kept in every bundle: " + snippet);
            }
        });
    });

    console.log(" - lib/src: " + count + " top-level statements checked");
}

function virtualEntry(code) {
    return {
        name: "treeshake-check-entry",
        resolveId: (id) => id === "\0entry" ? id : null,
        load: (id) => id === "\0entry" ? code : null
    };
}

let rollupCache;
async function rollupBundle(code) {
    const bundle = await rollup({ input: "\0entry", plugins: [virtualEntry(code)], cache: rollupCache, onwarn: () => {} });
    rollupCache = bundle.cache;
    const { output } = await bundle.generate({ format: "es" });
    await bundle.close();
    return output[0].code;
}

/**
 * Resolves the bundle as having side effects, as esbuild otherwise uses the sideEffects of the package.json which contains
 * it (lib/package.json lists only the polyfills bundles), also for an import by its path, and drops an unused import
 * even when the bundle has a top-level call without #__PURE__. The annotations are still used, so (as with Rollup, which
 * doesn't read package.json) only the annotations and the code decide what is kept
 */
function sideEffectsPlugin(bundlePath) {
    return {
        name: "treeshake-check-side-effects",
        setup: (build) => {
            build.onResolve({ filter: /.*/ }, (args) => path.resolve(args.resolveDir, args.path) === bundlePath ? { path: bundlePath, sideEffects: true } : undefined);
        }
    };
}

async function esbuildBundle(code, bundlePath) {
    // The legal comments (the bundle's /*! ... */ banner) aren't code, so they aren't kept
    const result = await esbuild.build({ stdin: { contents: code, resolveDir: libRoot, loader: "js" }, bundle: true, minify: true, format: "esm", write: false,
        logLevel: "silent", legalComments: "none", plugins: [sideEffectsPlugin(bundlePath)] });

    return result.outputFiles[0].text;
}

/**
 * Returns the names which the node references (every identifier, except a property name)
 */
function referencedNames(node, names) {
    (function visit(child) {
        if (ts.isIdentifier(child)) {
            const parent = child.parent;
            const isPropertyName = parent && ((ts.isPropertyAccessExpression(parent) && parent.name === child) ||
                ((ts.isPropertyAssignment(parent) || ts.isMethodDeclaration(parent) || ts.isPropertyDeclaration(parent) ||
                    ts.isGetAccessorDeclaration(parent) || ts.isSetAccessorDeclaration(parent)) && parent.name === child));
            if (!isPropertyName) {
                names.add(child.text);
            }
        }
        ts.forEachChild(child, visit);
    })(node);

    return names;
}

function declaredNames(statement) {
    const names = [];
    if ((ts.isFunctionDeclaration(statement) || ts.isClassDeclaration(statement)) && statement.name) {
        names.push(statement.name.text);
    } else if (ts.isVariableStatement(statement)) {
        statement.declarationList.declarations.forEach((decl) => referencedNames(decl.name, new Set()).forEach((name) => names.push(name)));
    }

    return names;
}

/**
 * Returns the top-level statements of the bundle (of the entry `console.log(name)`) which aren't reachable from the entry
 */
function unreachableStatements(code) {
    const source = ts.createSourceFile("bundle.js", code, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    const statements = source.statements.map((statement) => ({ statement, declares: declaredNames(statement), refs: referencedNames(statement, new Set()) }));
    const byName = {};
    statements.forEach((entry) => entry.declares.forEach((name) => byName[name] = entry));

    // Every statement which isn't a declaration runs, the entry's console.log is the only one expected
    const queue = statements.filter((entry) => !entry.declares.length);
    const reached = new Set(queue);
    while (queue.length) {
        queue.shift().refs.forEach((name) => {
            const decl = byName[name];
            if (decl && !reached.has(decl)) {
                reached.add(decl);
                queue.push(decl);
            }
        });
    }

    return statements.filter((entry) => !reached.has(entry) || (!entry.declares.length && !/^console\.log\(/.test(entry.statement.getText())))
        .map((entry) => entry.statement.getText().replace(/\s+/g, " ").substring(0, 100));
}

// The ES version of each build (preproc.json's definition with the name of the build's folder), and the test of it
const preprocDefinitions = JSON.parse(fs.readFileSync(path.join(libRoot, "..", "preproc.json"), "utf8").replace(/^\s*\/\/.*$/gm, "")).definitions;
const ES_VERSION_TEST = /^\s*\/\/#if ES_VERSION < (\d+)\s*$/;
const ENDIF = /^\s*\/\/#endif\s*$/;
const POLYFILL_NAME = /\b_?poly[A-Z]\w*/g;
const DIRECTIVE = /\/\/\s?#(if|ifdef|ifndef|else|elif|endif|define|undef|:)|\bES_VERSION\b/;

// The functions with an ES_VERSION block which the module bundles don't export, so they can't be imported on their own:
// _installPolyfills (only the polyfills bundles use it), bundle-runtime-check.js checks which polyfills the polyfills
// bundle of each build installs and leaves out
const NOT_EXPORTED = ["_installPolyfills"];

/**
 * Returns the functions and variables of the source which call a polyfill inside a "//#if ES_VERSION < yyyy" block, with
 * the version and the polyfills
 */
function versionedPolyfills() {
    const found = [];
    collectTsFiles(srcRoot, []).forEach((file) => {
        const source = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.ES2020, true);
        source.statements.forEach((statement) => {
            let block = null;
            statement.getText().split(/\r?\n/).forEach((line) => {
                const test = ES_VERSION_TEST.exec(line);
                if (test) {
                    block = { version: parseInt(test[1], 10), polyfills: [] };
                    declaredNames(statement).forEach((name) => found.push({ name, block }));
                } else if (ENDIF.test(line)) {
                    block = null;
                } else if (block) {
                    (line.match(POLYFILL_NAME) || []).forEach((polyfill) => block.polyfills.indexOf(polyfill) === -1 && block.polyfills.push(polyfill));
                }
            });
        });
    });

    return found;
}

/**
 * Returns whether the code declares the function or variable (Rollup adds $1 to a name which is already used)
 */
function declares(code, name) {
    return new RegExp("\\b(function|var|let|const)\\s+" + name + "(\\$\\d+)?\\b").test(code);
}

async function checkBuildPolyfills(bundlePath, versioned) {
    const rel = path.relative(libRoot, bundlePath).replace(/\\/g, "/");
    if (!fs.existsSync(bundlePath)) {
        return;
    }

    const target = path.basename(path.dirname(path.dirname(bundlePath)));
    const esVersion = (preprocDefinitions[target] || {}).ES_VERSION;
    if (!esVersion) {
        failures.push(rel + " -> preproc.json has no ES_VERSION for " + target);
        return;
    }

    const directive = DIRECTIVE.exec(fs.readFileSync(bundlePath, "utf8"));
    if (directive) {
        failures.push(rel + " -> has a ts-preproc directive or an excluded line: " + directive[0]);
    }

    const importPath = JSON.stringify(bundlePath.replace(/\\/g, "/"));
    const counts = { kept: 0, left: 0 };
    for (let lp = 0; lp < versioned.length; lp++) {
        const name = versioned[lp].name;
        const block = versioned[lp].block;
        const keep = esVersion < block.version;
        const code = await rollupBundle("import { " + name + " } from " + importPath + ";\nconsole.log(" + name + ");\n");
        if (!block.polyfills.length) {
            failures.push("lib/src -> " + name + " has an ES_VERSION < " + block.version + " block which calls no polyfill");
        }
        block.polyfills.forEach((polyfill) => {
            counts[keep ? "kept" : "left"]++;
            if (declares(code, polyfill) !== keep) {
                failures.push(rel + " (ES_VERSION " + esVersion + ") -> " + name + " imported on its own " + (keep ? "doesn't keep " : "keeps ") + polyfill +
                    " (ES_VERSION < " + block.version + ")");
            }
        });
    }

    console.log(" - " + rel + " (ES_VERSION " + esVersion + "): " + counts.left + " polyfills left out and " + counts.kept + " kept by the " +
        versioned.length + " exports which call one (Rollup)");
}

async function checkBundle(bundlePath) {
    const rel = path.relative(libRoot, bundlePath).replace(/\\/g, "/");
    if (!fs.existsSync(bundlePath)) {
        failures.push(rel + " -> not found, run the build first");
        return;
    }

    const importPath = JSON.stringify(bundlePath.replace(/\\/g, "/"));
    const unusedRollup = (await rollupBundle("import " + importPath + ";\n")).trim();
    const unusedEsbuild = (await esbuildBundle("import " + importPath + ";\n", bundlePath)).trim();
    if (unusedRollup) {
        failures.push(rel + " -> an import which uses nothing keeps " + unusedRollup.length + " bytes with Rollup: " + unusedRollup.substring(0, 200));
    }
    if (unusedEsbuild) {
        failures.push(rel + " -> an import which uses nothing keeps " + unusedEsbuild.length + " bytes with esbuild: " + unusedEsbuild.substring(0, 200));
    }

    const exportNames = Object.values(esbuild.buildSync({ entryPoints: [bundlePath], bundle: true, format: "esm", write: false, metafile: true, logLevel: "silent" }).metafile.outputs)[0].exports;

    // Only the ES5 build exports the polyfill functions (index.ts), a later build's helpers don't call the polyfills of
    // its ES version, so it leaves these exports out
    const polyExports = exportNames.filter((name) => /^poly[A-Z]/.test(name));
    if ((path.basename(path.dirname(path.dirname(bundlePath))) === "es5") !== (polyExports.length > 0)) {
        failures.push(rel + " -> " + (polyExports.length ? "exports the polyfill functions: " + polyExports.join(", ") : "doesn't export the polyfill functions"));
    }

    let kept = 0;
    let secondPass = 0;
    for (let lp = 0; lp < exportNames.length; lp++) {
        const name = exportNames[lp];
        const code = await rollupBundle("import { " + name + " } from " + importPath + ";\nconsole.log(" + name + ");\n");
        let extra = unreachableStatements(code);
        if (extra.length) {
            secondPass++;
            extra = unreachableStatements(await rollupBundle(code));
        }
        if (extra.length) {
            kept++;
            failures.push(rel + " -> " + name + " imported on its own keeps code which isn't reachable from it: " + extra.join(" | "));
        }
    }

    console.log(" - " + rel + ": an unused import bundles to " + unusedRollup.length + " / " + unusedEsbuild.length + " bytes (Rollup / esbuild), " +
        exportNames.length + " exports (" + polyExports.length + " polyfill functions) checked on their own, " + kept + " keep unreachable code (" + secondPass + " needed a second pass)");
}

(async () => {
    console.log("Checking that the module bundles tree-shake...");
    checkSource();
    for (let lp = 0; lp < bundles.length; lp++) {
        await checkBundle(bundles[lp]);
    }

    const versioned = versionedPolyfills().filter((entry) => NOT_EXPORTED.indexOf(entry.name) === -1);
    if (!versioned.length) {
        failures.push("lib/src -> no function or variable calls a polyfill inside an ES_VERSION block");
    }
    for (let lp = 0; lp < bundles.length; lp++) {
        await checkBuildPolyfills(bundles[lp], versioned);
    }

    if (failures.length) {
        console.error("\nTree-shaking check failed (" + failures.length + "):");
        failures.forEach((failure) => console.error(" - " + failure));
        process.exit(1);
    }

    console.log("Tree-shaking check passed.");
})().catch((e) => {
    console.error(e);
    process.exit(1);
});
