# How a Bundler Selects a Build

The package has an ES5 build, which bundlers and Node use by default, and ES2015, ES2020, ES2022 and ESNext builds. This guide explains how a bundler (or Node) selects one of them from the package's `package.json`, and why listing `esnext` in a bundler's main fields doesn't select a later build when the bundler reads the package's `exports`.

For the condition which selects each build, the bundler options and the runtimes which each build needs, see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils#using-the-es2015-and-later-builds).

## Main Fields and Conditions

A bundler's config has two separate lists, which it compares with different parts of a package's `package.json`:

| List | What it names | Option | When it is used |
|------|---------------|--------|-----------------|
| Main fields | Top-level fields of `package.json`, eg. `esnext`, `module` and `main` | Vite and webpack `resolve.mainFields`, esbuild `mainFields`, Rollup `nodeResolve({ mainFields })` | Only for a package without `exports`, or by a bundler which doesn't read `exports` (eg. webpack 4) |
| Conditions | Keys inside `exports`, eg. `es2015`, `module` and `import` | Vite `resolve.conditions`, webpack `resolve.conditionNames`, esbuild `conditions`, Rollup `nodeResolve({ exportConditions })`, Node `--conditions` | For a package with `exports`, by a bundler which reads it (eg. Vite, webpack 5, esbuild and Rollup's `@rollup/plugin-node-resolve`) and by Node |

A name in one list is never compared with the other part of `package.json`, so `esnext` in the main fields doesn't select the `esnext` key in `exports`.

## The Package's Entry Points

These are the entry points of the package's `package.json`:

```json
{
    "types": "./dist/types/ts-utils.d.ts",
    "main": "./dist/es5/main/ts-utils.js",
    "module": "./dist/es5/mod/ts-utils.js",
    "jsdelivr": "./dist/es5/main/ts-utils.js",
    "browser": {
        "./dist/es5/main/browser-impl.js": "./dist/es5/mod/ts-utils.js",
        "./dist/es6/main/browser-impl.js": "./dist/es6/mod/ts-utils.js",
        "./dist/es2020/main/browser-impl.js": "./dist/es2020/mod/ts-utils.js",
        "./dist/es2022/main/browser-impl.js": "./dist/es2022/mod/ts-utils.js",
        "./dist/esnext/main/browser-impl.js": "./dist/esnext/mod/ts-utils.js",
        "./dist/es5/mod/browser.js": "./dist/es5/mod/ts-utils.js",
        "./dist/es6/mod/browser.js": "./dist/es6/mod/ts-utils.js",
        "./dist/es2020/mod/browser.js": "./dist/es2020/mod/ts-utils.js",
        "./dist/es2022/mod/browser.js": "./dist/es2022/mod/ts-utils.js",
        "./dist/esnext/mod/browser.js": "./dist/esnext/mod/ts-utils.js"
    },
    "esnext:main": "./dist/es6/main/ts-utils.js",
    "esnext": "./dist/es6/mod/ts-utils.js",
    "esnext:module": "./dist/es6/mod/ts-utils.js",
    "exports": {
        ".": {
            "types": "./dist/types/ts-utils.d.ts",
            "esnext": {
                "module": "./dist/esnext/mod/ts-utils.js",
                "react-native": "./dist/esnext/main/ts-utils.js",
                "node": "./dist/esnext/main/ts-utils.js",
                "browser": {
                    "import": "./dist/esnext/mod/browser.js",
                    "default": "./dist/esnext/main/browser.js"
                },
                "import": "./dist/esnext/mod/ts-utils.js",
                "default": "./dist/esnext/main/ts-utils.js"
            },
            "es2022": {
                "module": "./dist/es2022/mod/ts-utils.js",
                "react-native": "./dist/es2022/main/ts-utils.js",
                "node": "./dist/es2022/main/ts-utils.js",
                "browser": {
                    "import": "./dist/es2022/mod/browser.js",
                    "default": "./dist/es2022/main/browser.js"
                },
                "import": "./dist/es2022/mod/ts-utils.js",
                "default": "./dist/es2022/main/ts-utils.js"
            },
            "es2020": {
                "module": "./dist/es2020/mod/ts-utils.js",
                "react-native": "./dist/es2020/main/ts-utils.js",
                "node": "./dist/es2020/main/ts-utils.js",
                "browser": {
                    "import": "./dist/es2020/mod/browser.js",
                    "default": "./dist/es2020/main/browser.js"
                },
                "import": "./dist/es2020/mod/ts-utils.js",
                "default": "./dist/es2020/main/ts-utils.js"
            },
            "es2015": {
                "module": "./dist/es6/mod/ts-utils.js",
                "react-native": "./dist/es6/main/ts-utils.js",
                "node": "./dist/es6/main/ts-utils.js",
                "browser": {
                    "import": "./dist/es6/mod/browser.js",
                    "default": "./dist/es6/main/browser.js"
                },
                "import": "./dist/es6/mod/ts-utils.js",
                "default": "./dist/es6/main/ts-utils.js"
            },
            "module": "./dist/es5/mod/ts-utils.js",
            "react-native": "./dist/es5/main/ts-utils.js",
            "node": "./dist/es5/main/ts-utils.js",
            "browser": {
                "import": "./dist/es5/mod/browser.js",
                "default": "./dist/es5/main/browser.js"
            },
            "import": "./dist/es5/mod/ts-utils.js",
            "default": "./dist/es5/main/ts-utils.js"
        },
        "./*": "./*"
    }
}
```

The top-level `esnext`, `esnext:main` and `esnext:module` fields are the ES2015 build (`dist/es6`), while the `esnext` key in `exports` is the ESNext build (`dist/esnext`). They share a name, but the `esnext` main field isn't a condition, and the `esnext` condition selects the ESNext build, not ES2015.

The `jsdelivr` field is the file which jsDelivr serves (minified) for a URL without a file path, eg. `<script src="https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@x.y.z"></script>` (use a specific version in production, see [Choosing the Version](https://nevware21.github.io/ts-utils/polyfills.html#choosing-the-version)). Bundlers and Node don't read it. jsDelivr minifies this file itself, so for a script tag with an `integrity` attribute use the package's own minified bundle, eg. `https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@x.y.z/bundle/es5/umd/ts-utils.min.js`. Use that bundle for v0.21.2 too, as it doesn't have the field: jsDelivr then uses the `browser` condition, whose file is a CommonJS module, so `https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@0.21.2` fails in a script tag with `module is not defined`. The polyfills bundles are loaded by their path, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html).

The `"./*"` entry is for the polyfills bundles, which are imported by their path, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html). Importing any other file by its path is not supported. It may work today, but it can stop working in any future release.

Each ES module folder (`dist/<build>/mod`) has its own `package.json` with `"type": "module"`, as the ES modules are `.js` files and the package's `package.json` doesn't set a type (its `main` modules are UMD, which load as CommonJS). So a tool which uses Node's rules to tell whether a `.js` file is an ES module (eg. Jest) loads them as ES modules. It also has `"sideEffects": ["./browser.js"]`, as esbuild, Parcel, webpack and Rspack read that from the nearest `package.json` of a file, and the package's `version`, as webpack and Rspack read the version of a Module Federation shared module from it. The ES module itself has no side effects, but a bundler must keep the `export *` of `browser.js`, see [below](#one-copy-for-an-import-and-a-require). The package's `package.json` lists each `browser.js` too, as Rolldown and Vite read that one.

### One Copy for an Import and a `require()`

An application can import the package while a dependency's CommonJS build requires it. Both should get the same copy, as each copy has its own functions and package-level settings (eg. `setTimeoutOverrides()`) and adds the whole package to a bundle. With one installed version the conditions give one copy:

| The tool sets | An import and a `require()` both use |
|---------------|--------------------------------------|
| `module` (eg. webpack, Rspack, Rollup, Rolldown, Vite and esbuild with their defaults) | The build's ES module |
| `react-native` or `node`, and not `module` (eg. React Native, Node, Jest's node environment, Bun and Deno) | The build's UMD module |
| `browser`, and none of the above (eg. Jest with jsdom, Metro for the web, Wrangler, and esbuild with its own conditions) | The build's UMD module, or its ES module when the tool reads the `browser` field (eg. esbuild) |

For the last row an import gets `dist/<build>/mod/browser.js` and a `require()` gets `dist/<build>/main/browser.js`, and both only load `dist/<build>/main/browser-impl.js`, which is the UMD module. The top-level `browser` field replaces that file with the ES module, so a bundler which reads the field can still tree-shake an import. It also replaces `dist/<build>/mod/browser.js`, as Vite 6 and 7 only use the field for the file which `exports` gives an import (for the file which that one loads they read the `package.json` of its folder, which has no `browser` field).

In v0.21.2 to v0.21.4 these bundles which both import and require the package throw, eg. `arrSlice is not a function` (a short name in a minified bundle), unless the `require()` runs first:

- An esbuild bundle for the browser, when you set your own `conditions` without `module`, `node` or `react-native`, or use esbuild before v0.16. esbuild only includes `module` from v0.16, and only when you don't set any conditions
- A Rolldown or Vite 8 bundle, when you set your own conditions without `module` (for Vite with `browser`). Before Rolldown v1.0.2 (Vite v8.0.14) an import by name throws. In later versions only some imports through another file or package which re-exports this one do, eg. an `import * as` of a file with `export * from "@nevware21/ts-utils"` which is used as an object

Update the package, or add `module` to the conditions (for Wrangler set the `WRANGLER_BUILD_CONDITIONS` environment variable to `workerd,worker,browser,module`).

An import through another file which re-exports this package (of another package, or of your application) can still throw in an esbuild, Rolldown or Vite 8 bundle which also requires it, also with the bundler's default conditions. Which imports throw depends on the bundler's version and on how the file re-exports the package. Both of these work in every version we tested (esbuild v0.15.18 to v0.28.2, Rolldown v1.0.1 to v1.6.0 and Vite v8.0.13 to v8.4.6), except for some bundles which are split into chunks, see below:

- Import from `@nevware21/ts-utils` itself
- Use `export * from "@nevware21/ts-utils"` in the file which re-exports the package, not the names of the exports. If its `package.json` sets `sideEffects` to `false` or to a list, also list every file there which re-exports this package, directly or through another of these files, eg. `"sideEffects": ["./index.js", "./utils.js"]`

If you can't change the import or that file (eg. it's in another package), use one of these. In our tests with the same versions each of them fixed all of these imports in a bundle which isn't split into chunks. For one which is, see below:

- With esbuild and Wrangler add a CommonJS file which requires this package to your application, and make it the first import of each of your entry files, so the ES module runs before the code which uses it. This needs no option of the bundler (Wrangler has neither of the esbuild settings below), and adds almost nothing to a bundle which already requires the package. If the `package.json` of your application sets `sideEffects`, add this file to the list (instead of `false` use `["./load-ts-utils.cjs"]`), as otherwise esbuild leaves it out. With `splitting: true` also make it the first import of each file which uses the package while it loads, as esbuild can move that file to a chunk which runs before your entry file
- With Rolldown or Vite 8 set `strictExecutionOrder: true` in the `output` options. Rolldown then wraps every ES module of the bundle, so they always run in the order of their imports, which makes the bundle larger. In our tests this package added up to ~1.2 kB minified with Rolldown v1.6.0. With v1.0.1 to v1.1.2 it added up to ~10 kB to an import by name in a split bundle, and up to ~57 kB to an entry of one with an import which nothing uses. Don't set it for CommonJS output which is split into chunks before Rolldown v1.2.14 (Vite v8.3.5), see below
- With esbuild set `ignoreAnnotations: true` (`--ignore-annotations`). esbuild then ignores the `sideEffects` and the `/* @__PURE__ */` comments of every package, so the bundle can have more of your other packages. This package adds nothing more to a bundle which also requires it, as that already has all of it, but one which only imports it gets ~11 kB larger
- With esbuild's JavaScript API you can use a plugin instead, which only marks the files of the packages that re-export this one as having side effects, so the rest of the bundle doesn't change

```js
// load-ts-utils.cjs, for esbuild and Wrangler
require("@nevware21/ts-utils");
```

```js
// The first line of each entry file
import "./load-ts-utils.cjs";
```

```js
// rolldown.config.js
export default {
    output: { strictExecutionOrder: true }
};
```

```js
// vite.config.js, Vite 8
export default {
    build: { rolldownOptions: { output: { strictExecutionOrder: true } } }
};
```

```js
// esbuild, add keepReExports to the plugins (before any other plugin which resolves these packages)
// The names of the packages which re-export @nevware21/ts-utils
const reExports = /[\\/]node_modules[\\/](the-package|@scope[\\/]other-package)[\\/]/;

const keepReExports = {
    name: "keep-re-exports",
    setup(build) {
        build.onResolve({ filter: /.*/ }, async (args) => {
            if (args.pluginData === keepReExports) {
                // The call of build.resolve() below
                return undefined;
            }

            const { importer, namespace, resolveDir, kind } = args;
            const result = await build.resolve(args.path, { importer, namespace, resolveDir, kind, pluginData: keepReExports });

            return !result.errors.length && reExports.test(result.path) ? { ...result, sideEffects: true } : undefined;
        });
    }
};
```

With v0.21.2 to v0.21.4 also add `module` to the conditions, as above.

**Known issue with esbuild:** A bundle with `splitting: true` which also requires the package can throw, eg. `arrSlice is not a function`, when a file calls a function of this package while it loads, eg. `const first = arrSlice([1, 2], 1);`. esbuild can load the chunks in a different order than the imports, see [evanw/esbuild#399](https://github.com/evanw/esbuild/issues/399), which is still open (checked with v0.28.2). It happens when the file gets the function through another file which re-exports the package, and without `module`, `node` or `react-native` in the conditions also when it imports `@nevware21/ts-utils` itself. Use one of these, as the other esbuild workarounds above don't always fix it:

- Import from `@nevware21/ts-utils` itself, with `module` in the conditions
- Make `load-ts-utils.cjs` (see above) the first import of the file which calls the function
- Don't set `splitting`

**Known issue with Rolldown and Vite 8:** A bundle which is split into chunks and also requires the package can throw before Rolldown v1.2.14 (Vite v8.3.5), eg. `init_ts_utils is not defined`, because of bugs which Rolldown has fixed:

- Update Rolldown to v1.2.14 (Vite to v8.3.5) or later. With CommonJS output (`format: "cjs"`) also set `strictExecutionOrder: true` as above, as without it a chunk which is loaded with `import()` can still throw
- If you can't update, keep `module` in the conditions and import from `@nevware21/ts-utils` itself (a file which re-exports the package must name the exports, not use `export *`). With CommonJS output also make `load-ts-utils.cjs` (see above) the first import of each entry file, and don't set `strictExecutionOrder`, as it can make a bundle which works throw

In v0.21.2 to v0.21.4 a Vite 6 or 7 build gets the UMD module for an import when you set your own conditions with `browser` and without `module`, also when nothing requires the package:

- An `import("@nevware21/ts-utils")` doesn't have the functions, so calling one throws, eg. `isString is not a function`
- An import by name works, but adds the whole package (~52 kB minified with the ES5 build)
- A build for the browser which also requires the package has two copies of it

Update the package, or add `module` to the conditions, eg. `resolve: { conditions: ["es2020", ...defaultClientConditions] }`.

A server (SSR) build for Node of Vite 6 to 8 which bundles the package (`ssr.noExternal`), and the `neutral` platform of Rolldown and esbuild, don't read the `browser` field. With the same conditions an import still gets the UMD module, so the first two points above still apply (with esbuild an `import()` only throws when you also set `splitting: true`). Keep `module` in the conditions for these, eg. with `defaultServerConditions` for a Vite server build.

A tool which sets none of these conditions uses the ES module for an import and the UMD module for a `require()`, so it can have two copies, eg. esbuild's `neutral` platform (add `module` to its conditions), or Vite 6 and later with your own conditions, eg. `["es2015"]`, which replace the default ones (keep `defaultClientConditions`, or `defaultServerConditions` for a server build). Two installed versions of the package are also two copies, with any tool.

## How a Bundler Walks `exports`

For `import { arrForEach } from "@nevware21/ts-utils"` a bundler which reads `exports` takes its `"."` entry and goes through the keys in the order which they are written in `package.json`, not the order of the conditions in its config. It takes the first key which is one of its conditions (`default` always matches), and when that key's value is an object, it goes through that object's keys the same way.

With the default conditions, which include `module` for Vite, webpack 5, esbuild and Rollup, and whether or not `esnext` is in the main fields:

1. `types` is only used by TypeScript, so it is skipped
2. `esnext` isn't one of the conditions, so its object is skipped
3. `es2022`, `es2020` and `es2015` are skipped for the same reason
4. `module` matches, so the bundler uses `./dist/es5/mod/ts-utils.js`, the ES5 module build

The `module`, `react-native`, `node`, `import` and `default` keys at the end are the entry when none of the build conditions is set, and each of them is the ES5 build, so a config which sets none of them always gets the ES5 build.

With the `es2015` condition added, eg. `nodeResolve({ exportConditions: ["es2015"] })`:

1. `types`, `esnext`, `es2022` and `es2020` are skipped
2. `es2015` matches, so the bundler goes through its object
3. `module` matches, so the bundler uses `./dist/es6/mod/ts-utils.js`, the ES2015 module build

As the package lists the later builds first, a config which sets more than one of these conditions gets the latest of them, eg. with `es2020` and `es2015` (which the Angular CLI's esbuild builder sets) `es2020` matches first, so the bundler uses the ES2020 build.

Node walks `exports` the same way with its conditions (`node`, `import` or `require`, and `default`). As `module` isn't one of them, `node` matches, so Node uses `./dist/es5/main/ts-utils.js`, the ES5 CommonJS build, for both `require()` and `import`. With `node --conditions=es2022` the `es2022` key matches first, and its `node` key gives `./dist/es2022/main/ts-utils.js`.

## With and Without `esnext` in the Main Fields

| Config | Without `exports` (eg. v0.20.1, or a bundler which doesn't read it) | With `exports` (a bundler which reads it) |
|--------|----------------------------------------------------------------------|-------------------------------------------|
| No `esnext` main field and no build condition (the defaults) | ES5, `dist/es5/mod` from the `module` field | ES5, `dist/es5/mod` from the `module` condition |
| `esnext` first in the main fields, eg. `mainFields: ["esnext", "module", "main"]` | ES2015, `dist/es6/mod` from the `esnext` field | ES5, `dist/es5/mod` from the `module` condition, as the main fields aren't read |
| `esnext` first in the main fields and the `es2015` condition | ES2015, `dist/es6/mod` from the `esnext` field | ES2015, `dist/es6/mod` from the `es2015` condition |
| The `esnext` condition | ES5, `dist/es5/mod` from the `module` field, as there's no `exports` to match | ESNext, `dist/esnext/mod` from the `esnext` condition |

So only a config which lists `esnext` in its main fields changes when the package has `exports`: it got the ES2015 build, and now gets the ES5 build unless it also sets the `es2015` condition. A config without `esnext` in its main fields gets the ES5 build either way.

## Two Copies in One esbuild Bundle

A bundle which both imports and requires the package (eg. your code imports it and a dependency's CommonJS build requires it) has one copy, the build's ES module, with esbuild's defaults and with your own conditions for the browser. Only the `neutral` platform without `module` has two, as it sets neither `module` nor `browser`: an import then matches `import` (the build's ES module) and a `require()` matches `default` (the build's UMD module):

| esbuild config | A bundle which imports and requires the package |
|----------------|-------------------------------------------------|
| The defaults (browser or node platform), also before v0.16 | One copy, `dist/es5/mod` (before v0.16 the node platform uses `dist/es5/main`) |
| `conditions: ["es2015"]` | One copy, `dist/es6/mod` |
| `conditions: ["es2015", "module"]` | One copy, `dist/es6/mod` |
| `platform: "node", conditions: ["es2015"]` | One copy, `dist/es6/main` (the UMD module, as `node` matches before `import`) |
| `platform: "neutral"` | Two copies, `dist/es5/mod` and `dist/es5/main` |
| `platform: "neutral", conditions: ["module"]` | One copy, `dist/es5/mod` |

The second copy is the whole UMD module, as esbuild can't tree-shake it, and each copy has its own package-level settings, eg. `setTimeoutOverrides()` and `setDefaultIdleTimeout()` only change the copy which they're called on (the global overrides of `setGlobalTimeoutOverrides()` are shared).

To check a bundle, build it with `metafile: true` (or `--analyze`) and look for both `dist/<build>/mod/ts-utils.js` and `dist/<build>/main/ts-utils.js` of the package in its inputs. To fix it, add `module` to the conditions, eg. `conditions: ["es2015", "module"]`, which also makes the node platform use the ES module, which esbuild can tree-shake.

In v0.21.0 and v0.21.1 the `exports` had no `browser` condition, so your own conditions without `module`, and the defaults before v0.16, also had two copies. Without `exports` (eg. v0.20.1) esbuild used the package's `main` field for both an import and a `require()` in the same bundle, so it had one copy, the ES5 CommonJS build, which esbuild can't tree-shake either.

## Two Copies in One Metro Bundle

Metro, the bundler of React Native, reads `exports` from v0.82 and doesn't set `module` either. With React Native's `react-native` condition both an import and a `require()` use the build's `main` module (`dist/es5/main`, or eg. `dist/es2020/main` with the `es2020` condition), and with the `browser` condition (eg. for the web) both use the same module as well, so the bundle has one copy:

| `resolver.unstable_conditionNames` | A bundle which imports and requires the package |
|-------------------------------------|-------------------------------------------------|
| `["react-native"]` (React Native's default) | One copy, `dist/es5/main` |
| `["react-native", "es2020"]` | One copy, `dist/es2020/main` |
| `["react-native", "es2020", "module"]` | One copy, `dist/es2020/mod` |
| `["browser"]` (eg. for the web, as Expo's default web config) | One copy (in v0.21.0 and v0.21.1 two copies, `dist/es5/mod` and `dist/es5/main`) |
| `["browser", "module"]` | One copy, `dist/es5/mod` |
| `[]` | Two copies, `dist/es5/mod` and `dist/es5/main` |

Metro doesn't tree-shake, so each copy is the whole package.

A bundler which does tree-shake (eg. esbuild, Vite or webpack for react-native-web) and is given the `react-native` condition also needs `module`, as `react-native` matches the build's UMD `main` module, which it can't tree-shake, so the bundle has the whole package.

## Two Copies in One Jest Test

Jest's ES module mode (`node --experimental-vm-modules`) with a browser environment (eg. `jest-environment-jsdom`, which only sets the `browser` condition) uses the build's UMD module for both an import and a `require()`, as it does with Jest's node environment and in its CommonJS mode (the default). So a test which imports the package and uses a dependency whose CommonJS build requires it has one copy.

In v0.21.0 and v0.21.1 an import used the ES module in this mode. Its folder had no `package.json`, so Jest 29 ran it as CommonJS and failed with `SyntaxError: Unexpected token 'export'`, and Jest 30 (which loads it as an ES module either way) had two copies.

## Two Copies in One Vitest Test

Vitest 3 and later use the UMD module for both an import and a `require()`, so a test has one copy. Vitest 1 and 2 load the ES module for an import in a test, as Vite 5 sets `module`, while Node loads the UMD module for the dependencies which Vitest leaves to it, so a test which uses both has two copies. An alias to the file which Node uses gives one copy:

```js
import { createRequire } from "module";
import { defineConfig } from "vitest/config";

export default defineConfig({
    test: { alias: { "@nevware21/ts-utils": createRequire(import.meta.url).resolve("@nevware21/ts-utils") } }
});
```

## Source Maps

Each source in the package's source maps is the URL of its file in the release's tag on GitHub, eg. `https://raw.githubusercontent.com/nevware21/ts-utils/refs/tags/x.y.z/lib/src/array/forEach.ts`. The source maps which a bundler reads (those of the ES module builds, `dist/<build>/mod`, and of the polyfills bundles which aren't minified) also embed the source text, so webpack's `source-map-loader` and Rollup's `rollup-plugin-sourcemaps` work without any options.

To keep the package smaller, the source maps of these ES2020 and later files only have the URLs, so a debugger loads the source from GitHub when it shows it (the line numbers, eg. in a stack trace, also work without a connection):

- The UMD `main` modules which Node uses (`dist/es2020/main`, `dist/es2022/main` and `dist/esnext/main`). A bundler also uses one when its conditions have neither `module` nor `import`, so keep webpack's default conditions when you add one, eg. `conditionNames: ["es2020", "..."]`
- The `ts-utils` bundles (eg. `bundle/es2020/umd/ts-utils.js` and its `.min.js`), which are for a script tag or an AMD loader
- The minified polyfills bundles (eg. `bundle/es2020/ts-polyfills-utils-es2020.min.js`), which are for a script tag. In a bundle import the one which isn't minified

When a bundler does read one of these, webpack's `source-map-loader` warns for each source which only has a URL.

## Bundlers Which Don't Read `exports`

A bundler which doesn't read `exports` (eg. webpack 4) still uses the main fields, so with `esnext` first in its main fields, eg. `resolve: { mainFields: ["esnext", "browser", "module", "main"] }`, it uses the ES2015 build, and otherwise the ES5 build from the `module` or `main` field. The `esnext` main field changes every package in the bundle that has one, and the ES2020, ES2022 and ESNext builds are only selected by their condition, so such a bundler can't select them.

Parcel 2 doesn't read `exports` either unless the project's `package.json` sets `"@parcel/resolver-default": { "packageExports": true }`, so by default it uses the `module` field, the ES5 build's ES module.

The ES2015 build doesn't support ES5 runtimes (eg. IE) on its own, also when it is transpiled to ES5, so for an ES5 runtime leave `esnext` out of the main fields, or load the full polyfills bundle before it (it can't install `Object.setPrototypeOf` on IE 9 and 10, so `objSetPrototypeOf` and `createCustomError` still throw a `TypeError` there), see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html).

## Other Tools

With their defaults these tools read the ES module, so their bundle is tree-shaken with nothing to set: Next.js (Turbopack and webpack), Astro, SvelteKit, React Router and Nuxt for the browser, Rsbuild for the web, Wrangler, the Angular CLI, Farm, `bun build` (its default target is the browser) and `deno bundle --platform=browser`. tsup, tsdown, Rslib and unbuild do too when they bundle the package (they leave it external when it is one of your `dependencies`).

A tool which sets the `node` condition and not `module` gets the build's UMD `main` module, as `node` matches before `import`, so its bundle has the whole package:

| Tool | What to set |
|------|-------------|
| `bun build --target=bun` or `--target=node` | `--conditions=module` |
| `deno bundle` (its default platform) | `DENO_CONDITIONS=module` in the environment, or `--platform=browser` for a browser bundle |
| esbuild's node platform with your own conditions | Add `module`, eg. `conditions: ["es2015", "module"]`, see [Two Copies in One esbuild Bundle](#two-copies-in-one-esbuild-bundle) |
| `@vercel/ncc` | Nothing, it has no option for the conditions |

A framework's server build which leaves the package external (eg. the Next.js Pages Router, SvelteKit's adapter-node with the package in `dependencies`, React Router, Astro's node adapter, and Nuxt with Nitro's Node presets) doesn't bundle it, so Node loads the UMD module when the server runs. For Nuxt, `nitro: { externals: { inline: ["@nevware21/ts-utils"] } }` in `nuxt.config` bundles it.
