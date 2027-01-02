# Unreleased

## Changelog

### Features

### Bug Fixes

- [#747](https://github.com/nevware21/ts-utils/issues/747) `safe()` now returns an object without a prototype, so an `e` or `v` property which a page or another library added to `Object.prototype` is no longer taken for the error or the value of its result. With an `e` a call which succeeded looked like one which threw (`"e" in result`), and with a `v` a call which threw returned the added value, eg. `isWebWorker()` returned `true` in Node
  - The result no longer has the `Object.prototype` methods, so use `"e" in result` or `objHasOwnProperty(result, "e")`, not `result.hasOwnProperty("e")`, which now throws. A comparison which also checks the prototype (eg. Node's `assert.deepStrictEqual`) no longer matches a plain object
  - Each call takes a little longer (~30 ns with Node 22)

# v0.21.5 Jan 1st, 2027

## Changelog

### Bug Fixes

- [#742](https://github.com/nevware21/ts-utils/issues/742) An esbuild bundle for the browser which both imports and requires the package (eg. `@nevware21/ts-async` imports it and a CommonJS dependency requires it) no longer throws, eg. `arrSlice is not a function` (a short name in a minified bundle), when you set your own `conditions` without `module`, `node` or `react-native`, eg. `["es2020"]`, use Wrangler, which does the same, or use esbuild before v0.16. Since v0.21.2 it did unless the `require()` ran first, as esbuild left out the `export *` of `dist/<build>/mod/browser.js`, which the `package.json` in that folder now lists in `sideEffects`
  - A Rolldown or Vite 8 bundle which both imports and requires the package no longer throws either, when you set your own conditions without `module` (for Vite with `browser`), as the package's `package.json` now lists these files in `sideEffects` too. With v0.21.2 to v0.21.4 an import by name threw before Rolldown v1.0.2 (Vite v8.0.14), and with later versions some imports through another file or package which re-exports this one did, eg. an `import * as` of a file with `export * from "@nevware21/ts-utils"` which is used as an object
  - **Known issue:** An esbuild bundle with `splitting: true` which also requires the package can still throw, as with v0.21.4, when a file calls a function of this package while it loads, as esbuild can load the chunks in a different order than the imports ([evanw/esbuild#399](https://github.com/evanw/esbuild/issues/399)). Import from `@nevware21/ts-utils` itself with `module` in the conditions, or make a CommonJS file which requires this package the first import of the file which calls the function, see [One Copy for an Import and a `require()`](./docs/build-selection.md#one-copy-for-an-import-and-a-require)
  - **Known issue:** A Rolldown or Vite 8 bundle which is split into chunks and also requires the package can still throw before Rolldown v1.2.14 (Vite v8.3.5), eg. `init_ts_utils is not defined`, because of bugs which Rolldown has fixed. Most of these also throw with v0.21.4, but with Rolldown v1.0.2 to v1.2.0 and your own conditions without `module` (for Vite with `browser`) some which worked now throw too. Update Rolldown, and with CommonJS output (`format: "cjs"`) also set `strictExecutionOrder: true` in its `output` options. If you can't update, keep `module` in the conditions, import from `@nevware21/ts-utils` itself and don't set this option for CommonJS output, see [One Copy for an Import and a `require()`](./docs/build-selection.md#one-copy-for-an-import-and-a-require)
  - An import through another file which re-exports this package (of another package, or of your application) can still throw in an esbuild, Rolldown or Vite 8 bundle which also requires it, as with v0.21.4 and also with the bundler's default conditions (for a bundle which is split into chunks see the known issues above). Import from `@nevware21/ts-utils` itself, or use `export * from "@nevware21/ts-utils"` in that file, not the names of the exports. If its `package.json` sets `sideEffects` to `false` or to a list, also list every file there which re-exports this package, directly or through another of these files. If you can't change the import or that file, with esbuild and Wrangler make the first import of each entry file a CommonJS file which requires this package (or with esbuild set `ignoreAnnotations: true` or use a plugin which marks the files of that package as having side effects), or set `strictExecutionOrder: true` in the `output` options of Rolldown or Vite 8, see [One Copy for an Import and a `require()`](./docs/build-selection.md#one-copy-for-an-import-and-a-require)
  - Some bundles get larger when you set your own conditions without `module` or use esbuild before v0.16 (with the default conditions of the other bundlers they don't change)
    - With esbuild's `neutral` platform and the `browser` condition an import which nothing uses now adds the package (~53 kB minified with the ES5 build), as one which is used already did
    - In an esbuild, Rolldown or Vite 8 bundle which is split into chunks, an entry or chunk with an import which nothing uses now also loads the code of the package which the rest of the bundle uses, and the whole package when the bundle also requires it. With Rolldown and Vite 8 one which uses an import by name can load more too, when another one uses an `import * as` of the package as an object (~10 kB minified in our tests when the bundle also requires the package)
    - A webpack or Rspack bundle can be larger or smaller, mostly when it also requires the package (up to ~12 kB larger in our tests). A webpack bundle which uses neither its import nor the CommonJS code which requires the package now has the whole package (~53 kB minified with the ES5 build), which webpack left out before
- [#743](https://github.com/nevware21/ts-utils/pull/743) A Vite 6 or 7 build for the browser uses the ES module for an import again when you set your own conditions with `browser` and without `module`, eg. `["es2020", "browser"]`, as the package's `browser` field now also replaces each `dist/<build>/mod/browser.js`
  - Since v0.21.2 it used the UMD module, so an `import("@nevware21/ts-utils")` didn't have the functions (eg. `isString is not a function`) and an import by name added the whole package (~52 kB minified with the ES5 build). A build which also requires the package now has one copy of it, not two
  - A server (SSR) build for Node which bundles the package, and Rolldown's `neutral` platform, still need `module` in the conditions, see [One Copy for an Import and a `require()`](./docs/build-selection.md#one-copy-for-an-import-and-a-require)

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.21.4...0.21.5)

# v0.21.4 Dec 28th, 2026

## Changelog

### Features

- [#740](https://github.com/nevware21/ts-utils/pull/740) `getProcess()` returns the (cached) global `process`, or `null` when there isn't one, and all functions which return a cached global can now refresh it
  - When a global was replaced, pass `false` as the optional `useCached` argument to look it up again and replace the cached one, eg. `getProcess(false)`, see the [known issue](./docs/usage-guide.md#known-issue-when-the-global-process-is-replaced)
  - `getWindow`, `getDocument`, `getNavigator`, `getHistory`, `getPerformance`, `getQueueMicrotask`, `getProcessNextTick`, `getIdleCallback`, `getCancelIdleCallback`, `getSymbol`, `isNode` and `isWebWorker` now have this argument like `getGlobal`
  - After `getProcess(false)` call `isNode(false)` and then `getProcessNextTick(false)`, as each uses the cached results of those before it

### Bug Fixes

- [#738](https://github.com/nevware21/ts-utils/issues/738) A global value which is read while `setBypassLazyCache(true)` is on (which is only for testing, eg. with fake timers, and should never be used in production) is no longer kept once the bypass is turned off, when the value which was cached before it is used again (or it is read again when there wasn't one). Since v0.10.5 (`getPerformance`, the `Symbol` functions and the idle callback functions since v0.11.2) it stayed cached, so after a test with Sinon fake timers `scheduleMicrotask` (and in a browser `scheduleIdleCallback`) kept using the function of the clock which was restored, and later callbacks never ran. This applies to `getGlobal`, `getWindow`, `getDocument`, `getNavigator`, `getHistory`, `getPerformance`, `getQueueMicrotask`, `getProcessNextTick`, `getIdleCallback`, `getCancelIdleCallback`, `isNode`, `isWebWorker`, the `Symbol` functions (eg. `getSymbol` and `symbolFor`), and the `process.nextTick` and `Promise` which `scheduleNextTick` and `scheduleMicrotask` use. While the bypass is on `scheduleNextTick` also uses the current `queueMicrotask` on a runtime without `process.nextTick` (eg. a browser), where it kept the one of its first call. Without the bypass the same values are returned and cached (except that `isNode`, `getProcessNextTick` and `scheduleNextTick` now share one cached lookup of the global `process`, so one which is replaced after the first of them was called isn't used until it is refreshed (which `scheduleNextTick` can't be after its first call), see the [known issue](./docs/usage-guide.md#known-issue-when-the-global-process-is-replaced), and that a missing `Promise` is now cached like the other values, so one which is added after the first fallback of `scheduleNextTick` or `scheduleMicrotask` looked for it isn't used), and while it is on a read no longer creates a cached value which is never used. When reading `process.nextTick` or the global `Promise` (or its `resolve`) throws, `scheduleNextTick` (and for `Promise` also `scheduleMicrotask`) now falls back as it does without it, where it threw, and like a missing one a `process.nextTick` which couldn't be read isn't read again. `getGlobal`, `getPerformance` and `getSymbol` are now constants like `getNavigator` (created by the same internal function), and are called in the same way. The queues which `scheduleNextTick` and `scheduleMicrotask` use as a fallback also work when `Object.prototype` has a property named `f`, `h`, `k`, `r`, `0` or `1` (except a read only `h`, `0` or `1`), where they threw or never called the callback. The full minified bundles are 110 to 177 bytes smaller (57 to 84 bytes gzipped), including the added `getProcess`, and the ES5, ES2015 and ES2020 polyfills bundles 16 to 49 bytes larger. With esbuild an import of a single function is up to 99 bytes smaller (up to 40 bytes gzipped), except a few which are larger (`getGlobal` by up to 64 bytes, `getInst` by up to 49 and `scheduleMicrotask` by up to 22), and Parcel's bundles of a few functions are about 320 bytes larger (110 bytes gzipped)
- [#740](https://github.com/nevware21/ts-utils/pull/740) `safe()` now accepts any function in a project with TypeScript's `strict` option, where one with a typed parameter (eg. `safe((value: string) => JSON.parse(value), ["{}"])` or `safe(getGlobal)`) didn't compile

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.21.3...0.21.4)

# v0.21.3 Dec 24th, 2026

## Changelog

### Bug Fixes

- [#730](https://github.com/nevware21/ts-utils/issues/730) jsDelivr serves the UMD build for the package's default URL (`https://cdn.jsdelivr.net/npm/@nevware21/ts-utils`) again, as `package.json` has a `jsdelivr` field. In v0.21.2 it served the CommonJS file of the new `browser` condition, so a script tag failed with `module is not defined`. unpkg, URLs with a file path, bundlers and Node were not affected
- [#732](https://github.com/nevware21/ts-utils/issues/732) The minified ES2015 bundles (`bundle/es6/ts-polyfills-utils-es2015.min.js` and the `umd` and `iife` `ts-utils.min.js`) no longer have a `for` loop whose `let` variable has the name of a parameter or variable of its function, which Safari 10 rejects with `SyntaxError: Cannot declare a let variable twice` (a [WebKit bug](https://bugs.webkit.org/show_bug.cgi?id=171041)), so nothing in the file would run. The sizes are the same. The ES5 bundles and the files which aren't minified were not affected. `npm run bundle-check` now checks the ES2015 files for this
- [#733](https://github.com/nevware21/ts-utils/issues/733) The package loads when a page or another library has added a `get`, `set`, `value` or `writable` property to `Object.prototype`, where it threw `TypeError: Invalid property descriptor` (the ES5 build and its polyfills bundle with any of them, the later builds with `value` or `writable`). `getLazy`, `getWritableLazy`, `getDeferred`, `getWritableDeferred`, `createCachedValue`, `createEnum` and the other map functions, the `safeGet` versions of the lazy and deferred functions and the timers also work with one of them, and an added `writable`, `enumerable` or `configurable` no longer changes the properties which they define. On an ES5 runtime (eg. IE) an added `get` also no longer makes the string polyfills take every object for a regular expression, eg. `polyStrIncludes("a,b", ["a", "b"])` threw. `polyGetKnownSymbol` (which `getKnownSymbol` uses on a runtime without `Symbol`) also no longer uses a `w` property added to `Object.prototype`, where a string made it throw and an object could replace the symbols. Creating one of these values and reading it for the first time takes a little longer (~0.2 to 0.7 µs with Node 22, and ~0.3 µs for each property of an enum or map), reading a cached value doesn't. The full bundles are a little smaller minified (eg. the ES5 bundle by 289 bytes), but a small import which uses one of these values is up to ~100 bytes larger minified and gzipped, eg. `getWindow` by 86 bytes and `scheduleTimeout` by 97 with the ES5 build

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.21.2...0.21.3)

# v0.21.2 Dec 22nd, 2026

## Upgrading from v0.21.1

### Breaking and behaviour changes

- **Breaking changes:**
  - The ES2015 and later builds (the `esnext` main field and the `es2015`, `es2020`, `es2022` and `esnext` conditions, and the script bundles in `bundle/es6`, `bundle/es2020` and `bundle/es2022`) no longer export the polyfill functions (the 27 `poly*` exports, eg. `polyArrFrom`). The types still declare them (every build has the same types), so an import of one compiles, but with one of these builds it fails when it is bundled or loaded. The ES5 build (the main entry points) still exports them, and the polyfills bundles still install them
- **Behaviour changes:**
  - Each ES module folder (`dist/<build>/mod`) has a `package.json` with `"type": "module"` (the fix for Jest below), so a tool which reads the nearest `package.json` of a file now treats the build's ES module as a file of an ES module package:
    - webpack and Rspack treat it as `javascript/esm` (was `javascript/auto`). webpack's bundles are the same with its own settings (a build which treats the two types differently, eg. Next.js's webpack build, can differ by a few bytes) and Rspack's a little smaller, and `license-webpack-plugin` then leaves the package out of its license file with webpack's production settings, as it does a package with `"type": "module"`. A rule `{ test: /@nevware21[\\/]ts-utils[\\/]dist[\\/].*\.js$/, type: "javascript/auto" }` lists it again
    - Vitest 1 and 2 now load it with Node, where they inlined it before, so `vi.spyOn()` on a namespace import of the package throws `Cannot redefine property`. `test: { server: { deps: { inline: ["@nevware21/ts-utils"] } } }` in the Vitest config inlines it again. Vitest 3 and later load the UMD module and are not affected
    - Nuxt's server build with Nitro's Node presets (eg. `node-server`, the default) now leaves the package external, as it did with v0.20.1, so Node loads the UMD module at run time where the server bundle had the tree-shaken ES module. `nitro: { externals: { inline: ["@nevware21/ts-utils"] } }` in `nuxt.config` bundles it again
  - Jest 30's ES module mode with a browser environment and Metro for the web now use the UMD module for an import (was the ES module), the one which a `require()` uses

### Known dependent projects

`@nevware21/chromacon` and ApplicationInsights-JS check the size of their bundles, so they need to raise some of their limits when they update to this release. `@nevware21/ts-async`, `@nevware21/ts-debug`, `@nevware21/tripwire`, `@nevware21/watchable`, `@nevware21/ts-preproc`, `@nevware21/rollup-pre-proc`, the nevware21 grunt plugins, `@microsoft/dynamicproto-js`, `@microsoft/applicationinsights-react-js`, `@microsoft/applicationinsights-react-native` and `@microsoft/applicationinsights-angularplugin-js` need no changes.

## Changelog

### Bug Fixes

- [#720](https://github.com/nevware21/ts-utils/issues/720) An import and a `require()` of the same installed version use one copy of the package by default in the tools which set the `browser` condition and not `module`, as `exports` has a `browser` condition: Jest's ES module mode with a browser environment (eg. `jest-environment-jsdom`), Metro for the web, Wrangler, `deno bundle --platform=browser` and esbuild with its own conditions had two copies. esbuild still tree-shakes an import, with the new `browser` field. Jest 29 can import the package in this mode (it failed with `SyntaxError: Unexpected token 'export'`), as each ES module folder (`dist/<build>/mod`) has a `package.json` with `"type": "module"` (and `"sideEffects": false` and the package's version). See [One Copy for an Import and a `require()`](https://nevware21.github.io/ts-utils/build-selection.html#one-copy-for-an-import-and-a-require)
- [#724](https://github.com/nevware21/ts-utils/issues/724) Functions annotated with `#__NO_SIDE_EFFECTS__` give the right result in a Rollup 4.9.2+ (with `@rollup/plugin-node-resolve`) or Vite 5 to 7 bundle, also from a library marked `"sideEffects": false` or a lazily loaded module, and `getPerformance` and `hasPerformance` also with Rollup 3.30 to 4.30. A call whose result was only tested could be replaced with a wrong value, eg. `encodeAsBase64Url(value)` was always `""`. `isIterable` and some array functions (eg. `arrUnique`) are also right in a Rollup 4.19+ bundle which passes a known `null` or `undefined` to `isStrictNullOrUndefined` or a function which calls it (eg. `objPickBy`). `npm run size-check` now checks the annotated functions for this

### Performance Improvements

- `arrMap`, `arrFilter`, `arrEvery`, `arrSome`, `arrReduce`, `arrFind`, `arrFindIndex`, `arrFindLast`, `arrFindLastIndex` and `arrFlatMap` call the value's own function as a method of the value (a value without one, eg. an array-like, still uses the `Array.prototype` function), which the runtime can optimize together with the callback, so they are as fast as the native call, eg. on Node 22 with 16 values `arrMap` takes ~29 ns (was ~125 ns), `arrFilter` ~30 ns (was ~131 ns), `arrEvery` ~7 ns (was ~103 ns) and `arrReduce` ~11 ns (was ~111 ns). The full ES5 build is ~0.2 kb larger (minified). When the value's own function isn't a function, the message of the `TypeError` is the runtime's message for that call (eg. `theArray.map is not a function`)
- `getDeferred` and `getWritableDeferred` are a little smaller (9 bytes minified with the ES5 build, 16 with the later builds), and so is a bundle which uses them, eg. one which imports `getGlobal`, `getLazy` or `safeGetDeferred`. A `getDeferred` value which is frozen or sealed before its first read still throws on each read, and now calls the callback again each time, as a `getWritableDeferred` value does
- The ES2015 and later builds are smaller without the polyfill exports, eg. minified with esbuild the full ES2015 build is 41.9 kb (was 43.55 kb), ES2020 38.32 kb (was 40.91 kb), ES2022 37.53 kb (was 40.84 kb) and ESNext 37.07 kb (was 40.8 kb)

### Repository Improvements

- A new check (`npm run bundlers-treeshake-check`) bundles an import of the packed package with webpack, Rspack, Rollup, Rolldown, Vite, esbuild and Parcel, for each build which the bundler can select, and checks that the bundler selects the build's ES module, that the bundle is tree-shaken, runs, gives the dist module's results and has one copy of the package when it both imports and requires it, and that webpack shares the package with its version as a Module Federation shared module. The new [Bundle Sizes by Bundler](https://nevware21.github.io/ts-utils/bundler-sizes.html) page has the sizes

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.21.1...0.21.2)

# v0.21.1 Dec 16th, 2026

## Changelog

### Bug Fixes

- [#711](https://github.com/nevware21/ts-utils/issues/711) `arrEvery` narrows the array only for a type guard `callbackFn` (to its type, like the native `every`) and returns `boolean` for any other, so an array is no longer `never` where it returns `false`, and an array like object or a `readonly` array is no longer typed as a writable array where it returns `true`

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.21.0...0.21.1)

# v0.21.0 Dec 15th, 2026

## Upgrading from v0.20.1

### Breaking and behaviour changes

The main entry points (the `main` and `module` fields, and the `exports` without a build condition) still use the ES5 build. The type changes can cause new compile errors in any TypeScript project, the other changes only affect the projects which they describe (the entries under Changelog have the details):

- **Type changes** (compile errors only, the functions return the same values):
  - `arrFind`, `arrFindLast` and `arrAt` can return `undefined` (with `strictNullChecks`), so check the result before using it
  - `arrFilter`, `arrFind` and `arrFindLast` return the type which a type guard callback narrows to, so give a variable which is later assigned an unfiltered array its type, eg. `let names: (string | null)[] = arrFilter(values, isName)`. For a value of type `any` pass the element type, eg. `arrFilter<Row>(value, ...)`
  - `arrReduce` without an initial value returns the element type, so a callback which returns another type needs both type arguments, eg. `const total: number = arrReduce<string, number>(values, callback)`
  - `arrFlatten` returns the type of the flattened elements (was `any[]`). With a depth which isn't a number literal (eg. `Infinity`) pass the element type, eg. `arrFlatten<number>(values, Infinity)`
  - `isObject` narrows the type, so assigning `value[key]` where `value` is a type parameter needs a type assertion, eg. `(value as T)[key] = newValue`. As it returns `false` for a function, a value of a function type is `never` where it returns `true`
  - `objFreeze` returns a `Readonly<T>` (except for a function or an array), so assigning a property of the result is an error. Where the result isn't assignable to the original type (a class with private members, a union of an array and an object, or before TypeScript v4.3 eg. a `Map`, `Set`, `Date` or `Promise`) use the value which was passed, as it is the same object
  - Code which calls a callback of the `ArrMapCallbackFn`, `ArrFlatMapCallbackFn` or `ArrFromMapFn` type itself must pass every argument, the index and (except for `ArrFromMapFn`) the array, eg. `callback(value, idx, values)`
- **Breaking changes:**
  - The ES2015 build (the `esnext` fields, `dist/es6` and `bundle/es6`) leaves out the polyfills of the ES2015 functions, so it no longer supports ES5 runtimes (eg. IE), also when it is transpiled to ES5. For these use the ES5 build (eg. remove `esnext` from the main fields), or load the polyfills bundle (`bundle/es5/ts-polyfills-utils.js`) first
  - Importing a file of the package by its path (eg. from `dist`) is not supported, except for the polyfills bundles, so import the package by its name. It may still work (only with the file's extension), but it can stop working in any future release
- **Behaviour changes:**
  - A bundler which reads `exports` (eg. Vite, webpack 5, esbuild and Rollup) ignores the main fields for this package, so a config with `esnext` first in its main fields now bundles the (larger) ES5 build unless it adds the `es2015` condition, see [How a Bundler Selects a Build](https://nevware21.github.io/ts-utils/build-selection.html)
  - A project which already sets one of the new conditions now uses that build, eg. the Angular CLI's esbuild builder uses the ES2020 build
  - esbuild bundles the ES5 module build for a `require()` and for its `node` platform (was the CommonJS build). Include `module` when you set your own conditions or use esbuild before v0.16, otherwise a bundle which both imports and requires the package has two copies, see [Two Copies in One esbuild Bundle](https://nevware21.github.io/ts-utils/build-selection.html#two-copies-in-one-esbuild-bundle)
  - Metro (React Native) still uses the ES5 CommonJS build, from the new `react-native` condition (or the CommonJS build of another build's condition). Include `module` when you build for the web, for the same reason, and when you give another bundler `react-native` (eg. for react-native-web), as it can't tree-shake the CommonJS build, see [Two Copies in One Metro Bundle](https://nevware21.github.io/ts-utils/build-selection.html#two-copies-in-one-metro-bundle)
  - The polyfills bundle installs more functions on a runtime without them (eg. IE, see Features), so code which checks for one of these finds the polyfill
  - The array and string helpers read the native function when they are called (was when ts-utils was loaded), so they also use a function which a library replaces later (eg. Prototype.js's `Array.prototype.map`, which only supports an array, not an array-like value such as `arguments`)

### Known dependent projects

The ES2015 Rollup bundles of these projects list `esnext` first in their main fields, so with this release they use the (larger) ES5 build. Add the `es2015` condition to the `nodeResolve()` options of only these bundles to keep the ES2015 build, as the same function also builds the ES5 bundles, eg. `exportConditions: mainFields.indexOf("esnext") !== -1 ? ["es2015"] : []`. A later condition is only safe when every target runtime has the functions of that version (chromacon's supported browsers, eg. Chrome 58, don't):

- `@nevware21/chromacon` with its themes (its next release): `core/rollup.config.js` and the `rollup.config.js` of each theme (`themes/all`, `html`, `markdown`, `palette`, `phosphor` and `plain`)
- `@nevware21/ts-debug`: `dbg/rollup.config.js` and `providers/rollup.config.js`

`@nevware21/ts-async`, `@nevware21/watchable`, `@nevware21/ts-preproc`, `@nevware21/rollup-pre-proc`, `@nevware21/tripwire`, the nevware21 grunt plugins, ApplicationInsights-JS, `@microsoft/applicationinsights-react-js` and `@microsoft/dynamicproto-js` need no config changes. `@nevware21/chromacon` and ApplicationInsights-JS need to raise their bundle size limits, as a bundle which uses several string or array helpers is larger (see Performance Improvements).

## Changelog

### Features

- ES2020, ES2022 and ESNext builds (`dist/es2020`, `dist/es2022` and `dist/esnext`) and an `exports` map, so a bundler or Node can select a build with the `es2015`, `es2020`, `es2022` or `esnext` condition, eg. `nodeResolve({ exportConditions: ["es2020"] })`. With more than one the latest build is used, and without one the ES5 build, see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils#using-the-es2015-and-later-builds)
  - Each leaves out the polyfills of the functions which its version and the versions before it added, eg. 57 commonly used helpers are ~15 kb with the ES5 build, ~12.5 kb with ES2015, ~8 kb with ES2020 and ~6.9 kb with ES2022 and ESNext (minified with esbuild). On a runtime without the native function these helpers (and those which use them) throw a `TypeError`, except `getKnownSymbol` and `newSymbol`, which return `undefined` and `null`, see [Leaving Out the Polyfills](https://github.com/nevware21/ts-utils#leaving-out-the-polyfills)
  - The ES2020 and ES2022 builds also have UMD and IIFE bundles for a script tag, with a minified copy of each (eg. `bundle/es2020/umd/ts-utils.min.js`, ~46 kb)
  - The ESNext build is the latest version which this library supports, so a later release can leave out more polyfills from it
  - **Breaking change:** the ES2015 build also leaves out its polyfills, so it no longer supports ES5 runtimes (see above)
  - The source maps have the URL of each source in the release's tag on GitHub. Those of the new builds' `main` modules, `ts-utils` bundles and minified polyfills bundles don't embed the source text, to keep the package smaller (it is ~32 MiB installed, was ~19 MiB), see [Source Maps](https://nevware21.github.io/ts-utils/build-selection.html#source-maps)
- Polyfills bundles for a runtime of a later ES version (`bundle/es6/ts-polyfills-utils-es2015.js`, `bundle/es2020/ts-polyfills-utils-es2020.js` and `bundle/es2022/ts-polyfills-utils-es2022.js`), which only install the functions that later versions added, so they are ~9.9 kb, ~5 kb and ~2.7 kb minified (the full bundle is ~14 kb). A later build works on an older runtime when the bundle for that runtime is loaded first, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html)
- A polyfills loader (`bundle/es5/ts-polyfills-utils-loader.js`, ~2 kb minified), a script for a page which loads the polyfills bundle that the browser needs (or none), from its own location (eg. your site or a CDN) or the folder in its `data-base-path` attribute, see [With the Loader](https://nevware21.github.io/ts-utils/polyfills.html#with-the-loader)
- The full polyfills bundle installs every function whose polyfill the later builds leave out, so it also installs `Array.prototype.keys`, `Number.isInteger`, `Math.trunc`, `String.prototype.repeat` and `Object.setPrototypeOf` (except on IE 9 and 10, which can't change an object's prototype). On a runtime without `Symbol` it registers its `Symbol` polyfill for the later builds, without installing a global `Symbol`. It is ~1.8 kb larger (minified)
- `STOP_ITERATION` (-1), the value which an `arrForEach`, `iterForOf`, `objForEachKey`, `objForEachKeySafe`, `forEachOwnKey` or `forEachOwnKeySafe` callback returns to stop the iteration
- `ArrFlatten`, the type of the elements of an array which is flattened to a depth, eg. `ArrFlatten<number[][], 1>` is `number`, like the native `FlatArray` type (which needs an ES2019 lib)

### Bug Fixes

- The published types of `arrFind`, `arrFindLast` and `arrAt` include `undefined`, which was dropped from the generated typings
- `arrFilter`, `arrFind` and `arrFindLast` return the narrowed type for a type guard callback, eg. `arrFilter(values, (v): v is string => v !== null)` is a `string[]` (was `T[] | E[]`), and the element type for any other callback
- `arrReduce` has the same signatures as the native `reduce()`, so the accumulator has the type of the initial value, eg. `arrReduce(rows, (sum, row) => sum + row.amount, 0)` is a `number` (was a compile error)
- `arrFlatten` returns the type of the flattened elements, eg. a `Line[]` for a `Line[][]` (was `any[]`), and `arrReverse` the type of the array (was `WritableArrayLike<T>`)
- `isObject` narrows the type, eg. `unknown` to `object` and `Row | string` to `Row`, and keeps the other types (including functions) when it returns `false`
- `isDefined` infers the type from the value, so `isDefined(value)` removes `undefined` without having to specify the type
- `objFreeze` returns a `Readonly<T>` like the native `Object.freeze()`, while a function and an array (or tuple) keep their own type, so a frozen array can still be passed where an array is expected
- The `arrMap`, `arrFlatMap`, `arrFrom` and `iterForOf` callback types declare their arguments as always passed (the index, array, count and iterator were optional), so a callback can use them without a check, or still leave them out
- `arrForEach`, `iterForOf`, `objForEachKey`, `objForEachKeySafe`, `forEachOwnKey` and `forEachOwnKeySafe` accept a callback which returns any value (was only no value or a number), which is ignored unless it is `STOP_ITERATION` (-1). So TypeScript no longer reports an `async` callback as an error
- The delay of `scheduleTimeout`, `scheduleTimeoutWith`, `createTimeout`, `createTimeoutWith` and `scheduleInterval`, and the begin index of `strSlice`, are optional, like the native functions
- `polyArrKeys` and `polyStrMatchAll` return an iterator like the native one: it inherits from `%IteratorPrototype%`, has no own properties (one which isn't enumerable without `WeakMap`, eg. IE 9 and 10), `Object.prototype.toString` returns eg. `[object Array Iterator]`, and its `next()` throws a `TypeError` for any other value
- The results of every iterator which this library creates have their `value` before their `done`, like the native results (eg. for `JSON.stringify()`)
- Every copy of this version or later uses the same well-known symbols of the `Symbol` polyfill (each copy had its own), so on a runtime without `Symbol` an iterable which one copy creates is iterable to the others

### Performance Improvements

- The string helpers (eg. `strTrim`, `strIndexOf` and `strStartsWith`) are each their own function, rather than sharing a wrapper which the runtime can't optimize when a program uses several of them, eg. on Node 22 a call then takes ~12-25 ns (was ~70-85 ns)
  - A bundle with several of them is larger (~1.2 kb with all of them), while a bundle with one is smaller, eg. `strTrim` on its own is ~0.31 kb (was ~0.35 kb)
  - The function which a helper calls (the `String.prototype` one, or an object's own) is passed every argument of the helper, eg. `strIndexOf(value, "a")` calls `value.indexOf("a", undefined)`, except `strLastIndexOf`, which only passes the position when it isn't `undefined`. For a string the `String.prototype` function is read when the helper is called (was when ts-utils was loaded), and the `length` of a helper is its number of parameters (was 0)
- The array helpers which wrap a native function (eg. `arrMap`, `arrIndexOf` and `arrSlice`) and `objPropertyIsEnumerable` are also each their own function, eg. on Node 22 with an array of 8 numbers `arrIndexOf` takes ~17 ns (was ~26 ns), `arrSlice` ~25 ns (was ~35 ns), `arrMap` ~79 ns (was ~86 ns) and `arrAt` ~8 ns (was ~48 ns)
  - A bundle with several of them is larger (~1 kb with all of them), while a bundle with one is smaller, eg. `arrMap` on its own is ~0.24 kb (was ~0.35 kb)
  - The function which a helper calls (the `Array.prototype` one, or a value's own) is passed every argument of the helper, eg. `arrMap(value, callback)` calls `value.map(callback, undefined)`, except `arrSlice`, `arrReduce`, `arrLastIndexOf` and `arrConcat`, which still only pass the arguments that they were given. For a value without its own function the `Array.prototype` function is read when the helper is called (was when ts-utils was loaded), and the `length` of the other helpers is their number of parameters (was 0)

### Repository Improvements

- New guides for [How a Bundler Selects a Build](https://nevware21.github.io/ts-utils/build-selection.html) and [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html). The README describes the builds, the runtimes which each needs and the polyfills which each leaves out, and compares the four `undefined` and `null` helpers
- The `isUndefined` and `isNullOrUndefined` documentation states that the string `"undefined"` counts as undefined and that they don't narrow the type
- The usage guide recommends `>= 0.21.0 < 2.x`, and its example no longer imports `isNull`, which doesn't exist
- The build processes the source with `@nevware21/ts-preproc` for each build (`preproc.json` defines its `ES_VERSION`), so a polyfill inside `//#if ES_VERSION < yyyy` is left out of a build for that version or a later one. If a build is stopped (eg. with Ctrl+C), `npm run preproc-restore` restores the source
- The Node tests which import the package by its name use the repo's build (was the version in `node_modules`), so run `npm run build` before them
- The root `package.json` no longer has the entry points, as only `lib/package.json` is published
- The tree-shaking check also checks which polyfills each build leaves out, and the TypeScript version check the new types
- The bundle runtime check also runs each build, polyfills bundle and loader on a runtime of its ES version (and without `Symbol`), and checks the `package.json` fields, how Node, Rollup, esbuild and TypeScript resolve the `exports` map, and the source maps
- The size limits are raised: `es5-full` 46 kb (was 43.5 kb), `es6-full` 43.75 kb (was 42 kb), `es5-full-brotli` 16.5 kb (was 16 kb), `es6-full-brotli` 16 kb (was 15.75 kb), `es5-zip` 18 kb (was 17.5 kb), `es6-zip` 17.5 kb (was 17.25 kb), `es5-poly` 15.25 kb (was 13.75 kb), `es5-min-full` 49 KiB (was 47 KiB), `es6-min-full` 47.25 KiB (was 46 KiB), `es5-min-zip` 19.25 KiB (was 18.75 KiB), `es6-min-zip` 19 KiB (was 18.75 KiB) and `es5-min-poly` 14 KiB (was 12.5 KiB). The new builds, polyfills bundles and loader have their own limits

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.20.1...0.21.0)

# v0.20.1 Dec 2nd, 2026

This section is a summary, with each issue and pull request listed once. The examples, edge cases and timings of every change are in the [CHANGELOG of the 0.20.1 release](https://github.com/nevware21/ts-utils/blob/0.20.1/CHANGELOG.md#v0201-dec-2nd-2026).

## Upgrading from v0.16.0

### The focus of this release

- **Performance:** the commonly used functions are faster, eg. `fnCall()` is ~1.8-30x faster per call, the helpers which wrap a native function (eg. `strIndexOf()` and `arrMap()`) ~23-51% and the case helpers (eg. `strCamelCase()`) ~1.3-2.4x, `iterUnion()` of 10,000 + 10,000 values takes ~0.93ms (v0.16.0 ~87ms), and `objDeepCopy()` and `objCopyProps()` no longer slow down quadratically as the number of objects grows (where the runtime has a `Map`)
- **Matching the native implementations:** the edge cases where a function or polyfill returned a different result, threw a different error (or none), or read its arguments or an iterator differently from the native function are fixed
- **Bundle size:** the faster code paths, the native behaviour and the hardening against prototype pollution need more code, so the bundles are larger than v0.16.0, eg. `es5-full` is 42.8 kb (v0.16.0 37.02 kb), `es5-zip` 17.13 kb (13.85 kb) and `es5-poly` 13.17 kb (11.65 kb). A bundle which only uses some of the functions grows less, and some single imports are smaller, see [Bundle Size Optimization](https://nevware21.github.io/ts-utils/size-optimization.html)

### Breaking and behaviour changes

Most of these changes make a function work as documented, or like the native function, and can change the result of existing code:

- **Breaking changes:**
  - A callback which passes `dumpObj` a third argument which isn't a number (eg. `arr.map(dumpObj)`) no longer compiles in TypeScript, as `dumpObj` has a new `maxLength` argument, so use a function instead, eg. `arr.map((value) => dumpObj(value))`
  - `isAsyncIterable` narrows to the new `IAsyncIterable`, which TypeScript before v4.3 sees as `any`, and calling a function narrowed by `isAsyncGenerator` returns `any`
  - `arrSlice` is declared as returning the type of the value, eg. a `string` for a string (was `string[]`)
  - `fnCall`, `fnApply` and `fnBind` are declared as `const`s (were functions), so a declaration merged with one of them no longer compiles
  - The library needs the `Function.prototype.bind` of ES5 when it is loaded, so on a runtime without it (eg. Safari 5.1 or PhantomJS 1.x) it throws a `TypeError` unless a `bind` polyfill is loaded first (v0.16.0 loaded, and only a `fnBind` call threw). The polyfills bundle doesn't polyfill `bind`
  - The ES3 fallbacks are removed from the main bundle (ES5 is the supported baseline), so `objCreate`, `objIsFrozen`, `objIsSealed`, `objIsExtensible`, `strTrim`, `utcNow`, `objEntries` and `objValues` throw a `TypeError` on a runtime without the native ES5 functions (eg. IE 8) unless the polyfills bundle, or your own polyfills (eg. for `Object.create` and `Date.now`, which the polyfills bundle doesn't install), are loaded first. `polyObjKeys`, `polyIsArray`, `polyStrTrim` and `polyUtcNow` are deprecated
- **Behaviour changes:**
  - Prototype protection: once a polyfill's class is the global, `objExtend`, `objDefaults`, `objCopyProps`, `deepExtend`, `objMergeIf`, `setValueByKey` and `setValueByIter` no longer change its prototype (use `objDefine` or `objDefineProps`), `setValueByKey` and `setValueByIter` add an own object rather than following a path into an inherited function (eg. the method of a class instance), and the `objDefine` helpers only use an own lazy value (`l`)
  - Objects: `objForEachKey`, `forEachOwnKey` and the helpers which use them (eg. `objExtend`, `objDeepCopy` and `objPick`) skip a property whose getter throws (they threw), `objExtend` and `deepExtend` keep the target's own objects (rather than replacing them with deep copies), `objDefineProps` throws a `TypeError` for a `null` or `undefined` map on every runtime and defines a `__proto__` key of its map as an own property, `setValueByIter` uses each key like a property access (eg. a number, an empty string, or a symbol as the last key), and `isPlainObject` is `false` for a window of another origin
  - Strings: the case helpers split some words differently and keep non-ASCII letters, `encodeAsHex`, `encodeAsBase64` and `encodeAsBase64Url` encode text with characters above `U+00FF` as UTF-8 after a marker (which the decode functions decode), `decodeBase64` and `decodeBase64Url` return a value which isn't valid Base64 as-is, `strSymSplit` calls `String.prototype.split` rather than a value's own `split`, `strRight` returns `""` for a `NaN` count, and the `source` of a `makeGlobRegex` regular expression is different
  - Arrays: `arrUnique` and `arrUnion` keep equal but distinct objects, `arrIntersection` and `arrDifference` compare the characters of a string, they and `iterUnion`, `iterIntersection` and `iterDifference` use the runtime's `Set` rather than calling `includes()`, `arrDropWhile`, `arrDrop`, `arrTake`, `arrRotate` and `arrShuffle` return an `Array` for a string or a typed array, `readArgs` returns a new array for a value with a `length`, `arrFlatten` skips the holes of a nested array and truncates a fractional depth, and `arrAppend` appends the string `"undefined"` like any other string
  - Iterators: `iterForOf` works like `for...of` (it uses an iterable's iterator even when the iterable has a `next()`, closes the iterator with `return()` when the iteration stops early, and throws a `TypeError` for a result or `return` which isn't valid), the `iter*` helpers use an iterable's iterator (so a string is read by its code points) and throw a `TypeError` for a `next()` or `return()` call from their callback, and on a runtime without `Symbol.iterator` (eg. IE) `iterForOf` and the helpers which use it process an array by its indexes (previously nothing was processed)
  - Functions: `fnCall`, `fnApply` and `fnBind` are bound functions (their `name` is `"bound call"` and `length` `1`), `arrSlice` is a `const` (`name` `""`, `length` `0`), the helpers which wrap a native function (eg. `strIndexOf`) have a `length` of `0`, and `mathToInt` converts a value between -1 and 0 (eg. `-0.5`) to `0` (was `-0`)
  - Callbacks: `arrForEach`, `arrGroupBy`, `arrPartition`, `arrTakeWhile`, `objForEachKey`, `forEachOwnKey` (and their `Safe` variants), the `objDeepCopy` handlers and `safe` call the function with the intrinsic `call` or `apply`, so a function's own `call` or `apply` property isn't used, and a callback which isn't a function (eg. an object with a `call` method, which was called) throws a `TypeError`. The functions which call their callback during the call (eg. `iterSome`, `arrGroupBy` and `safeGet`) are no longer annotated as having no side effects, so a bundler no longer removes a call whose result is unused
  - Timers: a fallback microtask which cancels or refreshes a timeout or an interval stops that call of its callback, the fallback queue also runs before a `scheduleInterval` callback (so `setInterval` is called with a wrapper of the callback), once a callback is in a fallback queue `scheduleMicrotask` and `scheduleNextTick` no longer throw when its run can't be requested, the `Promise` fallback's callbacks are run with a timeout when `Promise.resolve()` throws (they were run synchronously), and the timer-backed queue uses the current `setTimeout` (eg. a fake clock which is installed later)
  - Polyfills (only on a runtime without the native function, eg. IE, with the polyfills bundle, or for a direct call of a `poly` function): they throw a `TypeError` and convert their values like the native functions, the `polyArrFind` functions call their callback with an `undefined` `this`, `arrFrom` no longer reads an iterator which isn't iterable (use `iterToArray`), `objFromEntries` throws for a value which isn't iterable or an entry which isn't an object, and `require()` of a polyfills bundle returns its exports

### Known dependent projects

`@nevware21/ts-async`, `@nevware21/chromacon` and ApplicationInsights-JS check the size of their bundles, so they need to raise their limits when they update to this release. ApplicationInsights-JS also needs to change the 1DS post channel test "appendPayload reports serialization errors and drops only the failed event", which uses a field whose getter throws as the bad value: `objForEachKey` now skips that field, so use one whose `toJSON()` throws. `@nevware21/tripwire`, `@nevware21/ts-debug`, `@nevware21/ts-build-tools`, the nevware21 grunt plugins and `@microsoft/dynamicproto-js` need no changes.

## Changelog

Most of these changes are from the pre-release correctness and hardening pull requests [#642](https://github.com/nevware21/ts-utils/pull/642), [#646](https://github.com/nevware21/ts-utils/pull/646) and [#647](https://github.com/nevware21/ts-utils/pull/647) and those which followed them, so the entries are grouped by what they change, and an entry only has a link where one issue or pull request covers it.

### Features

- [#592](https://github.com/nevware21/ts-utils/pull/592) `arrIndexOfSubset()` and `arrLastIndexOfSubset()` find the first / last index at which an array of values matches contiguously within another, also when the leading value repeats (eg. matching one stack trace against another). The elements are compared with `===`, and a subset which runs off the end of the array matches the available elements
- `isNativeFn(value, name?)` checks whether a value is a native function (eg. a built-in function such as `Array`, a bound function or a callable `Proxy`) and, when a `name` is passed, whether it is the native function with that name, eg. another realm's `Array`
- `isConstructor(value)` checks whether a value can be called with `new` (like the ECMAScript `IsConstructor()`) without calling it or reading its properties
- `isStringObject()` checks if a value is a `String` object (eg. `new String("abc")`, which `isString()` doesn't identify), and `isStringLike()` checks for either a primitive string or a `String` object
- `dumpObj` has an optional third `maxLength` argument, which limits the length of the returned string: a longer string is truncated and ends with `...`, without splitting a surrogate pair, eg. `dumpObj(value, false, 20)`
- New exported types for the TypeScript v3.4 support: `DeepPartialArray`, `DeepReadonlyArray`, `DeepRequiredArray`, `IAsyncGeneratorFunction`, `IAsyncIterable`, `IAsyncIterator`, `IIdleDeadline`, `IIdleRequestOptions` and `IdleCallbackFn`
- `polyArrAt`, `polyArrFill`, `polyArrFlatMap`, `polyArrWith` and `polyStrReplaceAll` are also exported by the main package (they were only exported by the polyfills bundle)

### Security Issue

- `isUnsafeTarget` (used by the prototype pollution guards of `objCopyProps`, `objExtend`, `deepExtend`, `objDeepCopy`, `objDefaults`, `objMergeIf`, `setValueByKey` and `setValueByIter`) did not recognise most of the built-in prototypes in the bundles since v0.14.0, as bundlers removed the calls which added them, so the guards could change those prototypes. The published bundles were missing the prototypes of the `Error` subclasses (eg. `TypeError`), and an application minified with esbuild also those of eg. `Map`, `Set`, `Promise`, `Symbol` and the typed arrays
  - It also identifies the `AggregateError`, `BigInt`, `Iterator` and `Float16Array` prototypes, the built-in prototypes which the classes inherit from (eg. `%TypedArray%.prototype`), and a class which is defined after the first check (eg. a `Promise` or `Map` polyfill which is loaded later)
- `objCopyProps` and `objExtend` refuse to change a built-in prototype such as `Object.prototype` (the guard was checking the source rather than the target)
- `setValueByIter` converts each key to a property key before its unsafe key check, so a key which converts to `__proto__`, `constructor` or `prototype` (eg. `["constructor"]` from `JSON.parse`) is blocked, and it removes the objects it added for the path whenever the value isn't set. `setValueByKey` sets the parts of its path in the same way
- `setValueByKey` and `setValueByIter` replace an inherited function in the path with a new own object rather than walking into it, eg. `setValueByKey({}, "hasOwnProperty.call", "x")` replaced the `call` of `Object.prototype.hasOwnProperty`
- `objDefine`, `objDefineProps`, `objDefineGet` and `objDefineAccessors` create the property descriptor without a prototype, and only read the own descriptor keys (`v`, `w`, `e`, `c`, `g`, `s` and `l`) of the descriptor they are passed, so a value added to `Object.prototype` (eg. by prototype pollution) can't change the defined property. Defining a property is ~1.5-2.5x slower than v0.16.0
- Error messages which include a value limit its `dumpObj()` to 1024 characters, so a large value doesn't create a large message
- `makeGlobRegex` no longer takes exponential time to fail for a path with many folders (affected since v0.9.0), and `polyStrTrim` and `polyStrTrimEnd` no longer take quadratic time for a long run of whitespace which isn't at the end of the value

### Bug Fixes

- [#671](https://github.com/nevware21/ts-utils/issues/671) `objDefine`, `objDefineProps` and `objDefineGet` use a descriptor key whose value is `undefined` as in v0.16.0 (and like `Object.defineProperty`), so the value of an existing property is replaced with `undefined`. The deprecated v0.20.0 kept the existing value, which broke `@nevware21/tripwire` 0.1.8
- [#627](https://github.com/nevware21/ts-utils/issues/627) / [#637](https://github.com/nevware21/ts-utils/pull/637) `objForEachKey`, `objForEachKeySafe`, `forEachOwnKey` and `forEachOwnKeySafe` no longer abort the enumeration when a property getter throws. The key is skipped, also by the helpers which use them (eg. `objExtend`, `objDeepCopy`, `objPick` and `objOmit`), while an exception from the callback is still thrown
- [#634](https://github.com/nevware21/ts-utils/issues/634) / [#636](https://github.com/nevware21/ts-utils/pull/636) The case helpers (`strCamelCase`, `strKebabCase`, `strSnakeCase`, `strLetterCase` and `strCapitalizeWords`) split words consistently and keep non-ASCII letters, eg. `strKebabCase("XMLHttpRequest")` is `"xml-http-request"` (was `"xmlhttp-request"`) and `strKebabCase("café crème")` is `"café-crème"` (was `"caf-cr-me"`). Only whitespace, punctuation and symbols are separators, and the same fixed character ranges are used on every runtime
- [#639](https://github.com/nevware21/ts-utils/pull/639) The exported types compile with TypeScript v3.4 again, as documented (they had stopped compiling from v0.14.0). `isAsyncIterable`, `isAsyncGenerator` and `scheduleIdleCallback` use the new types (see Features), so the typings no longer need the ES2018 lib
- Callbacks: `arrForEach`, `arrGroupBy`, `arrPartition`, `arrTakeWhile`, the `objForEachKey` and `forEachOwnKey` helpers, the `objDeepCopy` handlers and `safe` call the function with the intrinsic `call` or `apply` (`fnCall` / `fnApply`), like the native array methods, as do the helpers which wrap a native function, so a replaced `Function.prototype.call` or `apply` no longer changes their result
- Annotations: the functions which call their callback during the call (`safeGet`, `arrToMap`, `arrDropWhile`, `arrGroupBy`, `arrPartition`, `arrTakeWhile`, `objDeepCopy`, `objPickBy`, `objOmitBy`, `objMapValues`, `iterReduce`, `iterSome`, `iterEvery`, `iterToArray`, `polyArrFlatMap` and `polyStrReplaceAll`) are no longer annotated as having no side effects (`#__NO_SIDE_EFFECTS__`), so a bundler no longer removes a call whose result is unused, eg. `iterSome()` used as a loop with an early exit. The annotation of `arrIntersection`, `arrUnion`, `objPick` and `objOmit` is on their implementation (it was only on the overloads, which TypeScript doesn't emit), and `polyArrFill` is no longer annotated
- Arrays:
  - `arrUnique` and `arrUnion` compare objects, arrays, functions and dates by identity, as documented (they were compared by their string form, so distinct values were discarded and a `Symbol` threw a `TypeError`)
  - `arrForEach` no longer throws when passed a string, which also fixes the helpers which use it (eg. `arrChunk`, `arrGroupBy`, `arrFlatten`, `arrUnzip`, `objPick` and `strStartsWithAny`), and converts the length of an array-like like the native `forEach()` (a length of `-1` looped ~4.3 billion times)
  - `arrShuffle`, `arrDrop`, `arrTake`, `arrDropWhile` and `arrRotate` always return a new `Array`, as documented (a typed array returned a typed array, and a Node `Buffer` a view of the same memory)
  - `arrIntersection` and `arrDifference` compare the characters of a string rather than matching substrings, and `arrIntersection` and `arrUnion` no longer throw for a `null` or `undefined` array
  - `arrRotate`, `arrSample`, `arrZip` and `arrUnzip` truncate a fractional length of an array-like, and `arrZip` and `arrUnzip` return an empty array when the result would be longer than an array can be (they ran out of memory)
  - `arrAppend` reads every value of an iterator or iterable before appending them, so appending an iterator of the target no longer grows it until it throws, and an array with more values than `apply()` accepts is appended rather than throwing a `RangeError`
  - `readArgs` with an iterable returns the same values as `arrSlice` (a positive `start` was applied twice when the `end` was negative, and a fractional or `NaN` `start` or `end` wasn't converted to an integer)
  - `arrFlatten` skips the holes of a nested array and truncates a fractional depth, like `Array.prototype.flat()`, and `arrAppend` appends the string `"undefined"` (it was skipped)
- Objects:
  - `objExtend` and `deepExtend` no longer also copy the target onto itself, so the target's own values are kept unless an argument replaces them, and a read-only property of the target no longer throws a `TypeError`
  - The `objDeepCopy` handlers receive the correct `path` for an empty string key and for a key of `0`, and an object which is only identified as a `Date` (without a `getTime()` function) is kept like any other class instance
  - `objDefineProps` throws a `TypeError` for a `null` or `undefined` map on every runtime, like `Object.defineProperties`
  - `isPlainObject` is `false` for a window of another origin, so `objDeepCopy`, `objExtend` and `deepExtend` keep a reference to it (they replaced it with `{}`)
- Strings and encoding:
  - `encodeAsBase64`, `decodeBase64` and the URL-safe variants use the native `btoa` / `atob` in browsers (they were called with the wrong `this`, so every call used the polyfill, which gave different results to Node), and the decoding polyfill follows the same rules as `atob()`. A value which isn't valid Base64 is returned as-is (it was decoded into the wrong characters)
  - `encodeAsHex`, `encodeAsBase64` and `encodeAsBase64Url` no longer corrupt text with characters above `U+00FF`. It is encoded as the UTF-8 byte order mark followed by the UTF-8 bytes, eg. `encodeAsHex("€")` is `"efbbbfe282ac"` (was `"ac"`), which the matching decode function restores
  - `strTruncate` no longer splits a surrogate pair (eg. an emoji) of the value or the suffix
  - `dumpObj` no longer overflows the stack for a value which throws itself (eg. from its `toJSON`), and an `Error` whose `stack`, `message` or `name` getter throws no longer escapes it
  - `encodeAsJson` returns the exception as an escaped JSON string when `JSON.stringify()` throws, so the result can be parsed
  - `strSymSplit` uses its polyfill again on a runtime without a native `Symbol.split` (eg. IE), which works like the native `split`, and `strRight` returns `""` for a `NaN` count, like `strLeft`
- Iterators:
  - `iterForOf` processes a value like `for...of`. An iterable which also has a `next()` is processed with the iterator from its `[Symbol.iterator]()` (eg. a jQuery collection looped forever), the iterator is closed with `return()` when the callback returns `-1` or throws (its `throw()` was called for an error), its `next` is read once, and a `TypeError` is thrown for a `next()` or `return()` result which isn't an object or a `[Symbol.iterator]` which isn't valid
  - `iterMap`, `iterFilter`, `iterReduce`, `iterSome`, `iterEvery`, `iterTake` and `iterToArray` use an iterable's iterator like `for...of`, so a string is processed by its code points and the values of an array are read as they are iterated (previously from a copy). Only an array-like which isn't iterable is processed by its indexes
  - `iterMap`, `iterFilter` and `iterTake` use the source like the native iterator helpers: a `next()` result which isn't an object throws a `TypeError` (they returned endless or `undefined` values, or looped forever), the source is closed when the callback throws, they are done once the source or the callback throws, and a `next()` or `return()` call from the callback throws a `TypeError`. `iterTake` closes the source on the `next()` after the last value (was before the consumer received it)
  - The results of the iterators created by `createIterator` and `createIterableIterator` keep the value they were returned with, as an own property (the `value` was a getter of the iterator's current value, so an earlier result returned a later value)
  - On a runtime without `Symbol.iterator` (eg. IE) `iterForOf` and the helpers which use it (eg. `setValueByIter`, `getValueByIter` and `iterUnion`) process an array by its indexes, a string by its code points, and a `Map` or `Set` (IE 11) with its `forEach()`, where `iterForOf` processed nothing
  - `setValueByIter` uses each key like a property access, so a number, an empty string or (as the last key) a symbol is used rather than skipped
- Timers:
  - `scheduleTimeout`, `createTimeout`, their `With` variants and `scheduleIdleCallback` support a `setTimeout` override (or a `requestIdleCallback`) which calls the callback synchronously (`scheduleTimeout` threw before the callback was called), and keep a `refresh()` which the callback makes on its own handler while it is run synchronously
  - A fallback microtask which cancels or refreshes a timeout or an interval just before its callback stops that call of the callback, like a native microtask, and the fallback queue also runs before a `scheduleInterval` callback
  - `scheduleMicrotask` and `scheduleNextTick` no longer report `enabled` for a task which a custom `scheduleFn` rejected or ran synchronously, a `refresh()` which can't queue a pending callback again (eg. the `scheduleFn` throws) keeps the pending callback, and a `cancel()` made by the `scheduleFn` of a `refresh()` stops the callback
  - The `scheduleNextTick` fallback queue only counts the pending callbacks against its `maxQueuedTasks` limit (a chain of callbacks which each scheduled the next threw a `RangeError` after 999)
  - The fallback microtask queue no longer runs its tasks again when it is run from inside one of them (eg. a fake clock which is ticked there), the run after one which an error stopped resumes after that task (so no task runs twice), and each callback's error is its own (a call which didn't queue the callback no longer throws it)
  - Once a callback is in a fallback queue, `scheduleMicrotask` and `scheduleNextTick` no longer throw when its run can't be requested (eg. `setTimeout` throws). When `Promise.resolve()` or `queueMicrotask()` throws the queued callbacks are run with a timeout (they were run synchronously), and the timer-backed queue starts its timeout with the current `setTimeout` (eg. a fake clock or a `setTimeoutOverrides()` which was set later)
  - The `timeRemaining()` of the deadline which the `scheduleIdleCallback` fallback passes is never negative
- Bundles:
  - The minified (`.min.js`) bundles keep the `"use strict"` directive, which the minifier removed, so the minified polyfills bundle's `String.prototype.startsWith` and `endsWith` threw a `TypeError` for every string. The minified UMD bundles no longer add two unexpected global variables (eg. `n` and `r`) when they are loaded by a `<script>` tag
  - An import of the polyfills bundle is no longer removed by a bundler (the package was marked as having no side effects, so no polyfills were installed). The polyfills bundles are UMD bundles without the AMD part, add their exports to an existing `nevware21["ts-utils"]` namespace rather than replacing it, and `require()` of one returns its exports
- Other:
  - `mathToInt` converts a value between -1 and 0 (eg. `-0.5`) to `0` (was `-0`), like ToIntegerOrInfinity
  - `safeGet` (and so the `safeGetLazy` and `safeGetDeferred` helpers) returns the default value when the callback throws a falsy value (it returned `undefined`)
  - A `createCustomError` class can be called without `new`, like the native `Error`

#### Polyfills and runtimes without the native functions

These only affect a runtime without the native function (eg. IE), the polyfills bundle (`ts-polyfills-utils.js`) or a direct call of an exported `poly` function

- The ES3 fallbacks are removed from the main bundle, as ES5 is the supported baseline (see the breaking changes above). `polyObjKeys`, `polyIsArray`, `polyStrTrim` and `polyUtcNow` are deprecated, and the internal `polyObjCreate` is removed
- The polyfills bundle installs working `Object` and `Array` static functions. Each was passed the `Object` / `Array` class as its first argument, eg. `Object.entries({ a: 1 })` returned the entries of the `Object` class and `Array.from([1, 2])` returned `[]`. It installs `Object.getOwnPropertyNames` with its correct name, and every polyfill like the native function: not enumerable, and with its `name` and `length`
- [#644](https://github.com/nevware21/ts-utils/issues/644) `arrFrom` / `polyArrFrom` support an array-like value which is not iterable (an empty array was returned, eg. for `arguments` or a `NodeList`), split a string into its code points on every runtime, and otherwise work like `Array.from()`. **Behaviour change:** an iterator which is not iterable returns `[]`, so use `iterToArray` to read an iterator
- The polyfills match the native functions: the errors they throw, how they convert their values (ToObject, ToString, ToLength, ToPropertyKey and IsRegExp), and the order and number of their observable operations (eg. getters and `Proxy` traps)
  - Arrays: `polyArrFind`, `polyArrFindIndex`, `polyArrFindLast` and `polyArrFindLastIndex` visit every index (the empty slots of a sparse array were skipped) and call the `callbackFn` with an `undefined` `this` when no `thisArg` is passed (it was the array), `polyArrAt`, `polyArrWith` and `polyArrFill` convert the length and their indexes, `arrIncludes` finds `NaN`, and `polyArrFlatMap` creates its result with the species constructor
  - Strings: every string polyfill converts its value and string arguments like ToString (so a `Symbol` throws a `TypeError`), `strStartsWith` and `strEndsWith` accept a `String` object or a number and throw for a `RegExp` search string, `strPadStart` and `strPadEnd` no longer throw for an empty `padString`, `polyStrRepeat` throws a `RangeError` for a negative or infinite count, and `polyStrReplaceAll` and `polyStrMatchAll` identify and use a regular expression like the native functions
  - Objects: `objEntries` and `objValues` return the characters of a string and throw for `null` or `undefined` (both returned `[]`), `objFromEntries` throws for a value which isn't iterable or an entry which isn't an object and adds a `__proto__` key as an own property, `polyObjKeys` no longer calls the getters and returns the keys of a primitive, `polyObjIsFrozen` and `polyObjIsSealed` report a primitive as frozen and sealed and every object as not, and `polyObjGetOwnPropertyDescriptors` returns the descriptor of every symbol key
  - The `Symbol` polyfill: `polyNewSymbol()` has an `undefined` description (its string is `"Symbol()"`), `polySymbolFor` supports `Object.prototype` names (eg. `"__proto__"`), and `polySymbolKeyFor` throws a `TypeError` for every value which isn't a symbol
- On IE 9 / 10 (which can't set the prototype of an existing object) `createCustomError` instances have the class's `name` (it was `"Error"`), and the `objSetPrototypeOf` polyfill no longer stops copying at a property whose value is `-1`

### Performance Improvements

- The helpers which wrap a native prototype function (eg. `strIndexOf()`, `strTrim()`, `arrIndexOf()`, `arrMap()` and `arrSlice()`) forward their arguments with the intrinsic `call` or `apply` rather than slicing them into a new array on every call, ~23-51% faster. They no longer include their own `TypeError` message, so a bundle which only uses one of them is ~350 bytes minified (~770 in v0.16.0)
- `fnCall()`, `fnApply()` and `fnBind()` are the intrinsic `Function.prototype.call`, `apply` and `bind`, bound so they can be called directly, rather than wrapper functions, eg. `fnCall()` is ~1.8x to ~30x faster per call and `fnBind()` ~3x, which also benefits the helpers which call them for each item. They no longer depend on a function's own `call`, `apply` or `bind` (see the breaking and behaviour changes above)
- The case helpers detect and convert every word in a single regular expression `replace()` pass, ~1.3-2.4x faster
- `objExtend()`, `deepExtend()`, `createFnDeferredProxy()`, `createCustomError()` and the timeout callback wrapper pass their `arguments` object directly rather than slicing it into a new array
- `objDeepCopy`, `objCopyProps`, `objExtend` and `deepExtend` are ~5-9x faster than v0.16.0 (eg. a small object ~2.3µs, was ~11.5µs), and track the visited objects with a `Map` when available, so they no longer slow down quadratically (eg. copying 16,000 objects ~8ms, was ~0.6s)
- `arrUnique`, `arrUnion`, `arrIntersection`, `arrDifference`, `iterUnion`, `iterIntersection` and `iterDifference` find their values with the runtime's `Set` (without one, eg. IE 9 / 10, a dictionary for primitives and a linear search for objects) rather than by searching an array for every value, eg. `iterUnion` of 10,000 + 10,000 values ~0.93ms (v0.16.0 ~87ms) and `arrDifference` of 100,000 values against a copy ~13ms (v0.16.0 ~3.3s). The values are still compared like `arrIncludes()` (SameValueZero)
  - **Slower:** an `arrIntersection` or `arrDifference` call with a few values which reads most of a large array after the first, as each value which is read is added to a set (which is kept until the call returns), eg. `arrIntersection([-1], values)` with 100,000 values ~4.3ms (v0.16.0 ~57µs)
  - **Behaviour change:** these helpers no longer call `includes()` (an array's own or a replaced `Array.prototype.includes`), and a replaced `Set.prototype.has` or `add` changes their results
- `arrUnion` and `arrRotate` read each index of the arrays directly rather than copying them with `slice()`, so they are faster, and a bundle which only uses one of them is smaller, `arrUnion` ~1.1 kb (v0.16.0 ~4.8 kb) and `arrRotate` ~0.75 kb (~4.7 kb)
- Also faster: `encodeAsBase64` and `decodeBase64` ~15x in browsers (now the native functions are used), `decodeHex` ~1.6x, `isPlainObject({ a: 1 })` ~49ns (v0.16.0 ~255ns), `strTruncate` ~32ns (~140ns), `polyArrFind` and `polyArrFindIndex` ~1.5x, an installed prototype polyfill ~2x, and on a runtime without `Symbol` (eg. IE) `isIterable` ~10ns (was ~190ns)
- The fallback microtask and `scheduleNextTick` queues release each task once it has run, so a long chain of tasks which each queue the next one no longer grows the memory (100,000 chained microtasks held ~142 MB in v0.16.0, now ~1 MB)
- Many single imports are smaller, as the helpers call the native ES5 functions directly and share more code (minified with esbuild, v0.16.0 in brackets), eg. `createCustomError` ~1.7 kb (~2.7 kb), `objPick` ~1.05 kb (~1.9 kb), `getKnownSymbol` ~2.5 kb (~3.9 kb), `isIterable` ~2.7 kb (~3.9 kb), `strTruncate` ~0.6 kb (~1.4 kb) and `encodeAsHtml` ~0.25 kb (~0.9 kb). Some which gained fixes are larger, eg. `scheduleMicrotask` ~4.2 kb (~3.7 kb) and `setValueByKey` ~3.25 kb (~2.75 kb)

### Repository Improvements

- New checks of what is published, as the unit tests run the source, each run by CI
  - `npm run ts-versions-check` compiles the generated typings and a consumer of them with the latest patch of every TypeScript release from v3.4 (currently 28 versions)
  - `npm run bundle-check` runs the built bundles and dist modules, and a consumer bundled with esbuild and Rollup
  - `npm run size-check` also checks the tree-shaking of the published module bundles, and that no function annotated as having no side effects is called with its result unused (which is how `isUnsafeTarget` lost its prototypes in the bundles)
- The minified bundles are ASCII only, keep the `"use strict"` directive and their top level names, and no longer assume that reading a property has no side effects (uglify `pure_getters: false`)
- Code which was repeated in several modules is shared (eg. one lazy iterator helper for `iterMap`, `iterFilter` and `iterTake`, and one runner for the fallback queues), which reduces the growth of the bundles by ~1.1 kb
- The size limits are raised for the new features and the native parity and hardening fixes, eg. `es5-full` 43.5 kb (was 37.5 kb), `es6-full` 42 kb (36 kb), `es5-zip` 17.5 kb (14 kb), `es5-poly` 14.75 kb (12 kb) and `es5-min-full` 47 kb (40.5 kb)
- The `createSimpleMap`, `createTypeMap` and `safeGetWritableLazy` examples, and the README's examples of the functions which need `Object.defineProperty`, are corrected
- [#638](https://github.com/nevware21/ts-utils/pull/638) fix(docs): resolve all api-extractor, TypeDoc and lint warnings
- [#591](https://github.com/nevware21/ts-utils/pull/591) chore(docs): Fix Full Changelog link in changelog.md

### Dependency Updates

- [#593](https://github.com/nevware21/ts-utils/pull/593) Bump actions/setup-node from 6 to 7
- [#595](https://github.com/nevware21/ts-utils/pull/595) Bump size-limit from 12.1.0 to 13.0.1
- [#604](https://github.com/nevware21/ts-utils/pull/604) Bump karma-spec-reporter from 0.0.36 to 0.0.37
- [#641](https://github.com/nevware21/ts-utils/pull/641) Bump glob from 13.0.6 to 13.0.7
- [#668](https://github.com/nevware21/ts-utils/pull/668) Bump glob from 13.0.7 to 15.0.0
- [#643](https://github.com/nevware21/ts-utils/pull/643) Bump rollup-plugin-istanbul from 5.0.0 to 6.0.0
- [#598](https://github.com/nevware21/ts-utils/pull/598), [#599](https://github.com/nevware21/ts-utils/pull/599), [#600](https://github.com/nevware21/ts-utils/pull/600), [#602](https://github.com/nevware21/ts-utils/pull/602), [#605](https://github.com/nevware21/ts-utils/pull/605), [#612](https://github.com/nevware21/ts-utils/pull/612), [#626](https://github.com/nevware21/ts-utils/pull/626), [#630](https://github.com/nevware21/ts-utils/pull/630), [#640](https://github.com/nevware21/ts-utils/pull/640) Bump github/codeql-action from 4 to 4.39.3

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.16.0...0.20.1)

# v0.20.0 Dec 2nd, 2026

Released and then deprecated 2 hours later due to unexpected breaking issue [[Bug] objDefine / objDefineProps no longer replace an existing value with undefined (0.20.0)](https://github.com/nevware21/ts-utils/issues/671) for @nevware21/ts-async.

## Changelog

All changes that were originally released / part of 0.20.0 are included in the changelog for v0.20.1 (above)

# v0.16.0 July 18th, 2026

## Changelog

### Features

- [#587](https://github.com/nevware21/ts-utils/pull/587) feat(errors): expose `isOwnInstance` to `createCustomError`'s `constructCb` and skip redundant stack captures
  - `constructCb` now receives a 3rd argument, `isOwnInstance`, which is `true` when the class is the leaf-most type actually being instantiated and `false` when its constructor is only running as a base-class step for a subclass further down an inheritance chain
  - The internal `Error.captureStackTrace` call is now gated by the same check, so it only fires once per instance (at the leaf-most class) instead of redundantly at every level of a chain
  - Lets custom error hierarchies with their own per-level stack-capture logic skip that work except at the leaf
- [#589](https://github.com/nevware21/ts-utils/pull/589) feat(errors): bind `constructCb`'s `this` to the new instance via `fnCall`
  - `constructCb` is now invoked with `this` bound to the constructed instance (the same value also passed as the `self` argument), so non-arrow callbacks can use `this.prop = ...` instead of requiring the `self` argument
  - `constructCb`'s type signature now declares an explicit `this: any` parameter; existing callbacks (arrow functions, or plain functions that don't declare `this`) remain unaffected

### Bug Fixes

- [#588](https://github.com/nevware21/ts-utils/pull/588) `npm run package` failed with `ERR_REQUIRE_ESM` after `magic-string` moved to an ESM-only release (v1.0.0)
  - `lib/rollup.config.js`'s PURE-annotation normalization plugin now loads `magic-string` via a dynamic `import()` inside `renderChunk` instead of a static import, since `--bundleConfigAsCjs` rewrites static imports to `require()`, which throws on Node versions without `require(esm)` support (eg. Node 18)
  - Added `skipLibCheck` to the main build and test `tsconfig`s (`lib/tsconfig.base.json` and `lib/test/tsconfig.*.json`) to stop external `@types/node` type errors (`IteratorObject`, `BuiltinIteratorReturn`, etc., introduced by the `@types/node` v26 bump) from leaking into the build and test compiles
- [#585](https://github.com/nevware21/ts-utils/pull/585) Add `skipLibCheck` to the TypeDoc compiler options to fix the same `@types/node` v26 type errors when generating docs

### Repository Improvements

- [#582](https://github.com/nevware21/ts-utils/pull/582) CI: switch Puppeteer loading to ESM `import()` in Karma configs (Puppeteer is ESM-only), pin Size tests to run only on Node 22, and make Codecov upload non-blocking

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.15.0...0.16.0)

# v0.15.0 May 29th, 2026

## Changelog

### Features

- [#570](https://github.com/nevware21/ts-utils/pull/570) Add microtask scheduling helpers with native `queueMicrotask`, Promise, and timer-backed fallbacks
  - New functions: `scheduleMicrotask`, `hasQueueMicrotask`, `getQueueMicrotask`, `setMicroTaskFallbackOptions`
  - New public types: `ScheduleMicrotaskFn`, `MicroTaskOptions`
  - Extends microtask support by providing cancellable microtasks via `ITimerHandler`, plus fallback ordering to run microtasks before queued timers when using the timer-backed implementation
  - Provides runtime parity across all supported environments by using native `queueMicrotask` when present, Promise-backed scheduling when available, and a timer-backed microtask queue otherwise
- [#573](https://github.com/nevware21/ts-utils/pull/573) Add nextTick scheduling support and new helper exports
  - New timer/runtime functions: `scheduleNextTick`, `getProcessNextTick`, `hasProcessNextTick`, `setNextTickFallbackOptions`
  - Uses native `process.nextTick` in Node runtimes when available, while providing equivalent nextTick behavior in browser and worker runtimes via Promise and timer-backed fallbacks
  - Adds shared queue logic and callback-argument support across microtask and nextTick scheduling
  - Adds `arrConcat` as a dedicated array helper and `fnBindArgs` as a dedicated function helper
  - Improves function binding typing with exported `BoundFunction` and updated signatures for `fnBind` / `fnBindArgs`
- [#574](https://github.com/nevware21/ts-utils/pull/574) feat(iterator,array): add iterator collection helpers, split helper modules, and align collection membership semantics
  - Added new iterator helpers: `iterMap`, `iterFilter`, `iterTake`, `iterReduce`, `iterSome`, `iterEvery`, `iterToArray`, `iterUnion`, `iterIntersection`, `iterDifference`
  - Added `arrToMap` helper in the array module and moved callback/type declarations into `iterator/types`
  - Refactored iterator helper implementation/tests into per-function files and updated root exports
  - Added NaN regression coverage and switched iterator set-operation membership checks to `arrIncludes` semantics for parity with array helpers
- [#576](https://github.com/nevware21/ts-utils/pull/576) Refactor timer microtask/nextTick shared types and environment helpers, with expanded fallback coverage
  - Moved `MicrotaskFn` and `ScheduleMicrotaskFn` to `helpers/types` and updated timer internals to consume shared type definitions
  - Moved `getQueueMicrotask` and `hasQueueMicrotask` to `helpers/environment`, updated root exports, and aligned `scheduleNextTick` fallback resolution to prefer `queueMicrotask` when available
  - Added internal `microtaskQueue` scheduler helper wiring and expanded tests for queue fallback behavior, Promise ordering, and no-Promise edge cases

### Bug Fixes

- [#568](https://github.com/nevware21/ts-utils/issues/568) Rolldown `INVALID_ANNOTATION` warnings caused by non-canonical PURE annotation spacing in generated output
  - [#569](https://github.com/nevware21/ts-utils/pull/569) Add generated-chunk PURE annotation normalization so spaced forms are rewritten to canonical `(/*#__PURE__*/` / `(/*@__PURE__*/` in rollup output
  - [#575](https://github.com/nevware21/ts-utils/pull/575) Add packaged artifact validation for PURE annotation spacing and update normalization tolerance, with per-file logging while scanning `lib/bundle` and `lib/dist`

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.14.0...0.15.0)

# v0.14.0 May 18th, 2026

## Changelog

### Features

- [#525](https://github.com/nevware21/ts-utils/pull/525) feat(array): add new array helpers and array-like detection
  - New helpers: `isArrayLike`, `arrUnique`, `arrCompact`, `arrFlatten`, `arrGroupBy`, `arrChunk` and export previously missed `isArrayLike`
- [#527](https://github.com/nevware21/ts-utils/pull/527) feat(string): add `strReplace` and `strReplaceAll` helpers with refactored internal replacements
- [#528](https://github.com/nevware21/ts-utils/pull/528) feat(string): add `strCapitalizeWords` helper
- [#529](https://github.com/nevware21/ts-utils/pull/529) / [#530](https://github.com/nevware21/ts-utils/pull/530) feat(string): add `strTruncate`, `strCount`, `strAt`, and `strMatchAll` helpers with shared literal regex helper
- [#533](https://github.com/nevware21/ts-utils/pull/533) feat(array): add `arrFlatMap` with ES5 polyfill support
- [#535](https://github.com/nevware21/ts-utils/pull/535) docs(types): add typing utilities for v0.14.0 and expand TSDoc examples
- [#536](https://github.com/nevware21/ts-utils/pull/536) feat: add `isAsyncIterable` and `isIntegerInRange` type/value inspection helpers
- [#543](https://github.com/nevware21/ts-utils/pull/543) feat(string): add `strStartsWithAny`, `strEndsWithAny`, `strWrap`, `strUnwrap`, and `strNormalizeNewlines` helpers
- [#564](https://github.com/nevware21/ts-utils/pull/564) feat(object): add new object utility helpers and harden defaults against prototype pollution
  - New helpers: `objPick`, `objOmit`, `objPickBy`, `objOmitBy` — property selection and omission with typed overloads
  - New helpers: `objMapValues` — create a new object with values transformed by a mapper function
  - New helpers: `objMergeIf`, `objDefaults` — conditional merge and shallow defaults (similar to Lodash `_.defaults`) hardened against prototype pollution
  - New helper: `objDiff` — shallow diff returning only changed/added keys from a modified object vs a base
  - New helpers: `forEachOwnKey`, `forEachOwnKeySafe` — iteration over both string and symbol keys (existing `forEachOwnKeySafe` was string-only)
  - New helper: `objForEachKeySafe` — safe string-key iteration that filters `__proto__`, `constructor`, `prototype`
  - Extended `isUnsafeTarget` coverage to TypedArrays, `ArrayBuffer`, `DataView`, `WeakRef`, `FinalizationRegistry`

### Security Issue
- CVE-2026-46681 Prototype Pollution in objDeepCopy/objCopyProps via for...in without hasOwnProperty
  - Also affected `setValueByKey` and `setValueByIter`
  - [#565](https://github.com/nevware21/ts-utils/pull/565) feat: add prototype-pollution guards and array key helpers


### Bug Fixes

- [#558](https://github.com/nevware21/ts-utils/pull/558) Fix ES2015 built-in type errors in consumers by adding lib reference directive to published declarations
  - Consumers using `"lib": ["ES5", "DOM"]` (or omitting `lib`) received `Cannot find name 'Symbol'` / `Cannot find name 'Iterator'` errors because the published `.d.ts` exposed ES2015 types without declaring the dependency
  - Added `/// <reference lib="es2015" />` to the source entry points (`index.ts`, `polyfills.ts`) and a new post-processing script (`lib/scripts/setTsReferences.js`) that prepends the directive to the api-extractor bundled output (api-extractor strips these directives from its rollup)
  - Added `"lib": ["ES2015", "DOM"]` to all library and test `tsconfig` files for consistent compile-time validation
  - Net effect: consumers no longer need to add `"ES2015"` to their own `tsconfig.json` lib settings
- [#561](https://github.com/nevware21/ts-utils/issues/561) Bug: Falsy `thisArg` (0, `''`, `false`) overridden in `arrForEach`/`iterForOf`/`objForEachKey`
  - [#566](https://github.com/nevware21/ts-utils/pull/566) Fix falsy `thisArg` (0, `''`, `false`) being overridden in `arrForEach`, `iterForOf`, `objForEachKey`
- [#562](https://github.com/nevware21/ts-utils/pull/562) Fix `thisArg` binding in `polyArrFindIndex` / `polyArrFindLastIndex` polyfills

### Repository Improvements

- [#549](https://github.com/nevware21/ts-utils/pull/549) Drop Node.js 16 from CI matrix and add Node.js 24
- [#552](https://github.com/nevware21/ts-utils/pull/552) Upgrade Grunt devDependency to v1.6.2
- [#554](https://github.com/nevware21/ts-utils/pull/554) Add funding metadata to published package manifests
- [#556](https://github.com/nevware21/ts-utils/pull/556) Add release PR instructions to Copilot instructions

### Dependency Updates

- [#559](https://github.com/nevware21/ts-utils/pull/559) Bump puppeteer from 24.43.1 to 25.0.2

[Full Changelog](https://github.com/nevware21/ts-utils/compare/0.13.0...0.14.0)

# v0.13.0 Feb 26th, 2026

## Changelog

### Bug Fixes

- [#565](https://github.com/nevware21/ts-utils/issues/565) Fixed compilation errors for consumers using ES5-only TypeScript lib settings.
  - Added `/// <reference lib="es2015" />` directive to the published `.d.ts` declaration file so that consumers with `"lib": ["ES5", "DOM"]` (or no explicit `lib`) can compile without "Cannot find name 'Symbol'" / "Cannot find name 'Iterator'" errors.
  - The fix includes a post-processing step (`lib/scripts/setTsReferences.js`) that adds the reference directive to the api-extractor bundled output, since api-extractor strips `/// <reference lib="..." />` from its rollup.
  - Also added `"lib": ["ES2015", "DOM"]` to the library build and test tsconfig files for consistent compile-time validation.

### Features

- Added comprehensive encoding and decoding functions for multiple formats:
  - **Base64 Encoding/Decoding**: `encodeAsBase64()` and `decodeBase64()` with native fallbacks and ES5 polyfill support
  - **URL-Safe Base64**: `encodeAsBase64Url()` and `decodeBase64Url()` for safe Base64 encoding in URLs (replaces `+` with `-`, `/` with `_`, removes padding)
  - **Hexadecimal Encoding/Decoding**: `encodeAsHex()` and `decodeHex()` for hex string conversion
  - **URI Encoding/Decoding**: `encodeAsUri()` and `decodeUri()` for URL component encoding
  - All encoding functions include internal polyfills (`_encodeBase64Polyfill`, `_decodeBase64Polyfill`) for ES5 environment compatibility
  - Consistent handling of null/undefined values across all encoding functions

- Enhanced `createCustomError()` with `superArgsFn` parameter:
  - New optional `superArgsFn` parameter allows custom transformation of constructor arguments before passing to base class
  - Enables support for different argument orders and subsetting arguments passed to the base class constructor
  - Useful for creating custom error subclasses with different constructor signatures than their base classes
  - Example: HTTP error with `(statusCode, message)` signature can map to base `Error(message)` constructor

### Performance Improvements

- Improved performance of worker test execution
  - Optimized test runner for faster execution in web worker environments

### Repository Improvements

- [#548](https://github.com/nevware21/ts-utils/issues/548) Updated the CI Node.js matrix to remove Node.js 16 (EOL and no longer supported by dependencies requiring Node.js 18+) and add Node.js 24.

# v0.12.6 Feb 2nd, 2026

## Changelog

### Features

- [#497](https://github.com/nevware21/ts-utils/pull/497) Improve generic type signatures for deferred and lazy value functions
  - Updated `getLazy`, `getWritableLazy`, `getDeferred`, and `getWritableDeferred` with more flexible callback type signatures
  - Added union type to callback parameters: `cb: F | ((...args: any[]) => T/R)`
  - Aligned type parameter defaults to `(...args: any[]) => T/R` for consistency
  - Updated JSDoc to reflect new generic defaults
- [#498](https://github.com/nevware21/ts-utils/pull/498) Extend generic signature improvements to safe wrapper functions
  - Updated `safe()` to use `ReturnType<F>` instead of `any` for better type inference
  - Aligned `safeGet`, `safeGetLazy`, `safeGetWritableLazy`, `safeGetDeferred`, and `safeGetWritableDeferred` with flexible callback signatures
  - Removed unnecessary default `T = boolean` from `safeGet`

### Bug Fixes

- [#491](https://github.com/nevware21/ts-utils/pull/491) Update incorrect documentation
  - Fixed TSDoc for `strTrim()` (was incorrectly documented as `trim()`)

### Repository Improvements

- [#490](https://github.com/nevware21/ts-utils/pull/490) Add GitHub Copilot instructions for repository
- [#486](https://github.com/nevware21/ts-utils/pull/486) Add GitHub Actions workflow for auto-approving PRs
- [#483](https://github.com/nevware21/ts-utils/pull/483) Add workflow to sync rush.json with Dependabot updates
- [#481](https://github.com/nevware21/ts-utils/pull/481) Refactor Dependabot rebase workflow
- [#473](https://github.com/nevware21/ts-utils/pull/473) Enhance Dependabot configuration for GitHub Actions and npm

### Dependency Updates

- [#496](https://github.com/nevware21/ts-utils/pull/496) Bump lewagon/wait-on-check-action from 1.4.1 to 1.5.0
- [#482](https://github.com/nevware21/ts-utils/pull/482) Bump peter-evans/rebase from 2 to 4
- [#475](https://github.com/nevware21/ts-utils/pull/475) Bump size-limit from 11.2.0 to 12.0.0
- [#472](https://github.com/nevware21/ts-utils/pull/472) Bump actions/checkout from 5 to 6
- [#471](https://github.com/nevware21/ts-utils/pull/471) Bump glob from 11.0.3 to 13.0.0
- [#468](https://github.com/nevware21/ts-utils/pull/468) Bump @types/sinon from 20.0.0 to 21.0.0
- [#467](https://github.com/nevware21/ts-utils/pull/467) Bump @types/sinon from 17.0.4 to 20.0.0
- [#466](https://github.com/nevware21/ts-utils/pull/466) Bump actions/setup-node from 5 to 6
- [#465](https://github.com/nevware21/ts-utils/pull/465) Bump @rollup/plugin-commonjs from 28.0.9 to 29.0.0
- [#464](https://github.com/nevware21/ts-utils/pull/464) Bump github/codeql-action from 3 to 4
- [#463](https://github.com/nevware21/ts-utils/pull/463) Bump cross-env from 7.0.3 to 10.1.0
- [#461](https://github.com/nevware21/ts-utils/pull/461) Bump actions/setup-node from 4 to 5
- [#457](https://github.com/nevware21/ts-utils/pull/457) Bump actions/upload-pages-artifact from 3 to 4
- [#454](https://github.com/nevware21/ts-utils/pull/454) Downgrade @sinonjs/samsam dependency to resolve workflow parsing errors
- [#451](https://github.com/nevware21/ts-utils/pull/451) Pin @sinonjs/samsam and @sinonjs/fake-timers to fix CI parser errors
- [#448](https://github.com/nevware21/ts-utils/pull/448) Bump actions/checkout from 4 to 5
- [#440](https://github.com/nevware21/ts-utils/pull/440) Bump glob from 11.0.2 to 11.0.3

# v0.12.5 May 20th, 2025

## Changelog

### Issues

- [#434](https://github.com/nevware21/ts-utils/issues/434) [Bug] Tree-Shaking: _wellKnownSymbolMap using createEnumKeyMap is not always tree-shaken

### Commits

- [#435](https://github.com/nevware21/ts-utils/pull/435) [Bug] Tree-Shaking: _wellKnownSymbolMap using createEnumKeyMap is not always tree-shaken #434

# v0.12.4 May 17th, 2025

## Changelog

### Issues

- [#428](https://github.com/nevware21/ts-utils/issues/428) [Bug] Tree-Shaking strSymSplit is not always getting tree-shaken

### Commits

- [#429](https://github.com/nevware21/ts-utils/pull/429) [Bug] Tree-Shaking strSymSplit is not always getting tree-shaken #428

# v0.12.3 May 4th, 2025

## Changelog

### Features

- [#424](https://github.com/nevware21/ts-utils/pull/424) Add additional is function tests (isAsyncFunction, isGenerator, isAsyncGenerator)
- [#420](https://github.com/nevware21/ts-utils/issues/420) [Feature] Add a new getDeferredValue that gets passed the function and optional parameters
- [#416](https://github.com/nevware21/ts-utils/pull/416) Add setGlobalTimeoutOverrides

### Commits

- [#412](https://github.com/nevware21/ts-utils/pull/412) Increase code coverage
- [#413](https://github.com/nevware21/ts-utils/pull/413) Enable CI Merge_Queue
- [#411](https://github.com/nevware21/ts-utils/pull/411) Add additional size tests for the "isXXX" functions
- [#410](https://github.com/nevware21/ts-utils/pull/410) Bump glob from 11.0.1 to 11.0.2
- [#415](https://github.com/nevware21/ts-utils/pull/415) Reduce the code required for polyfills
- [#417](https://github.com/nevware21/ts-utils/pull/417) Update README.md and documentation
- [#418](https://github.com/nevware21/ts-utils/pull/418) Remove module documentation link
- [#419](https://github.com/nevware21/ts-utils/pull/419) Update global and package level default timeout functions
- [#421](https://github.com/nevware21/ts-utils/pull/421) Update size-optimization.md


# v0.12.2 Apr 17th, 2025

## Changelog

### Issues

- [#403](https://github.com/nevware21/ts-utils/issues/403) [Bug] Excessive increase in 0.12.0/0.12.1 which introduced a polyfill for objGetOwnPropertyDescriptor
- [#405](https://github.com/nevware21/ts-utils/issues/405) [Bug] createWildcardRegex has an invalid regular expression

### Tasks

- (Partial) [#401](https://github.com/nevware21/ts-utils/issues/401) [Task] Add pre-release testing validation with external projects
  - Adds a simple check that validates that all of the links in the readme map to the typedoc generated docs, this should catch unexpected dropped exports

### Commits

- [#402](https://github.com/nevware21/ts-utils/pull/402) [Bug] createWildcardRegex invalid regular expression [#405](https://github.com/nevware21/ts-utils/issues/405) and link checker [#401](https://github.com/nevware21/ts-utils/issues/401)
- [#406](https://github.com/nevware21/ts-utils/pull/406) [Bug] Excessive increase in 0.12.0/0.12.1 which introduced a polyfill for objGetOwnPropertyDescriptor [#403](https://github.com/nevware21/ts-utils/issues/403)


# v0.12.1 Apr 14th, 2025

## Changelog

### Issues

- [#398](https://github.com/nevware21/ts-utils/issues/398) [Bug] setValueByKey function is no longer exported in version 0.12.0

### Commits

- [#399](https://github.com/nevware21/ts-utils/issues/399) Reinstate the dropped exports due to code re-organization


# v0.12.0 Apr 14th, 2025

## Changelog

### Issues

- [#387](https://github.com/nevware21/ts-utils/issues/387) [Bug] Polyfill symbol doesn't work as expected as unique key for an object
- [#389](https://github.com/nevware21/ts-utils/issues/389) [Bug] objCreate doesn't support additional optional properties argument
- [#392](https://github.com/nevware21/ts-utils/issues/392) [Bug] mathMax is defined to use using Math.min

### Commits

- [#378](https://github.com/nevware21/ts-utils/pull/378) Bump mocha from 10.8.2 to 11.2.0
- [#383](https://github.com/nevware21/ts-utils/pull/383) Add objIs and polyObjIs
- [#384](https://github.com/nevware21/ts-utils/pull/384) Add additional Object alias functions
  - objPropertyIsEnumerable, objFromEntries, objGetOwnPropertyDescriptors,objGetOwnPropertyNames, objGetOwnPropertySymbols, objIsFrozen, objIsSealed, objPreventExtensions, objIsExtensible
  - Add new type check functions
    - isMap, isMapLike
  - Update symbol polyfill to enable isSymbol
- [#390](https://github.com/nevware21/ts-utils/pull/390) Fixup exports and readme for new functions
- [#391](https://github.com/nevware21/ts-utils/pull/391) Bump to typedoc ^0.28.2, Bump to typescript ~5.2.2
  - Use github theme
  - tag alias constants as functions
  - Bump to typescript ~5.2.2
    - remove suppressImplicitAnyIndexErrors
- [#393](https://github.com/nevware21/ts-utils/pull/393) [Bug] mathMax is defined to use using Math.min [#392](https://github.com/nevware21/ts-utils/issues/392)
  - Add additional ES5 Math aliases
    - mathAbs, mathExp, mathLog, mathAsin, mathAcos, mathAtan, mathAtan2, mathPow, mathSqrt, mathRandom, mathSin, mathCos, mathTan
- [#394](https://github.com/nevware21/ts-utils/pull/394) Add isSet, SetLike, WeakSet and isWeakMap helpers
- [#395](https://github.com/nevware21/ts-utils/pull/395) Add isBigInt, isElement, isEmpty, isInteger, isFiniteNumber
- [#396](https://github.com/nevware21/ts-utils/pull/396) Add isElementLike helper

# v0.11.7 Feb 24th, 2025

## Changelog

- [#369](https://github.com/nevware21/ts-utils/pull/369) Bump ts-mocha from 10.1.0 to 11.1.0
- [#370](https://github.com/nevware21/ts-utils/pull/370) Add mathRound alias for Math.round

# v0.11.7 Feb 17th, 2025

## Changelog

- [#366](https://github.com/nevware21/ts-utils/issues/366) [Bug] getWritableLazy() intriduced in 0.9.4 has not been exported
- [#353](https://github.com/nevware21/ts-utils/pull/353) Bump @rollup/plugin-node-resolve from 15.3.1 to 16.0.0
- [#355](https://github.com/nevware21/ts-utils/pull/355) Bump puppeteer from 23.11.1 to 24.0.0
- [#356](https://github.com/nevware21/ts-utils/pull/356) Bump glob from 11.0.0 to 11.0.1

# v0.11.6 Dec 12th, 2024

## Changelog

- [#337](https://github.com/nevware21/ts-utils/pull/337) Update dependabot.yml
- [#338](https://github.com/nevware21/ts-utils/pull/338) Bump github/codeql-action from 2 to 3
- [#340](https://github.com/nevware21/ts-utils/pull/340) Bump actions/checkout from 2 to 4
- [#339](https://github.com/nevware21/ts-utils/pull/339) Bump codecov/codecov-action from 2 to 4
- [#341](https://github.com/nevware21/ts-utils/pull/341) Bump actions/configure-pages from 4 to 5
- [#342](https://github.com/nevware21/ts-utils/pull/342) Bump actions/setup-node from 3 to 4
- [#343](https://github.com/nevware21/ts-utils/pull/343) Update to use ts-build-tools
  - [#344](https://github.com/nevware21/ts-utils/pull/344) Bump @nevware21/ts-build-tools to ^0.1.3
- [#345](https://github.com/nevware21/ts-utils/pull/345) Bump codecov/codecov-action from 4 to 5
- [#347](https://github.com/nevware21/ts-utils/pull/347) Create FUNDING.yml
  - [#348](https://github.com/nevware21/ts-utils/pull/348) Update FUNDING.yml
- [#350](https://github.com/nevware21/ts-utils/issues/350) [doc] TSDoc Error During Build


# v0.11.5 Oct 23rd, 2024

## Changelog

- [#324](https://github.com/nevware21/ts-utils/pull/324) [Doc] Auto deploy docs and remove from repo
- [#325](https://github.com/nevware21/ts-utils/pull/325) chore: Auto deploy docs
- [#326](https://github.com/nevware21/ts-utils/pull/326) Update auto-docs generation
- [#328](https://github.com/nevware21/ts-utils/pull/328) Bump @rollup/plugin-typescript from 11.1.6 to 12.1.0
- [#327](https://github.com/nevware21/ts-utils/pull/327) Typedoc: rename workflow
- [#330](https://github.com/nevware21/ts-utils/pull/330) Bump @rollup/plugin-commonjs from 26.0.3 to 28.0.0
- [#331](https://github.com/nevware21/ts-utils/pull/331) Bump puppeteer from 22.15.0 to 23.4.0
- [#333](https://github.com/nevware21/ts-utils/issues/333) [Bug] Glob is missing from the dev dependencies -- unable to build a clean repo
- [#332](https://github.com/nevware21/ts-utils/issues/332) [BUG] Sourcemap load errors in debugger from @nevware21 dependencies

# v0.11.4 Sept 21st, 2024

## Changelog

- [#289](https://github.com/nevware21/ts-utils/pull/289) Bump @typescript-eslint/parser from 6.21.0 to 7.14.1
- [#292](https://github.com/nevware21/ts-utils/pull/292) Bump @nevware21/grunt-eslint-ts from 0.2.4 to 0.2.5
- [#291](https://github.com/nevware21/ts-utils/pull/291) Bump @nevware21/grunt-ts-plugin from 0.4.5 to 0.4.6
- [#300](https://github.com/nevware21/ts-utils/issues/300) [Bug] The createRangeIterator() function is getting mis-optimized for a worker on chrome. [#298](https://github.com/nevware21/ts-utils/pull/298)
  - Bump @nevware21/grunt-eslint-ts from 0.2.5 to 0.5.0
  - Bump @nevware21/grunt-ts-plugin from 0.4.5 to 0.5.0
- [#302](https://github.com/nevware21/ts-utils/issues/302) [Bug] getInst() function is getting mis-optimized for a worker with rollup [#303](https://github.com/nevware21/ts-utils/pull/303)
  - Bump @nevware21/grunt-eslint-ts from 0.5.0 to ^0.5.1
  - Bump @nevware21/grunt-ts-plugin from 0.5.0 to ^0.5.1
- [#306](https://github.com/nevware21/ts-utils/issues/306) [Bug] CI Tests are failing [#319](https://github.com/nevware21/ts-utils/pull/319)
- [#318](https://github.com/nevware21/ts-utils/pull/318) Bump puppeteer from 22.15.0 to 23.4.0
- [#320](https://github.com/nevware21/ts-utils/pull/320) bug: update objDefine to use strict undefined
- [#322](https://github.com/nevware21/ts-utils/pull/322) Revert "Bump puppeteer from 22.15.0 to 23.4.0 (#318)"

# v0.11.3 Jun 26th, 2024

## Changelog

- #286 [Feature] Don't use objDeepFreeze for enums
- #285 Update Copyright message to conform with LLC operating agreement
- #278 Bump @rollup/plugin-commonjs from 25.0.8 to 26.0.1
- #288 Bump typedoc from 0.25.13 to 0.26.2
- #279 Bump nyc from 15.1.0 to 17.0.0

# v0.11.2 Apr 16th, 2024

## Changelog

- #263 Generate single unified es module for exports

# v0.11.1 Mar 31st, 2024

## Changelog

- #258 Remove exports defintion from package.json

# v0.11.0 Mar 18th, 2024

## Changelog

- #252 [Bug] TypeError: Illegal invocation when calling setTimeout
- #246 [Bug] Package sizes are too large
- #241 Remove removed function link from readme
- #244 Fix CreateIteratorContext `n` documentation

# v0.10.5 Feb 6th, 2024

Minification and minor performance improvements, adds `createcacheValue`, `safe` implementations.

## Changelog

- #239 Stop using internal functions for diagnostic to help with base minification for smaller usages
- #238 Bump puppeteer from 21.11.0 to 22.0.0

# v0.10.4 Jan 10th, 2024

## Changelog

- #230 [Bug] Tree-Shaking is not working properly
  - Tags additional (everything else) functions as __NO_SIDE_EFFECTS__ so that rollup (and webpack) can tree-shake
  - Explicitly did not include all functions like isXXXX (specifically isNode) as this was causing the main entry-points
    for @nevware21/ts-async to drop the node support code (as it's defined as a browser package) resulting in it not
    supporting all environments as desired with a single package.

# v0.10.3 Jan 7th, 2024

## Changelog

- #230 [Bug] Tree-Shaking is not working properly
- #226 [Feature] Add size tests

# v0.10.2 Jan 4th, 2024

## Changelog

- #211 Update signature of getInst and lazySafeGetInst to support any PropertyKey type
- #228 Minor Performance updates

### Dependencies
- #212 Bump typedoc from 0.24.8 to 0.25.0
- #218 Bump rollup-plugin-istanbul from 4.0.0 to 5.0.0 #218
- #220 Fix issue with node version in ci.yml
- #217 Bump rollup from 3.29.4 to 4.1.4
- #223 Bump @types/sinon from 10.0.20 to 17.0.1

# v0.10.1 Aug 18th, 2023

> This is a critical bug fix if you are using `symbolKeyFor` and/or `symbolFor`, as the current implementations will always
> return a new polyfill version rather than using the native `Symbol.keyFor` and `Symbol.for` methods

## Changelog

- #208 [Bug] symbolFor and symbolKeyFor are not caching / returning the underlying instance

# v0.10.0 Aug 17th, 2023

## Changelog

- #204 [Bug] Remove typescript as a peer dependency
- #206 Update enum type definitions to provide better validation and auto code completion
- #202 Bump @typescript-eslint/eslint-plugin from 5.62.0 to 6.1.0
- #203 Bump puppeteer from 19.11.1 to 21.0.0

# v0.9.8 June 18th, 2023

## Changelog

- #192 [Bug] iterForOf does not always process elements correctly
- #193 [Bug] Calling return or throw on an iterator does not mark it as done
- #194 [Bug] iterForOf swallows errors caused during the iteration
- #196 [Feature] Add aliases for functions apply, bind and call
- #197 [Feature] Add function proxies

# v0.9.7 June 11th, 2023

## Changelog

- #185 [Feature] Add Object.entries and Array.from alias / implementations
- #187 [Feature] Add Object.values alias / implementation
- #189 [Feature] Update issue templates

# v0.9.6 May 31st, 2023

## Changelog

- #178 [Bug] objDeepCopy creates copies of classes by default
- #181 [Bug] customError definition is not correct, it's a mixture of constructor and implmentation
- #182 [Feature] Allow creation of sub-class custom errors
  - Set stack trace to the top-most error class

# v0.9.5 Apr 25th, 2023

## Changelog

- #173 Support: expose the internal safe helpers to allow reuse.
- #172 Update publishing scripts
- #171 Update publishing scripts
- #170 Bump typedoc to ^0.24.4

# v0.9.4 Mar 25th, 2023

## Changelog

- #166 Add writable Lazy support and lazy option to objDefine
  - getWritableLazy()
  - objDefine(target, "name", { l: ILazyValue });

# v0.9.3 Mar 25th, 2023

## Changelog

- #164 Add arrSlice and replace _extractArgs usages

# v0.9.2 Mar 24th, 2023

## Changelog

- #162 Update Lazy implementation to reduce required for getGlobal()

# v0.9.1 Mar 23rd, 2023

## Changelog

- #158 Migrate get/set value by key and strSplit
- #159 [Packaging] The single module file is causing some packagere issues

# v0.9.0 Mar 15th, 2023

## Changelog

- #153 chore: Migrate encoding and conversion functions
  - strLetterCase(); strCamelCase(); strKebabCase(); strSnakeCase(); strUpper(); strLower();
  - encodeAsJson(); encodeAsHtml(); normalizeJsName();
- #154 Minor enhancements for perf and minification and additional examples
- #155 Add strIncludes, strContains
  - strContains(); strIncludes();

# v0.8.1 Mar 2nd, 2023

## Changelog

- #148 <span style="color:red">__(Priotity 1)__</span> [Bug] Creating more than 1 createCustomError() overwrites the "name" of the error.
  - Issue was causing the <span style="color:red">Error class name</span> to be reassigned to the last created Custom Error, if no custom error was created (including the UnsupportedError) then the Error class was unaffected
- #146 [Feature] Add an enabled / running flag to the timers to enable checking current state

# v0.8.0 Feb 21st, 2023

## Changelog

- #143 Add additional Array functions and update to support ArrayLike objects
  - new Functions: arrEvery, arrFilter, arrFind, arrFindIndex, arrFindLast, arrFindLastIndex, arrIncludes, arrContains, arrLastIndexOf, arrSome
  - Updated examples and added tests for Array like
  - some polyfill versions also added

# v0.7.3 Feb 17th, 2023

## Changelog

- #141 Update packaging to create single rollup resources
  - Create single module export
  - Include comments in the d.ts

# v0.7.2 Feb 5th, 2023

## Changelog

- #139 Apply additional minification for enum, dumpObj, timers

# v0.7.1 Feb 4th, 2023

## Changelog

- #134 Update build link
- #135 Update to use root LICENSE and README.md in the npm published package
- #136 chore: Update coverage reporting to include worker test run
- #138 Add .npmignore for release

# v0.7.0 Jan 12th, 2023

## Changelog

- #124 [Request] Add/expose additional NodeJS.Timer functions to the timer implementations
- #132 Add "esnext" (es6) to package.json and available pre-bundle packages
- #121 Bump sinon from 14.0.2 to 15.0.0
- #123 Bump karma-spec-reporter from 0.0.34 to 0.0.35
- #125 Bump karma-spec-reporter from 0.0.35 to 0.0.36
- #127 Bump @rollup/plugin-json from 5.0.2 to 6.0.0
- #126 Bump @rollup/plugin-commonjs from 23.0.7 to 24.0.0
- #130 Bump @rollup/plugin-typescript from 10.0.1 to 11.0.0

# v0.6.0 Nov 28th, 2022

## Changelog

- #115 Add optional enumerable argument to objDefineGet and objDefineAccessors
- #116 Bump rollup from 2.79.1 to 3.3.0
- #117 Add objDefine, objDefineProperties and objDefineProps
- #118 Update package.json and docs for release

# v0.5.0 Oct 18th, 2022

## Changelog

- #110 [Test Hook] Need the ability to clear the new lazy cache values for environment values
  - Introduces the ability to cause lazy implmentations to bypass cached values
  - Moved the location of the polyfill global symbol registry

# v0.4.6 Oct 15th, 2022

## Changelog

- #106 v0.4.5 has Circular dependencies

# v0.4.5 Oct 14th, 2022

## Changelog

- #99 [Bug] Fix issue where Arrays with non-indexed values are not copied
- #100 Add lazy initialization of globals to provide better tree-shaking when not used.
- #101 Add clearTimeout override option for the scheduleTimeoutWith

# v0.4.4 Oct 10th, 2022

## Changelog

- #83 [Typing] arrForEach - the signature for the callback is incorrect
- #84 [Bug] objDeepCopy incorrectly tries to copy classes (like Date)
  - #87 [Bug] objDeepCopy incorrectly tries to copy classes (like Date) #84
  - #90 [Bug] objDeepCopy incorrectly tries to copy classes (like Date) #84
- #88 Add timer support

# v0.4.3 Sept 9th, 2022

## Changelog

- #79 [Bug] objForEachKey() is not iterating over defined properties which are enumerable
- #80 [Bug] toString() added in 0.4.2 is not exported from the main module

# v0.4.2 Aug 15th, 2022

## Changelog

- #72 Add mathMin and mathMax
  - Add strSubstring; strSubstr; strLeft; strRight
  - Add getLength
- #73 Add iterator and iterable creation and processing functions
  - Add creatorIterator
  - Add createArrayIterator
  - Add createIterator; createIterable; makeIterable
  - Add iterForOf
  - Add createRangeIterator
  - Update copyright notices on tests
  - Update ReadMe
- #74 Update typedoc groups and readme

# v0.4.1 Aug 12th, 2022

## Changelog

- #69 [Bug] isObject() throws a TypeError when an object is created via Object.create(null)

# v0.4.0 Aug 10th, 2022

## Changelog

- #66 [Bug] strStartsWith and strEndsWith are converting all arguments to strings even if they are not
- #67 Add isIterator() and isIterable()
  - Break out array functions into separate files
  - Update string stubs to use generated function

# v0.3.4 Aug 8th, 2022

## Changelog

- #61 [Compatibilty] ReactNative uses a JavaScript Core that does not support regex lookbehinds
- #62 [Bug] The generic definition of the arrReduce does not handle different arguments correctly

# v0.3.3 Aug 5th, 2022

## Changelog

- #55 Add generic typing's to some functions
- #56 Move source folder from ts-utils to lib and upgrade typedoc
- #57 Bump puppeteer from 15.5.0 to 16.0.0
- #58 Add arrMap and update typedoc groupings

# v0.3.2 Aug 3rd, 2022

## Changelog

- [Bug] String trim functions are not exported #51
  - Added missing exports for
    - strEndsWith
    - strPadEnd
    - strPadStart
    - strRepeat
    - strSlice
    - strTrim
    - strTrimEnd
    - strTrimStart
    - strTrimLeft
    - strTrimRight

- Added functions
  - arrIndexOf
  - arrReduce
  - strIndexOf
  - strLastIndexOf

- #53 [Bug] The build generated polyfill bundle is missing from the npm package

# v0.3.1 Jul, 27th, 2022

## Changelog

- #45 [TreeShaking Issue] The createCustomError is always getting included in the output.
- #46 [Symbol support] Have the ability to always return the polyfill symbols if not supported

# v0.3.0 Jul, 25th, 2022

## Changelog

- #32 Bump @types/estree from 0.0.52 to 1.0.0
- #34 Add more `Object.create` and `objSetPrototypeOf` tests
  - Add `symbol` support
  - Rollup back typedoc version so descriptions are published (there is an issue with isArray and isArrayBuffer)
  - Switch to HTML Docs
- #42 Add `enum helpers` and update `symbol` support
  - Update Custom Error to support `custom error types` (not just messages)
  - Add some more examples

Documentation Updates
- #35 Update HTML link to preview
- #36 Update to use github pages link
- #37 Restore Old documentation references for npm
- #40 Update readme path
- #41 Remove old pages folder

# v0.2.0 Jun 29th, 2022

## Changelog

- #26 Add `Object.create` and `objSetPrototypeOf` tests
    - Rollup back typedoc version so descriptions are published
- #23 Add initial `math`, additional `string` and `throwRangeError`
    - Add `math` `floor`, `ceil`, `trunc` and `toInt`
    - Add `string`, `pad`, `slice` and `trim`, rework string file layout
    - Add `throwRangeError`
- #25 Bump @types/estree from 0.0.51 to 0.0.52
- #24 Bump typedoc from 0.22.18 to 0.23.1
- #22 Bump puppeteer from 14.4.1 to 15.0.2
- #20 Add more tests, add additional string, object helpers and custom error support
    - Split out extend
    - Split out object to avoid circular dependencies
    - Remove partial ES3 compatibility from objDefine functions
    - Add string `startsWith` and `endsWith` (with polyfills for IE)
    - Add `throwUnsupportedError` and `createCustomError`
    - Increase test coverage
- #19 Add string and object tests -- fixing issues
    - Add combined (merge) coverage report and summary
- #18 Add Security policy and fix a few copyright header comments
- #17 Add `web worker tests`
    - Add more tests coverage
    - Fix identified issues
- #16 Add `Local browser based debugging` option
- #15 Add additional tests and browser coverage
- #13 Update Documentation
    - Rework some base functions for better minification
    - Update the polyfill bundle to include more used functions
- #14 Bump mocha from 9.2.2 to 10.0.0
- #12 Add Tests and Coverage, remove rush usage
- #10 Bump @nevware21/grunt-ts-plugin from 0.4.3 to 0.4.5
- #11 Bump @nevware21/grunt-eslint-ts from 0.2.2 to 0.2.4

# v0.1.1 May 30th, 2022

## Changelog

- [Bug] v0.1.0 has an invalid entry point defined in the package.json #5
