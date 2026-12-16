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
                "import": "./dist/esnext/mod/ts-utils.js",
                "default": "./dist/esnext/main/ts-utils.js"
            },
            "es2022": {
                "module": "./dist/es2022/mod/ts-utils.js",
                "react-native": "./dist/es2022/main/ts-utils.js",
                "node": "./dist/es2022/main/ts-utils.js",
                "import": "./dist/es2022/mod/ts-utils.js",
                "default": "./dist/es2022/main/ts-utils.js"
            },
            "es2020": {
                "module": "./dist/es2020/mod/ts-utils.js",
                "react-native": "./dist/es2020/main/ts-utils.js",
                "node": "./dist/es2020/main/ts-utils.js",
                "import": "./dist/es2020/mod/ts-utils.js",
                "default": "./dist/es2020/main/ts-utils.js"
            },
            "es2015": {
                "module": "./dist/es6/mod/ts-utils.js",
                "react-native": "./dist/es6/main/ts-utils.js",
                "node": "./dist/es6/main/ts-utils.js",
                "import": "./dist/es6/mod/ts-utils.js",
                "default": "./dist/es6/main/ts-utils.js"
            },
            "module": "./dist/es5/mod/ts-utils.js",
            "react-native": "./dist/es5/main/ts-utils.js",
            "node": "./dist/es5/main/ts-utils.js",
            "import": "./dist/es5/mod/ts-utils.js",
            "default": "./dist/es5/main/ts-utils.js"
        },
        "./*": "./*"
    }
}
```

The top-level `esnext`, `esnext:main` and `esnext:module` fields are the ES2015 build (`dist/es6`), while the `esnext` key in `exports` is the ESNext build (`dist/esnext`). They share a name, but the `esnext` main field isn't a condition, and the `esnext` condition selects the ESNext build, not ES2015.

The `"./*"` entry is for the polyfills bundles, which are imported by their path, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html). Importing any other file by its path is not supported. It may work today, but it can stop working in any future release.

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

A bundle which both imports and requires the package (eg. your code imports it and a dependency's CommonJS build requires it) has one copy with esbuild's default conditions, as its `module` condition matches first for both. esbuild only adds `module` from v0.16 and when no conditions are set, so with an earlier version, with your own conditions without `module`, or with the `neutral` platform (which doesn't set it), an import matches `import` (the build's ES module) and a `require()` matches `default` (the build's UMD module), and the bundle has both:

| esbuild config | A bundle which imports and requires the package |
|----------------|-------------------------------------------------|
| The defaults (browser or node platform) | One copy, `dist/es5/mod` |
| The defaults before v0.16 (browser platform) | Two copies, `dist/es5/mod` and `dist/es5/main` |
| `conditions: ["es2015"]` | Two copies, `dist/es6/mod` and `dist/es6/main` |
| `conditions: ["es2015", "module"]` | One copy, `dist/es6/mod` |
| `platform: "node", conditions: ["es2015"]` | One copy, `dist/es6/main` (the UMD module, as `node` matches before `import`) |
| `platform: "neutral"` | Two copies, `dist/es5/mod` and `dist/es5/main` |
| `platform: "neutral", conditions: ["module"]` | One copy, `dist/es5/mod` |

The second copy is the whole UMD module, as esbuild can't tree-shake it, and each copy has its own package-level settings, eg. `setTimeoutOverrides()` and `setDefaultIdleTimeout()` only change the copy which they're called on (the global overrides of `setGlobalTimeoutOverrides()` are shared).

To check a bundle, build it with `metafile: true` (or `--analyze`) and look for both `dist/<build>/mod/ts-utils.js` and `dist/<build>/main/ts-utils.js` of the package in its inputs. To fix it, add `module` to the conditions, eg. `conditions: ["es2015", "module"]`, which also makes the node platform use the ES module, which esbuild can tree-shake.

Without `exports` (eg. v0.20.1) esbuild used the package's `main` field for both an import and a `require()` in the same bundle, so it had one copy, the ES5 CommonJS build, which esbuild can't tree-shake either.

## Two Copies in One Metro Bundle

Metro, the bundler of React Native, reads `exports` from v0.82 and doesn't set `module` either. With React Native's `react-native` condition both an import and a `require()` use the build's `main` module (`dist/es5/main`, or eg. `dist/es2020/main` with the `es2020` condition), so the bundle has one copy. A config without `react-native` (eg. for the web) needs `module`, as without it an import and a `require()` use different files:

| `resolver.unstable_conditionNames` | A bundle which imports and requires the package |
|-------------------------------------|-------------------------------------------------|
| `["react-native"]` (React Native's default) | One copy, `dist/es5/main` |
| `["react-native", "es2020"]` | One copy, `dist/es2020/main` |
| `["react-native", "es2020", "module"]` | One copy, `dist/es2020/mod` |
| `[]` or `["browser"]` (eg. for the web, as Expo's default web config) | Two copies, `dist/es5/mod` and `dist/es5/main` |
| `["browser", "module"]` | One copy, `dist/es5/mod` |

Metro doesn't tree-shake, so each copy is the whole package.

A bundler which does tree-shake (eg. esbuild, Vite or webpack for react-native-web) and is given the `react-native` condition also needs `module`, as `react-native` matches the build's CommonJS `main` module, which it can't tree-shake, so the bundle has the whole package.

## Source Maps

Each source in the package's source maps is the URL of its file in the release's tag on GitHub, eg. `https://raw.githubusercontent.com/nevware21/ts-utils/refs/tags/x.y.z/lib/src/array/forEach.ts`. The source maps which a bundler reads (those of the ES module builds, `dist/<build>/mod`, and of the polyfills bundles which aren't minified) also embed the source text, so webpack's `source-map-loader` and Rollup's `rollup-plugin-sourcemaps` work without any options.

To keep the package smaller, the source maps of these ES2020 and later files only have the URLs, so a debugger loads the source from GitHub when it shows it (the line numbers, eg. in a stack trace, also work without a connection):

- The UMD `main` modules which Node uses (`dist/es2020/main`, `dist/es2022/main` and `dist/esnext/main`). A bundler also uses one when its conditions have neither `module` nor `import`, so keep webpack's default conditions when you add one, eg. `conditionNames: ["es2020", "..."]`
- The `ts-utils` bundles (eg. `bundle/es2020/umd/ts-utils.js` and its `.min.js`), which are for a script tag or an AMD loader
- The minified polyfills bundles (eg. `bundle/es2020/ts-polyfills-utils-es2020.min.js`), which are for a script tag. In a bundle import the one which isn't minified

When a bundler does read one of these, webpack's `source-map-loader` warns for each source which only has a URL.

## Bundlers Which Don't Read `exports`

A bundler which doesn't read `exports` (eg. webpack 4) still uses the main fields, so with `esnext` first in its main fields, eg. `resolve: { mainFields: ["esnext", "browser", "module", "main"] }`, it uses the ES2015 build, and otherwise the ES5 build from the `module` or `main` field. The `esnext` main field changes every package in the bundle that has one, and the ES2020, ES2022 and ESNext builds are only selected by their condition, so such a bundler can't select them.

The ES2015 build doesn't support ES5 runtimes (eg. IE) on its own, also when it is transpiled to ES5, so for an ES5 runtime leave `esnext` out of the main fields, or load the full polyfills bundle before it (it can't install `Object.setPrototypeOf` on IE 9 and 10, so `objSetPrototypeOf` and `createCustomError` still throw a `TypeError` there), see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html).
