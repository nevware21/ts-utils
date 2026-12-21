# Size Optimization with @nevware21/ts-utils

This guide provides detailed insights into using @nevware21/ts-utils to optimize your bundle size, with concrete measurements and strategies.

## Table of Contents
- [NPM Package Sizes](#npm-package-sizes)
- [Bundle Size Impact](#bundle-size-impact)
- [Detailed Size Comparisons](#detailed-size-comparisons)
- [Tree-Shaking Optimization](#tree-shaking-optimization)
- [Common Usage Patterns and Their Size Impact](#common-usage-patterns-and-their-size-impact)
- [Advanced Size Optimization Strategies](#advanced-size-optimization-strategies)

## NPM Package Sizes

[![npm version](https://img.shields.io/npm/v/@nevware21/ts-utils.svg)](https://www.npmjs.com/package/@nevware21/ts-utils)

| Bundle Sizes | Full Unminified | minified | GZipped
|--------------|-----------------|----------|------------------------
| ES5 (Umd)    | [![Full (unminified) Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.js?label=full%20size)](https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.js) | [![Minified Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js?label=minified)](https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js) | [![Gzipped Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js?compression=gzip&label=gzipped)](https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js)
| ES6 (Umd)   | [![Full (unminified) Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.js?label=full%20size)](https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.js) | [![Minified Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.min.js?label=minified)](https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.min.js) | [![Gzipped Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.min.js?compression=gzip&label=gzipped)](https://unpkg.com/@nevware21/ts-utils/bundle/es6/umd/ts-utils.min.js)


## Bundle Size Impact

The @nevware21/ts-utils library is designed with size optimization as a primary goal. By replacing standard JavaScript methods with their ts-utils equivalents, you can significantly reduce your final bundle size through better minification.

### Core Size Metrics

| Import Method | Minified Size | Gzipped Size |
|---------------|---------------|--------------|
| Full Library  | ![Minified Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js?compression=none&label=minified) | ![Gzipped Size](https://img.badgesize.io/https://unpkg.com/@nevware21/ts-utils/bundle/es5/umd/ts-utils.min.js?compression=gzip&label=gzipped) |
| Tree-shaken (typical usage) | ~5-15 KB | ~2-5 KB |
| Individual functions (typical) | ~0.1-1 KB per function | ~0.1-0.6 KB per function |
| Individual functions (larger, see below) | ~1.5-5.5 KB per function | ~0.8-2.7 KB per function |

While the complete library is already small, the real advantage comes from tree-shaking and importing only what you need.

### Single Import Sizes

The size of a bundle which only imports one function, including the internal helpers it uses (minified with esbuild as ES2015). Most of the internal helpers are shared, so importing several functions costs less than the sum of their sizes.

Typical functions, eg. the type checks and the wrappers of the native functions:

| Function | Minified | Gzipped |
|----------|----------|---------|
| `isString`, `isArray`, `isFunction`, `objKeys`, `getLength` | ~0.05-0.15 KB | ~0.07-0.13 KB |
| `arrMap`, `arrIndexOf`, `arrFilter` | ~0.25-0.26 KB | ~0.18-0.19 KB |
| `strTrim`, `strUpper`, `strSlice`, `arrForEach` | ~0.31-0.45 KB | ~0.21-0.32 KB |
| `dumpObj`, `objForEachKey`, `getGlobal` | ~0.75-0.9 KB | ~0.43-0.52 KB |
| `objDefine`, `getLazy`, `getWindow`, `encodeAsBase64`, `arrUnion` | ~0.9-1.2 KB | ~0.46-0.66 KB |

Larger functions, which include a polyfill or the code to match the native behavior (eg. the iterator protocol, the handling of every kind of value, or the timer and microtask queues):

| Function | Minified | Gzipped | Why |
|----------|----------|---------|-----|
| `strEndsWith` / `strStartsWith` | ~1.4 KB | ~0.75 KB | The polyfill (with the native `IsRegExp` check) for runtimes without the native function, which the ES2015 build leaves out (see below) |
| `isPlainObject` | ~1.45 KB | ~0.76 KB | Identifies the plain objects of every realm and window |
| `scheduleTimeout` | ~1.75 KB | ~0.9 KB | The timer handler (`cancel()`, `refresh()`, `enabled`) and the timeout overrides |
| `createCustomError` | ~1.75 KB | ~0.94 KB | The class, its prototype chain and the `name` on every runtime |
| `newSymbol` | ~1.95 KB | ~0.99 KB | The `Symbol` polyfill for runtimes without it |
| `getKnownSymbol` | ~2.5 KB | ~1.26 KB | The well-known symbols, and the polyfill symbols without a native `Symbol` |
| `scheduleIdleCallback` | ~2.9 KB | ~1.38 KB | The `requestIdleCallback` fallback, which uses a timeout |
| `setValueByKey` | ~3.25 KB | ~1.64 KB | Creates the objects of the path, with the prototype pollution checks |
| `scheduleMicrotask` / `scheduleNextTick` | ~4.35-4.8 KB | ~2.1-2.25 KB | The fallback microtask queues (`Promise` or a timer) for runtimes without `queueMicrotask` / `process.nextTick` |
| `iterForOf` / `iterToArray` | ~4.2-4.7 KB | ~2.05-2.25 KB | The iterator protocol (closing the iterator and checking its results) and the emulated iterators for runtimes without `Symbol.iterator` |
| `arrFrom` | ~5 KB | ~2.4 KB | The `Array.from` polyfill, which reads an iterable or an array-like, which the ES2015 build leaves out (see below) |
| `objDeepCopy`, `objExtend`, `deepExtend` | ~5.25-5.45 KB | ~2.5-2.55 KB | The handlers for every kind of value, the identity map of the visited objects and the prototype pollution checks |
| `strMatchAll` | ~6.05 KB | ~2.9 KB | The `matchAll` polyfill, with its regular expression iterator |

Importing one of the larger functions also brings in most of what the related functions need, eg. the iterator helpers share the code of `iterForOf`, and `objExtend` and `deepExtend` share the code of `objDeepCopy`.

## Detailed Size Comparisons

The following table provides byte-level comparisons of common operations using native JavaScript versus @nevware21/ts-utils:

| Operation | Native JS (bytes) | With ts-utils (bytes) | Savings | Notes |
|-----------|------------------|----------------------|---------|-------|
| Type checking (isArray, isObject, etc.) | ~421 bytes | ~128 bytes | ~70% | Multiple type checks combined |
| Array operations (forEach, map, filter) | ~687 bytes | ~289 bytes | ~58% | Basic array iteration operations |
| Object property access | ~524 bytes | ~214 bytes | ~59% | Safe property access patterns |
| String manipulations | ~836 bytes | ~312 bytes | ~63% | Common string operations |
| DOM helpers | ~398 bytes | ~153 bytes | ~62% | Basic DOM checks and operations |

These measurements are for minified code and demonstrate the cumulative effect when these operations are used repeatedly throughout your codebase.

## Tree-Shaking Optimization

@nevware21/ts-utils is designed for optimal tree-shaking with modern bundlers:

```javascript
// Good: Import individual functions
import { isArray, arrForEach } from "@nevware21/ts-utils";

// Also good: a namespace import whose functions are called directly, eg. tsUtils.isArray(value)
import * as tsUtils from "@nevware21/ts-utils";

// Bad: passing the namespace object on, eg. fn(tsUtils), Object.keys(tsUtils) or tsUtils[name], keeps every function
```

A `require()` or a dynamic `import()` of the package can keep every function, depending on the bundler, so prefer a static import:

- `require()`: Rollup, Rolldown, Vite and esbuild keep every function, and webpack and Rspack only tree-shake a destructured `const { isArray } = require("@nevware21/ts-utils")`
- `import()`: esbuild keeps every function, and Rollup, Rolldown and Vite only tree-shake a destructured `const { isArray } = await import("@nevware21/ts-utils")`

For the size of a bundle with each bundler (webpack, Rspack, Rollup, Rolldown, Vite, esbuild and Parcel) and each build which it can select, see [Bundle Sizes by Bundler](./bundler-sizes.md).

### Module Size Breakdown

Each functional area's approximate contribution to bundle size when fully imported:

| Module | Approximate Size (minified) |
|--------|----------------------------|
| Type checking utilities | 2.8 KB |
| Array operations | 3.2 KB |
| Object utilities | 4.5 KB |
| String functions | 3.8 KB |
| Symbol polyfills | 1.6 KB |
| Math utilities | 1.2 KB |
| Timer functions | 2.3 KB |
| Environment detection | 1.8 KB |

## Common Usage Patterns and Their Size Impact

### Example 1: Type Checking and Array Operations

```javascript
// Native JS approach: ~512 bytes minified
function processItems(items) {
  if (Array.isArray(items) && items.length > 0) {
    for (let i = 0; i < items.length; i++) {
      if (items[i] && typeof items[i] === 'object' && !Array.isArray(items[i])) {
        // Process object
      }
    }
  }
}

// ts-utils approach: ~198 bytes minified (61% smaller)
import { isArray, arrForEach, isObject } from "@nevware21/ts-utils";

function processItems(items) {
  if (isArray(items) && items.length > 0) {
    arrForEach(items, item => {
      if (item && isObject(item)) {
        // Process object
      }
    });
  }
}
```

### Example 2: Object Property Safety

```javascript
// Native JS approach: ~389 bytes minified
function getNestedValue(obj) {
  if (obj && typeof obj === 'object' && 
      obj.data && typeof obj.data === 'object' && 
      obj.data.user && typeof obj.data.user === 'object' &&
      typeof obj.data.user.name === 'string') {
    return obj.data.user.name;
  }
  return null;
}

// ts-utils approach: ~142 bytes minified (64% smaller)
import { getValueByKey } from "@nevware21/ts-utils";

function getNestedValue(obj) {
  return getValueByKey(obj, ["data", "user", "name"]) || null;
}
```

## Advanced Size Optimization Strategies

1. **Selective Importing**: Only import the specific functions you need
   ```javascript
   // Instead of
   import { isArray, arrForEach, arrMap, arrFilter } from "@nevware21/ts-utils";
   
   // If you're only using one function frequently, import just that
   import { arrForEach } from "@nevware21/ts-utils";
   ```

2. **Function Reuse**: Reuse imported functions throughout your codebase rather than mixing approaches
   ```javascript
   // Consistent usage of isArray will maximize minification benefits
   import { isArray } from "@nevware21/ts-utils";
   
   // Use isArray consistently throughout your code instead of sometimes
   // using Array.isArray and sometimes using the imported function
   ```

3. **Bundle Analysis**: Use tools like Webpack Bundle Analyzer to identify size impact
   ```bash
   # Add as a dev dependency
   npm install --save-dev webpack-bundle-analyzer
   ```

4. **Consider Function Frequency**: Focus on replacing frequently used utility patterns
   ```javascript
   // If your code frequently checks object properties, using objHasOwnProperty
   // will yield greater size benefits than replacing rarely used operations
   ```

5. **Use the ES2015 or a Later Build**: If your app doesn't support ES5 runtimes, select the build of the latest version which all of your target runtimes support (ES2015, ES2020, ES2022 or ESNext) with its condition (see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils#using-the-es2015-and-later-builds) for each bundler's option), which leaves out the polyfills of the functions which its version and the versions before it added (see [Leaving Out the Polyfills](https://github.com/nevware21/ts-utils#leaving-out-the-polyfills) for the helpers)
   ```javascript
   // vite.config.js (or the conditions of webpack, esbuild or @rollup/plugin-node-resolve)
   import { defaultClientConditions } from "vite";  // Vite 6 or later

   export default {
       // or "es2015", "es2022" or "esnext"
       resolve: { conditions: ["es2020", ...defaultClientConditions] }
   };
   ```

   Minified with esbuild:

   | Imports | ES5 | ES2015 | ES2020 | ES2022 | ESNext |
   |---------|-----|--------|--------|--------|--------|
   | `strStartsWith` | ~1.4 KB | ~0.34 KB | ~0.34 KB | ~0.34 KB | ~0.34 KB |
   | `arrFrom` | ~5 KB | ~0.1 KB | ~0.1 KB | ~0.1 KB | ~0.1 KB |
   | `strMatchAll` | ~6 KB | ~5 KB | ~0.33 KB | ~0.33 KB | ~0.33 KB |
   | `strReplaceAll` | ~3.9 KB | ~2.9 KB | ~2.9 KB | ~0.34 KB | ~0.34 KB |
   | 57 commonly used helpers | ~15 KB | ~12.5 KB | ~8 KB | ~6.9 KB | ~6.9 KB |

   The polyfills of the functions which a later version added are still in a build (eg. `strReplaceAll`, ES2021, in the ES2020 build), and the ESNext build leaves out every one.

## Real-World Size Impact

In a typical medium-sized application (50-100KB minified JavaScript):

- **Light usage** of ts-utils (5-10 functions): ~1.5-3KB savings (~3-6%)
- **Moderate usage** (10-25 functions): ~3-7KB savings (~6-14%)  
- **Heavy usage** (25+ functions used throughout): ~7-15KB savings (~14-30%)

These savings compound with increased code size and repetition of utility patterns.

## Conclusion

While individual function replacements may seem to offer minimal savings (100-300 bytes), the cumulative effect across a modern web application can be substantial. The most significant benefits come from:

1. Consistent usage patterns throughout your codebase
2. Effective tree-shaking with specific imports
3. Focusing on replacing frequently used utility functions
4. Leveraging the minification benefits for repeated operations

By strategically incorporating ts-utils into your development workflow, you can achieve meaningful size optimizations while also gaining the benefits of a more consistent, cross-platform API.
