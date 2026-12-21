
<h1 align="center">@nevware21/ts-utils Documentation</h1>
<h2 align="center">Comprehensive TypeScript/JavaScript Utility Library</h2>

![GitHub Workflow Status (main)](https://img.shields.io/github/actions/workflow/status/nevware21/ts-utils/ci.yml?branch=main)
[![codecov](https://codecov.io/gh/nevware21/ts-utils/branch/main/graph/badge.svg?token=8YCAMUA7VB)](https://codecov.io/gh/nevware21/ts-utils)
[![npm version](https://badge.fury.io/js/%40nevware21%2Fts-utils.svg)](https://badge.fury.io/js/%40nevware21%2Fts-utils)
[![downloads](https://img.shields.io/npm/dt/%40nevware21/ts-utils.svg)](https://www.npmjs.com/package/%40nevware21/ts-utils)
[![downloads](https://img.shields.io/npm/dm/%40nevware21/ts-utils.svg)](https://www.npmjs.com/package/%40nevware21/ts-utils)
[![Sponsor](https://img.shields.io/badge/Sponsor-444444?logo=githubsponsors
)](https://github.com/sponsors/nevware21)

## Overview

This documentation site provides comprehensive guides and reference materials for `@nevware21/ts-utils`, a collection of general JavaScript functions written in TypeScript. These utilities help reduce code duplication, improve minification, and provide consistent functionality across different JavaScript environments.

If you find this library useful, please consider [sponsoring @nevware21](https://github.com/sponsors/nevware21) to support ongoing development and maintenance.

## Documentation Resources

### Getting Started
- **[Usage Guide](./usage-guide.md)** - Comprehensive guide with examples for using the library's features
- **[Installation and Setup](./usage-guide.md#installation)** - How to install and configure the library in your projects
- **[How a Bundler Selects a Build](./build-selection.md)** - How a bundler or Node selects the ES5 build or a later one from the package's `exports` and main fields
- **[Loading the Polyfills](./polyfills.md)** - How to load the polyfills bundles, with or without the polyfills loader (also inline), from your own site or a CDN (unpkg or jsDelivr) with the latest release or a specific version

### Reference
- **[API Documentation](./typedoc/index.html)** - Complete API reference generated from source code via TypeDoc
- **[Function Categories](https://github.com/nevware21/ts-utils/blob/main/README.md#documentation--api-reference)** - Categorized list of all functions with documentation links

### Advanced Topics
- **[Advanced Deep Copy Functionality](./advanced-deep-copy.md)** - Using custom handlers with deep copy operations
- **[Security Helpers](./security-helpers.md)** - Preventing prototype pollution during object copy and merge operations
- **[Performance and Minification Benefits](./usage-guide.md#performance-and-minification-benefits)** - Understanding how the library optimizes for performance
- **[Timeout Overrides](./timeout-overrides.md)** - Using Timeout overrides for custom scheduling behavior
- **[Bundle Size Optimization](./size-optimization.md)** - Detailed byte-level measurements and strategies for reducing bundle size
- **[Bundle Sizes by Bundler](./bundler-sizes.md)** - The size of a bundle which imports the package with webpack, Rspack, Rollup, Rolldown, Vite, esbuild and Parcel, for each build which the bundler can select

## Library Features

- TypeScript-first design with full type definitions
- Comprehensive test coverage across Node.js, browsers, and web workers
- Optimized for tree-shaking and minification
- Zero dependencies
- Cross-environment compatibility (Browser, Node.js, Web Workers)
- Extensive type checking utilities
- ESNext-aware inspection helpers for async iterables and integer range validation (for example isAsyncIterable() and isIntegerInRange())
- Modern ECMAScript features with backward compatibility
- Polyfill support for older environments

## Polyfill Information

Some polyfills are provided for simple backward compatibility to enable the utility functions in older environments. None of them are **installed** by the main module and most are **not exported**, it only uses them internally where the native function is missing. If you need them, you can:

1. Load a pre-packaged "polyfill" bundle (eg. `bundle/es5/ts-polyfills-utils.min.js`, or the non-minified `bundle/es5/ts-polyfills-utils.js`) with a script tag, from your own site or a CDN such as unpkg or jsDelivr (it installs the polyfills even when the page has an AMD loader), see [Loading the Polyfills](./polyfills.md)
2. Import it for its side effects from your own bundle, eg. `import "@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.js";` (the package marks the polyfills bundles as having side effects, so a bundler keeps the import)
3. Or provide your own alternative implementations

The full bundle (`bundle/es5/ts-polyfills-utils.js`) is for an ES5 runtime (eg. IE). For a runtime of a later ES version use the bundle of that version, which only installs the functions added after it, so it is smaller: `bundle/es6/ts-polyfills-utils-es2015.js`, `bundle/es2020/ts-polyfills-utils-es2020.js` or `bundle/es2022/ts-polyfills-utils-es2022.js` (each also has a minified `.min.js`). Load the bundle for your oldest target runtime first, and a later build (eg. ESNext) works on that runtime, as the bundle installs the functions whose polyfills the build leaves out, see [Polyfills](https://github.com/nevware21/ts-utils#polyfills). Or add the polyfills loader (`bundle/es5/ts-polyfills-utils-loader.min.js`) to the page with a script tag before its other scripts, which loads the bundle that the browser needs (or none) from its own location, or from the package's `bundle` folder in its script tag's `data-base-path` attribute (eg. on a CDN), which an inline loader (its code in the page's script tag) needs, as it then loads the minified bundles from there, see [With the Loader](./polyfills.md#with-the-loader).

A polyfills bundle only installs the functions which are missing (it doesn't replace an existing native function), see the [polyfill initializer](https://github.com/nevware21/ts-utils/blob/main/lib/src/internal/poly_install.ts) for the full list.

The ES2015, ES2020, ES2022 and ESNext builds leave out the polyfills of the functions which their version and the versions before it added, see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils#using-the-es2015-and-later-builds) for how to select one and the runtimes which each needs. A bundler which reads the package's `exports` selects one by its condition (`es2015`, `es2020`, `es2022` or `esnext`) and ignores the main fields (the `esnext` main field isn't a condition, and the `esnext` condition selects the ESNext build, not ES2015), see [How a Bundler Selects a Build](./build-selection.md).

## Frequently Asked Questions

### When should I use ts-utils instead of native methods?

You should consider using ts-utils when:
- You need consistent cross-environment behavior
- You want better minification for repeated operations
- You need backward compatibility with older browsers
- You're working with a large codebase and want consistent utility functions

### Does using ts-utils increase my bundle size?

No, ts-utils is designed with tree-shaking in mind. You only pay for what you import, and the minified versions of these functions are typically smaller than their native counterparts when used repeatedly.

### How do I contribute to ts-utils?

See our [Contributing Guide](https://github.com/nevware21/ts-utils/blob/main/CONTRIBUTING.md) for information on how to contribute.

## Support and Community

- **[GitHub Issues](https://github.com/nevware21/ts-utils/issues)** - Report bugs or request new features
- **[GitHub Discussions](https://github.com/nevware21/ts-utils/discussions)** - Discuss usage and ideas
- **[Stack Overflow](https://stackoverflow.com/questions/tagged/nevware21-ts-utils)** - Ask questions with the tag `nevware21-ts-utils`
