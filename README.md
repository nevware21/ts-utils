<h1 align="center">@nevware21/ts-utils</h1>
<h2 align="center">Comprehensive TypeScript/JavaScript Utility Library</h2>

![GitHub Workflow Status (main)](https://img.shields.io/github/actions/workflow/status/nevware21/ts-utils/ci.yml?branch=main)
[![codecov](https://codecov.io/gh/nevware21/ts-utils/branch/main/graph/badge.svg?token=8YCAMUA7VB)](https://codecov.io/gh/nevware21/ts-utils)
[![npm version](https://badge.fury.io/js/%40nevware21%2Fts-utils.svg)](https://badge.fury.io/js/%40nevware21%2Fts-utils)
[![downloads](https://img.shields.io/npm/dt/%40nevware21/ts-utils.svg)](https://www.npmjs.com/package/%40nevware21/ts-utils)
[![downloads](https://img.shields.io/npm/dm/%40nevware21/ts-utils.svg)](https://www.npmjs.com/package/%40nevware21/ts-utils)
[![Sponsor](https://img.shields.io/badge/Sponsor-444444?logo=githubsponsors
)](https://github.com/sponsors/nevware21)

## Overview

A comprehensive TypeScript/JavaScript utility library that provides:

- **Cross-Environment Support**: Works seamlessly in Node.js, browsers, and web workers
- **Helper Functions**: Extensive collection of utility functions for common operations
- **Type Checking**: Robust type checking utilities to improve code reliability
- **Optimized for Minification**: Function naming designed for better minification
- **Zero Dependencies**: Lightweight and self-contained
- **ECMAScript Support**: Supports modern JavaScript features across ES5 to ES2023, ensuring broad usability in various environments
- **Polyfills**: Uses built-in functions to support older environments, providing modern JavaScript features without sacrificing compatibility

If you find this library useful, please consider [sponsoring @nevware21](https://github.com/sponsors/nevware21) to support ongoing development and maintenance.

## Installation

```bash
npm install @nevware21/ts-utils --save
```

**Recommended Version Specification:**
```json
"@nevware21/ts-utils": ">= 0.21.5 < 2.x"
```

> Note: v0.x and v1.x maintain ES5 compatibility. Future v2.x releases will update the baseline to newer ECMAScript versions.

## Key Features

### Environment Utilities
- Global object detection and access
- Environment detection (Node.js, browser, web worker)
- Safe access to environment-specific APIs

### Type Checking
- Comprehensive type checking for all JavaScript types
- Value validation helpers
- Advanced type checks for promises, iterables, and more

### Array Helpers
- Safe array manipulation with polyfills for older environments
- Cross-environment array utilities
- Performance-optimized implementations

### Object Utilities
- Property manipulation
- Deep copy/extend
- Object transformation helpers
- Property selection and omission helpers
- Shallow defaults, conditional merges, and object diff helpers

### Security Helpers
- Safe iteration over own enumerable keys while skipping dangerous property names
- Built-in checks for prototype pollution keys such as `__proto__`, `constructor`, and `prototype`
- Guards to avoid writing to native prototype objects during object copy or merge operations

### String Manipulation & Encoding
- Case conversion (capitalized words, camelCase, kebab-case, snake_case)
- String transformation utilities
- Data encoding: Base64 (standard and URL-safe), Hexadecimal, URI
- Data decoding with ES5-compatible polyfill support
- HTML and JSON encoding for security
- Cross-environment compatibility with optimized implementations

### Function Helpers
- Function binding and proxying utilities
- Argument manipulation
- Function creation helpers

### Time and Performance
- Consistent timing APIs across environments
- Performance measurement utilities
- Scheduling helpers with automatic polyfills
- Microtask scheduling helpers that extend standard microtasks with cancellable handlers, with cross-runtime parity for Node.js, browsers, and web workers
- [Customizable timeout handling](https://nevware21.github.io/ts-utils/timeout-overrides.html) via package-level and global overrides

For advanced timeout customization options, including global overrides, see our [Timeout Overrides Guide](https://nevware21.github.io/ts-utils/timeout-overrides.html).

### And More
- Math utilities
- Symbol polyfills
- RegExp helpers
- Iterator utilities

## Documentation & API Reference

Visit our [documentation site](https://nevware21.github.io/ts-utils/) for comprehensive guides and references.
- Full API documentation is available [in the TypeDoc documentation](https://nevware21.github.io/ts-utils/typedoc/index.html).
- For practical examples and usage patterns, check out our [Usage Guide](https://nevware21.github.io/ts-utils/usage-guide.html).
- For how a bundler or Node selects the ES5 build or a later one from the package's `exports` and main fields, see [How a Bundler Selects a Build](https://nevware21.github.io/ts-utils/build-selection.html).
- For how to load the polyfills bundles, with or without the polyfills loader, from your own site or a CDN (unpkg or jsDelivr) with the latest release or a specific version, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html).
- For detailed documentation on creating and using custom deep copy handlers, see the [Advanced Deep Copy Handlers](https://nevware21.github.io/ts-utils/advanced-deep-copy.html) guide.

### Documentation Quick Links

| Category | Documentation |
|----------|---------------|
| Getting Started | [Usage Guide](https://nevware21.github.io/ts-utils/usage-guide.html), [How a Bundler Selects a Build](https://nevware21.github.io/ts-utils/build-selection.html), [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html) |
| Advanced Features | [Timeout Overrides](https://nevware21.github.io/ts-utils/timeout-overrides.html), [Deep Copy](https://nevware21.github.io/ts-utils/advanced-deep-copy.html), [Security Helpers](https://nevware21.github.io/ts-utils/security-helpers.html) |
| Performance | [Bundle Size Optimization](https://nevware21.github.io/ts-utils/size-optimization.html), [Bundle Sizes by Bundler](https://nevware21.github.io/ts-utils/bundler-sizes.html) |
| API Reference | [TypeDoc Documentation](https://nevware21.github.io/ts-utils/typedoc/index.html) |

### Available Utilities

Below is a categorized list of all available utilities with direct links to their documentation:

| Type                       | Functions / Helpers / Aliases / Polyfills
|----------------------------|---------------------------------------------------
| Runtime Environment Checks | <code>[getCancelIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/getCancelIdleCallback.html)(); [getDocument](https://nevware21.github.io/ts-utils/typedoc/functions/getDocument.html)(); [getGlobal](https://nevware21.github.io/ts-utils/typedoc/functions/getGlobal.html)(); [getHistory](https://nevware21.github.io/ts-utils/typedoc/functions/getHistory.html)(); [getIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/getIdleCallback.html)(); [getInst](https://nevware21.github.io/ts-utils/typedoc/functions/getInst.html)(); [getNavigator](https://nevware21.github.io/ts-utils/typedoc/functions/getNavigator.html)(); [getPerformance](https://nevware21.github.io/ts-utils/typedoc/functions/getPerformance.html)(); [getProcess](https://nevware21.github.io/ts-utils/typedoc/functions/getProcess.html)(); [getProcessNextTick](https://nevware21.github.io/ts-utils/typedoc/functions/getProcessNextTick.html)(); [getQueueMicrotask](https://nevware21.github.io/ts-utils/typedoc/functions/getQueueMicrotask.html)(); [getWindow](https://nevware21.github.io/ts-utils/typedoc/functions/getWindow.html)(); [hasDocument](https://nevware21.github.io/ts-utils/typedoc/functions/hasDocument.html)(); [hasHistory](https://nevware21.github.io/ts-utils/typedoc/functions/hasHistory.html)(); [hasNavigator](https://nevware21.github.io/ts-utils/typedoc/functions/hasNavigator.html)(); [hasPerformance](https://nevware21.github.io/ts-utils/typedoc/functions/hasPerformance.html)(); [hasProcessNextTick](https://nevware21.github.io/ts-utils/typedoc/functions/hasProcessNextTick.html)(); [hasQueueMicrotask](https://nevware21.github.io/ts-utils/typedoc/functions/hasQueueMicrotask.html)(); [hasWindow](https://nevware21.github.io/ts-utils/typedoc/functions/hasWindow.html)(); [isNode](https://nevware21.github.io/ts-utils/typedoc/functions/isNode.html)(); [isWebWorker](https://nevware21.github.io/ts-utils/typedoc/functions/isWebWorker.html)(); [hasIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/hasIdleCallback.html)(); [lazySafeGetInst](https://nevware21.github.io/ts-utils/typedoc/functions/lazySafeGetInst.html)(); </code>
| Type Identity              | <code>[isArray](https://nevware21.github.io/ts-utils/typedoc/functions/isArray.html)(); [isArrayLike](https://nevware21.github.io/ts-utils/typedoc/functions/isArrayLike.html)(); [isArrayBuffer](https://nevware21.github.io/ts-utils/typedoc/functions/isArrayBuffer.html)(); [isAsyncFunction](https://nevware21.github.io/ts-utils/typedoc/functions/isAsyncFunction.html)(); [isAsyncGenerator](https://nevware21.github.io/ts-utils/typedoc/functions/isAsyncGenerator.html)(); [isAsyncIterable](https://nevware21.github.io/ts-utils/typedoc/functions/isAsyncIterable.html)(); [isBigInt](https://nevware21.github.io/ts-utils/typedoc/functions/isBigInt.html)(); [isBlob](https://nevware21.github.io/ts-utils/typedoc/functions/isBlob.html)(); [isBoolean](https://nevware21.github.io/ts-utils/typedoc/functions/isBoolean.html)(); [isConstructor](https://nevware21.github.io/ts-utils/typedoc/functions/isConstructor.html)(); [isDate](https://nevware21.github.io/ts-utils/typedoc/functions/isDate.html)(); [isElement](https://nevware21.github.io/ts-utils/typedoc/functions/isElement.html)(); [isElementLike](https://nevware21.github.io/ts-utils/typedoc/functions/isElementLike.html)(); [isError](https://nevware21.github.io/ts-utils/typedoc/functions/isError.html)(); [isFile](https://nevware21.github.io/ts-utils/typedoc/functions/isFile.html)(); [isFiniteNumber](https://nevware21.github.io/ts-utils/typedoc/functions/isFiniteNumber.html)(); [isFormData](https://nevware21.github.io/ts-utils/typedoc/functions/isFormData.html)(); [isFunction](https://nevware21.github.io/ts-utils/typedoc/functions/isFunction.html)(); [isGenerator](https://nevware21.github.io/ts-utils/typedoc/functions/isGenerator.html)(); [isInteger](https://nevware21.github.io/ts-utils/typedoc/functions/isInteger.html)(); [isIntegerInRange](https://nevware21.github.io/ts-utils/typedoc/functions/isIntegerInRange.html)(); [isIterable](https://nevware21.github.io/ts-utils/typedoc/functions/isIterable.html)(); [isIterator](https://nevware21.github.io/ts-utils/typedoc/functions/isIterator.html)(); [isMap](https://nevware21.github.io/ts-utils/typedoc/functions/isMap.html)(); [isMapLike](https://nevware21.github.io/ts-utils/typedoc/functions/isMapLike.html)(); [isNativeFn](https://nevware21.github.io/ts-utils/typedoc/functions/isNativeFn.html)(); [isNullOrUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isNullOrUndefined.html)(); [isNumber](https://nevware21.github.io/ts-utils/typedoc/functions/isNumber.html)(); [isObject](https://nevware21.github.io/ts-utils/typedoc/functions/isObject.html)(); [isPlainObject](https://nevware21.github.io/ts-utils/typedoc/functions/isPlainObject.html)(); [isPrimitive](https://nevware21.github.io/ts-utils/typedoc/functions/isPrimitive.html)(); [isPrimitiveType](https://nevware21.github.io/ts-utils/typedoc/functions/isPrimitiveType.html)(); [isPromise](https://nevware21.github.io/ts-utils/typedoc/functions/isPromise.html)(); [isPromiseLike](https://nevware21.github.io/ts-utils/typedoc/functions/isPromiseLike.html)(); [isRegExp](https://nevware21.github.io/ts-utils/typedoc/functions/isRegExp.html)(); [isSet](https://nevware21.github.io/ts-utils/typedoc/functions/isSet.html)(); [isSetLike](https://nevware21.github.io/ts-utils/typedoc/functions/isSetLike.html)(); [isStrictNullOrUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isStrictNullOrUndefined.html)(); [isStrictUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isStrictUndefined.html)(); [isString](https://nevware21.github.io/ts-utils/typedoc/functions/isString.html)(); [isStringObject](https://nevware21.github.io/ts-utils/typedoc/functions/isStringObject.html)(); [isStringLike](https://nevware21.github.io/ts-utils/typedoc/functions/isStringLike.html)(); [isThenable](https://nevware21.github.io/ts-utils/typedoc/functions/isThenable.html)(); [isTypeof](https://nevware21.github.io/ts-utils/typedoc/functions/isTypeof.html)(); [isUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isUndefined.html)(); [isWeakMap](https://nevware21.github.io/ts-utils/typedoc/functions/isWeakMap.html)(); [isWeakSet](https://nevware21.github.io/ts-utils/typedoc/functions/isWeakSet.html)();</code>
| Value Check                | <code>[hasValue](https://nevware21.github.io/ts-utils/typedoc/functions/hasValue.html)(); [isDefined](https://nevware21.github.io/ts-utils/typedoc/functions/isDefined.html)(); [isEmpty](https://nevware21.github.io/ts-utils/typedoc/functions/isEmpty.html)(); [isNotTruthy](https://nevware21.github.io/ts-utils/typedoc/functions/isNotTruthy.html)(); [isNullOrUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isNullOrUndefined.html)(); [isStrictNullOrUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isStrictNullOrUndefined.html)(); [isStrictUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isStrictUndefined.html)(); [isTruthy](https://nevware21.github.io/ts-utils/typedoc/functions/isTruthy.html)(); [isUndefined](https://nevware21.github.io/ts-utils/typedoc/functions/isUndefined.html)();</code>
| Value                      | <code>[getValueByKey](https://nevware21.github.io/ts-utils/typedoc/functions/getValueByKey.html)(); [setValueByKey](https://nevware21.github.io/ts-utils/typedoc/functions/setValueByKey.html)(); [getValueByIter](https://nevware21.github.io/ts-utils/typedoc/functions/getValueByIter.html)(); [setValueByIter](https://nevware21.github.io/ts-utils/typedoc/functions/setValueByIter.html)(); [encodeAsJson](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsJson.html)(); [encodeAsHtml](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsHtml.html)(); [asString](https://nevware21.github.io/ts-utils/typedoc/functions/asString.html)(); [getIntValue](https://nevware21.github.io/ts-utils/typedoc/functions/getIntValue.html)(); [normalizeJsName](https://nevware21.github.io/ts-utils/typedoc/functions/normalizeJsName.html)();</code>
| &nbsp;                     | &nbsp;
| Array                      | <code>[arrAppend](https://nevware21.github.io/ts-utils/typedoc/functions/arrAppend.html)(); [arrConcat](https://nevware21.github.io/ts-utils/typedoc/functions/arrConcat.html)(); [arrAt](https://nevware21.github.io/ts-utils/typedoc/functions/arrAt.html)(); [arrChunk](https://nevware21.github.io/ts-utils/typedoc/functions/arrChunk.html)(); [arrCompact](https://nevware21.github.io/ts-utils/typedoc/functions/arrCompact.html)(); [arrContains](https://nevware21.github.io/ts-utils/typedoc/functions/arrContains.html)(); [arrDifference](https://nevware21.github.io/ts-utils/typedoc/functions/arrDifference.html)(); [arrDrop](https://nevware21.github.io/ts-utils/typedoc/functions/arrDrop.html)(); [arrDropWhile](https://nevware21.github.io/ts-utils/typedoc/functions/arrDropWhile.html)(); [arrEvery](https://nevware21.github.io/ts-utils/typedoc/functions/arrEvery.html)(); [arrFilter](https://nevware21.github.io/ts-utils/typedoc/functions/arrFilter.html)(); [arrFill](https://nevware21.github.io/ts-utils/typedoc/functions/arrFill.html)(); [arrFind](https://nevware21.github.io/ts-utils/typedoc/functions/arrFind.html)(); [arrFindIndex](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindIndex.html)(); [arrFindLast](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindLast.html)(); [arrFindLastIndex](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindLastIndex.html)(); [arrFlatMap](https://nevware21.github.io/ts-utils/typedoc/functions/arrFlatMap.html)(); [arrFlatten](https://nevware21.github.io/ts-utils/typedoc/functions/arrFlatten.html)(); [arrForEach](https://nevware21.github.io/ts-utils/typedoc/functions/arrForEach.html)(); [arrFrom](https://nevware21.github.io/ts-utils/typedoc/functions/arrFrom.html)(); [arrGroupBy](https://nevware21.github.io/ts-utils/typedoc/functions/arrGroupBy.html)(); [arrIncludes](https://nevware21.github.io/ts-utils/typedoc/functions/arrIncludes.html)(); [arrIndexKeys](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexKeys.html)(); [arrIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexOf.html)(); [arrIndexOfSubset](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexOfSubset.html)(); [arrIntersection](https://nevware21.github.io/ts-utils/typedoc/functions/arrIntersection.html)(); [arrKeys](https://nevware21.github.io/ts-utils/typedoc/functions/arrKeys.html)(); [arrLastIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/arrLastIndexOf.html)(); [arrLastIndexOfSubset](https://nevware21.github.io/ts-utils/typedoc/functions/arrLastIndexOfSubset.html)(); [arrMap](https://nevware21.github.io/ts-utils/typedoc/functions/arrMap.html)(); [arrPartition](https://nevware21.github.io/ts-utils/typedoc/functions/arrPartition.html)(); [arrReduce](https://nevware21.github.io/ts-utils/typedoc/functions/arrReduce.html)(); [arrReverse](https://nevware21.github.io/ts-utils/typedoc/functions/arrReverse.html)(); [arrRotate](https://nevware21.github.io/ts-utils/typedoc/functions/arrRotate.html)(); [arrSample](https://nevware21.github.io/ts-utils/typedoc/functions/arrSample.html)(); [arrShuffle](https://nevware21.github.io/ts-utils/typedoc/functions/arrShuffle.html)(); [arrSlice](https://nevware21.github.io/ts-utils/typedoc/functions/arrSlice.html)(); [arrSome](https://nevware21.github.io/ts-utils/typedoc/functions/arrSome.html)(); [arrTake](https://nevware21.github.io/ts-utils/typedoc/functions/arrTake.html)(); [arrTakeWhile](https://nevware21.github.io/ts-utils/typedoc/functions/arrTakeWhile.html)(); [arrUnion](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnion.html)(); [arrUnique](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnique.html)(); [arrUnzip](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnzip.html)(); [arrWith](https://nevware21.github.io/ts-utils/typedoc/functions/arrWith.html)(); [arrZip](https://nevware21.github.io/ts-utils/typedoc/functions/arrZip.html)(); [getLength](https://nevware21.github.io/ts-utils/typedoc/functions/getLength.html)(); [isArray](https://nevware21.github.io/ts-utils/typedoc/functions/isArray.html)();<br/>[polyIsArray](https://nevware21.github.io/ts-utils/typedoc/functions/polyIsArray.html)(); [polyArrIncludes](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrIncludes.html)(); [polyArrFind](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFind.html)(); [polyArrFindIndex](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFindIndex.html)(); [polyArrFindLast](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFindLast.html)(); [polyArrFindLastIndex](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFindLastIndex.html)(); [polyArrFrom](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFrom.html)(); [polyArrAt](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrAt.html)(); [polyArrFill](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFill.html)(); [polyArrFlatMap](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrFlatMap.html)(); [polyArrWith](https://nevware21.github.io/ts-utils/typedoc/functions/polyArrWith.html)(); </code>
| ArrayLike                  | <code>[arrAt](https://nevware21.github.io/ts-utils/typedoc/functions/arrAt.html)(); [arrChunk](https://nevware21.github.io/ts-utils/typedoc/functions/arrChunk.html)(); [arrCompact](https://nevware21.github.io/ts-utils/typedoc/functions/arrCompact.html)(); [arrContains](https://nevware21.github.io/ts-utils/typedoc/functions/arrContains.html)(); [arrDifference](https://nevware21.github.io/ts-utils/typedoc/functions/arrDifference.html)(); [arrDrop](https://nevware21.github.io/ts-utils/typedoc/functions/arrDrop.html)(); [arrDropWhile](https://nevware21.github.io/ts-utils/typedoc/functions/arrDropWhile.html)(); [arrEvery](https://nevware21.github.io/ts-utils/typedoc/functions/arrEvery.html)(); [arrFilter](https://nevware21.github.io/ts-utils/typedoc/functions/arrFilter.html)(); [arrFill](https://nevware21.github.io/ts-utils/typedoc/functions/arrFill.html)(); [arrFind](https://nevware21.github.io/ts-utils/typedoc/functions/arrFind.html)(); [arrFindIndex](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindIndex.html)(); [arrFindLast](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindLast.html)(); [arrFindLastIndex](https://nevware21.github.io/ts-utils/typedoc/functions/arrFindLastIndex.html)(); [arrFlatten](https://nevware21.github.io/ts-utils/typedoc/functions/arrFlatten.html)(); [arrForEach](https://nevware21.github.io/ts-utils/typedoc/functions/arrForEach.html)(); [arrFrom](https://nevware21.github.io/ts-utils/typedoc/functions/arrFrom.html)(); [arrGroupBy](https://nevware21.github.io/ts-utils/typedoc/functions/arrGroupBy.html)(); [arrIncludes](https://nevware21.github.io/ts-utils/typedoc/functions/arrIncludes.html)(); [arrIndexKeys](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexKeys.html)(); [arrIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexOf.html)(); [arrIndexOfSubset](https://nevware21.github.io/ts-utils/typedoc/functions/arrIndexOfSubset.html)(); [arrIntersection](https://nevware21.github.io/ts-utils/typedoc/functions/arrIntersection.html)(); [arrKeys](https://nevware21.github.io/ts-utils/typedoc/functions/arrKeys.html)(); [arrLastIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/arrLastIndexOf.html)(); [arrLastIndexOfSubset](https://nevware21.github.io/ts-utils/typedoc/functions/arrLastIndexOfSubset.html)(); [arrMap](https://nevware21.github.io/ts-utils/typedoc/functions/arrMap.html)(); [arrPartition](https://nevware21.github.io/ts-utils/typedoc/functions/arrPartition.html)(); [arrReduce](https://nevware21.github.io/ts-utils/typedoc/functions/arrReduce.html)(); [arrReverse](https://nevware21.github.io/ts-utils/typedoc/functions/arrReverse.html)(); [arrRotate](https://nevware21.github.io/ts-utils/typedoc/functions/arrRotate.html)(); [arrSample](https://nevware21.github.io/ts-utils/typedoc/functions/arrSample.html)(); [arrShuffle](https://nevware21.github.io/ts-utils/typedoc/functions/arrShuffle.html)(); [arrSlice](https://nevware21.github.io/ts-utils/typedoc/functions/arrSlice.html)(); [arrSome](https://nevware21.github.io/ts-utils/typedoc/functions/arrSome.html)(); [arrTake](https://nevware21.github.io/ts-utils/typedoc/functions/arrTake.html)(); [arrTakeWhile](https://nevware21.github.io/ts-utils/typedoc/functions/arrTakeWhile.html)(); [arrUnion](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnion.html)(); [arrUnique](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnique.html)(); [arrUnzip](https://nevware21.github.io/ts-utils/typedoc/functions/arrUnzip.html)(); [arrWith](https://nevware21.github.io/ts-utils/typedoc/functions/arrWith.html)(); [arrZip](https://nevware21.github.io/ts-utils/typedoc/functions/arrZip.html)(); [getLength](https://nevware21.github.io/ts-utils/typedoc/functions/getLength.html)(); [objEntries](https://nevware21.github.io/ts-utils/typedoc/functions/objEntries.html)(); [objValues](https://nevware21.github.io/ts-utils/typedoc/functions/objValues.html)();</code>
| DOM                        | <code>[isElement](https://nevware21.github.io/ts-utils/typedoc/functions/isElement.html)(); [isElementLike](https://nevware21.github.io/ts-utils/typedoc/functions/isElementLike.html)();</code>
| Enum                       | <code>[createEnum](https://nevware21.github.io/ts-utils/typedoc/functions/createEnum.html)(); [createEnumKeyMap](https://nevware21.github.io/ts-utils/typedoc/functions/createEnumKeyMap.html)(); [createEnumValueMap](https://nevware21.github.io/ts-utils/typedoc/functions/createEnumValueMap.html)(); [createSimpleMap](https://nevware21.github.io/ts-utils/typedoc/functions/createSimpleMap.html)(); [createTypeMap](https://nevware21.github.io/ts-utils/typedoc/functions/createTypeMap.html)();</code>
| Error                      | <code>[createCustomError](https://nevware21.github.io/ts-utils/typedoc/functions/createCustomError.html)(); [isError](https://nevware21.github.io/ts-utils/typedoc/functions/isError.html)(); [throwError](https://nevware21.github.io/ts-utils/typedoc/functions/throwError.html)(); [throwRangeError](https://nevware21.github.io/ts-utils/typedoc/functions/throwRangeError.html)(); [throwTypeError](https://nevware21.github.io/ts-utils/typedoc/functions/throwTypeError.html)(); [throwUnsupported](https://nevware21.github.io/ts-utils/typedoc/functions/throwUnsupported.html)();</code>
| Function                   | <code>[fnApply](https://nevware21.github.io/ts-utils/typedoc/functions/fnApply.html)(); [fnBind](https://nevware21.github.io/ts-utils/typedoc/functions/fnBind.html)(); [fnBindArgs](https://nevware21.github.io/ts-utils/typedoc/functions/fnBindArgs.html)(); [fnCall](https://nevware21.github.io/ts-utils/typedoc/functions/fnCall.html)(); [createFnDeferredProxy](https://nevware21.github.io/ts-utils/typedoc/functions/createFnDeferredProxy.html)(); [createProxyFuncs](https://nevware21.github.io/ts-utils/typedoc/functions/createProxyFuncs.html)(); [isConstructor](https://nevware21.github.io/ts-utils/typedoc/functions/isConstructor.html)(); [isNativeFn](https://nevware21.github.io/ts-utils/typedoc/functions/isNativeFn.html)(); [readArgs](https://nevware21.github.io/ts-utils/typedoc/functions/readArgs.html)();</code>
| Idle                       | <code>[getCancelIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/getCancelIdleCallback.html)(); [getIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/getIdleCallback.html)(); [hasIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/hasIdleCallback.html)(); [setDefaultIdleTimeout](https://nevware21.github.io/ts-utils/typedoc/functions/setDefaultIdleTimeout.html)(); [setDefaultMaxExecutionTime](https://nevware21.github.io/ts-utils/typedoc/functions/setDefaultMaxExecutionTime.html)(); </code>
| Iterator                   | <code>[createArrayIterator](https://nevware21.github.io/ts-utils/typedoc/functions/createArrayIterator.html)(); [createIterator](https://nevware21.github.io/ts-utils/typedoc/functions/createIterator.html)(); [createIterable](https://nevware21.github.io/ts-utils/typedoc/functions/createIterable.html)(); [createIterableIterator](https://nevware21.github.io/ts-utils/typedoc/functions/createIterableIterator.html)(); [createRangeIterator](https://nevware21.github.io/ts-utils/typedoc/functions/createRangeIterator.html)(); [iterForOf](https://nevware21.github.io/ts-utils/typedoc/functions/iterForOf.html)(); [iterMap](https://nevware21.github.io/ts-utils/typedoc/functions/iterMap.html)(); [iterFilter](https://nevware21.github.io/ts-utils/typedoc/functions/iterFilter.html)(); [iterTake](https://nevware21.github.io/ts-utils/typedoc/functions/iterTake.html)(); [iterReduce](https://nevware21.github.io/ts-utils/typedoc/functions/iterReduce.html)(); [iterSome](https://nevware21.github.io/ts-utils/typedoc/functions/iterSome.html)(); [iterEvery](https://nevware21.github.io/ts-utils/typedoc/functions/iterEvery.html)(); [iterToArray](https://nevware21.github.io/ts-utils/typedoc/functions/iterToArray.html)(); [iterUnion](https://nevware21.github.io/ts-utils/typedoc/functions/iterUnion.html)(); [iterIntersection](https://nevware21.github.io/ts-utils/typedoc/functions/iterIntersection.html)(); [iterDifference](https://nevware21.github.io/ts-utils/typedoc/functions/iterDifference.html)(); [isAsyncIterable](https://nevware21.github.io/ts-utils/typedoc/functions/isAsyncIterable.html)(); [isIterable](https://nevware21.github.io/ts-utils/typedoc/functions/isIterable.html)(); [isIterator](https://nevware21.github.io/ts-utils/typedoc/functions/isIterator.html)(); [makeIterable](https://nevware21.github.io/ts-utils/typedoc/functions/makeIterable.html)(); [arrAppend](https://nevware21.github.io/ts-utils/typedoc/functions/arrAppend.html)(); [arrFrom](https://nevware21.github.io/ts-utils/typedoc/functions/arrFrom.html)(); [arrToMap](https://nevware21.github.io/ts-utils/typedoc/functions/arrToMap.html)();</code>
| Number                     | <code>[getIntValue](https://nevware21.github.io/ts-utils/typedoc/functions/getIntValue.html)(); [isInteger](https://nevware21.github.io/ts-utils/typedoc/functions/isInteger.html)(); [isIntegerInRange](https://nevware21.github.io/ts-utils/typedoc/functions/isIntegerInRange.html)(); [isFiniteNumber](https://nevware21.github.io/ts-utils/typedoc/functions/isFiniteNumber.html)(); [isNumber](https://nevware21.github.io/ts-utils/typedoc/functions/isNumber.html)();</code>
| Math                       | <code>[mathAbs](https://nevware21.github.io/ts-utils/typedoc/functions/mathAbs.html)(); [mathAcos](https://nevware21.github.io/ts-utils/typedoc/functions/mathAcos.html)(); [mathAsin](https://nevware21.github.io/ts-utils/typedoc/functions/mathAsin.html)(); [mathAtan](https://nevware21.github.io/ts-utils/typedoc/functions/mathAtan.html)(); [mathAtan2](https://nevware21.github.io/ts-utils/typedoc/functions/mathAtan2.html)(); [mathCeil](https://nevware21.github.io/ts-utils/typedoc/functions/mathCeil.html)(); [mathCos](https://nevware21.github.io/ts-utils/typedoc/functions/mathCos.html)(); [mathExp](https://nevware21.github.io/ts-utils/typedoc/functions/mathExp.html)(); [mathFloor](https://nevware21.github.io/ts-utils/typedoc/functions/mathFloor.html)(); [mathLog](https://nevware21.github.io/ts-utils/typedoc/functions/mathLog.html)(); [mathMax](https://nevware21.github.io/ts-utils/typedoc/functions/mathMax.html)(); [mathMin](https://nevware21.github.io/ts-utils/typedoc/functions/mathMin.html)(); [mathPow](https://nevware21.github.io/ts-utils/typedoc/functions/mathPow.html)(); [mathRandom](https://nevware21.github.io/ts-utils/typedoc/functions/mathRandom.html)(); [mathRound](https://nevware21.github.io/ts-utils/typedoc/functions/mathRound.html)(); [mathSin](https://nevware21.github.io/ts-utils/typedoc/functions/mathSin.html)(); [mathSqrt](https://nevware21.github.io/ts-utils/typedoc/functions/mathSqrt.html)(); [mathTan](https://nevware21.github.io/ts-utils/typedoc/functions/mathTan.html)(); [mathToInt](https://nevware21.github.io/ts-utils/typedoc/functions/mathToInt.html)(); [mathTrunc](https://nevware21.github.io/ts-utils/typedoc/functions/mathTrunc.html)();</code>
| Object                     | <code>[deepExtend](https://nevware21.github.io/ts-utils/typedoc/functions/deepExtend.html)(); [forEachOwnKey](https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html)(); [forEachOwnKeySafe](https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html)(); [isObject](https://nevware21.github.io/ts-utils/typedoc/functions/isObject.html)(); [isUnsafePropKey](https://nevware21.github.io/ts-utils/typedoc/functions/isUnsafePropKey.html)(); [isUnsafeTarget](https://nevware21.github.io/ts-utils/typedoc/functions/isUnsafeTarget.html)(); [objAssign](https://nevware21.github.io/ts-utils/typedoc/functions/objAssign.html)(); [objCopyProps](https://nevware21.github.io/ts-utils/typedoc/functions/objCopyProps.html)(); [objCreate](https://nevware21.github.io/ts-utils/typedoc/functions/objCreate.html)(); [objDeepCopy](https://nevware21.github.io/ts-utils/typedoc/functions/objDeepCopy.html)(); [arrayDeepCopyHandler](https://nevware21.github.io/ts-utils/typedoc/functions/arrayDeepCopyHandler.html)(); [dateDeepCopyHandler](https://nevware21.github.io/ts-utils/typedoc/functions/dateDeepCopyHandler.html)(); [functionDeepCopyHandler](https://nevware21.github.io/ts-utils/typedoc/functions/functionDeepCopyHandler.html)(); [plainObjDeepCopyHandler](https://nevware21.github.io/ts-utils/typedoc/functions/plainObjDeepCopyHandler.html)(); [objDeepFreeze](https://nevware21.github.io/ts-utils/typedoc/functions/objDeepFreeze.html)(); [objDefaults](https://nevware21.github.io/ts-utils/typedoc/functions/objDefaults.html)(); [objDefine](https://nevware21.github.io/ts-utils/typedoc/functions/objDefine.html)(); [objDefineAccessors](https://nevware21.github.io/ts-utils/typedoc/functions/objDefineAccessors.html)(); [objDefineGet](https://nevware21.github.io/ts-utils/typedoc/functions/objDefineGet.html)(); [objDefineProp](https://nevware21.github.io/ts-utils/typedoc/functions/objDefineProp.html)(); [objDefineProps](https://nevware21.github.io/ts-utils/typedoc/functions/objDefineProps.html)(); [objDefineProperties](https://nevware21.github.io/ts-utils/typedoc/functions/objDefineProperties.html)(); [objDiff](https://nevware21.github.io/ts-utils/typedoc/functions/objDiff.html)(); [objEntries](https://nevware21.github.io/ts-utils/typedoc/functions/objEntries.html)(); [objExtend](https://nevware21.github.io/ts-utils/typedoc/functions/objExtend.html)(); [objForEachKey](https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html)(); [objForEachKeySafe](https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKeySafe.html)(); [objFreeze](https://nevware21.github.io/ts-utils/typedoc/functions/objFreeze.html)(); [objFromEntries](https://nevware21.github.io/ts-utils/typedoc/functions/objFromEntries.html)(); [objGetOwnPropertyDescriptor](https://nevware21.github.io/ts-utils/typedoc/functions/objGetOwnPropertyDescriptor.html)(); [objGetOwnPropertyDescriptors](https://nevware21.github.io/ts-utils/typedoc/functions/objGetOwnPropertyDescriptors.html)(); [objGetOwnPropertyNames](https://nevware21.github.io/ts-utils/typedoc/functions/objGetOwnPropertyNames.html)(); [objGetOwnPropertySymbols](https://nevware21.github.io/ts-utils/typedoc/functions/objGetOwnPropertySymbols.html)(); [objHasOwn](https://nevware21.github.io/ts-utils/typedoc/functions/objHasOwn.html)(); [objHasOwnProperty](https://nevware21.github.io/ts-utils/typedoc/functions/objHasOwnProperty.html)(); [objIs](https://nevware21.github.io/ts-utils/typedoc/functions/objIs.html)(); [objIsExtensible](https://nevware21.github.io/ts-utils/typedoc/functions/objIsExtensible.html)(); [objIsFrozen](https://nevware21.github.io/ts-utils/typedoc/functions/objIsFrozen.html)(); [objIsSealed](https://nevware21.github.io/ts-utils/typedoc/functions/objIsSealed.html)(); [objKeys](https://nevware21.github.io/ts-utils/typedoc/functions/objKeys.html)(); [objMapValues](https://nevware21.github.io/ts-utils/typedoc/functions/objMapValues.html)(); [objMergeIf](https://nevware21.github.io/ts-utils/typedoc/functions/objMergeIf.html)(); [objOmit](https://nevware21.github.io/ts-utils/typedoc/functions/objOmit.html)(); [objOmitBy](https://nevware21.github.io/ts-utils/typedoc/functions/objOmitBy.html)(); [objPick](https://nevware21.github.io/ts-utils/typedoc/functions/objPick.html)(); [objPickBy](https://nevware21.github.io/ts-utils/typedoc/functions/objPickBy.html)(); [objPreventExtensions](https://nevware21.github.io/ts-utils/typedoc/functions/objPreventExtensions.html)(); [objPropertyIsEnumerable](https://nevware21.github.io/ts-utils/typedoc/functions/objPropertyIsEnumerable.html)(); [objSeal](https://nevware21.github.io/ts-utils/typedoc/functions/objSeal.html)(); [objGetPrototypeOf](https://nevware21.github.io/ts-utils/typedoc/functions/objGetPrototypeOf.html)(); [objSetPrototypeOf](https://nevware21.github.io/ts-utils/typedoc/functions/objSetPrototypeOf.html)(); [objToString](https://nevware21.github.io/ts-utils/typedoc/functions/objToString.html)(); [objValues](https://nevware21.github.io/ts-utils/typedoc/functions/objValues.html)();<br/>[polyObjEntries](https://nevware21.github.io/ts-utils/typedoc/functions/polyObjEntries.html)(); [polyObjHasOwn](https://nevware21.github.io/ts-utils/typedoc/functions/polyObjHasOwn.html)(); [polyObjIs](https://nevware21.github.io/ts-utils/typedoc/functions/polyObjIs.html)(); [polyObjKeys](https://nevware21.github.io/ts-utils/typedoc/functions/polyObjKeys.html)();</code>
| String                     | <code>[asString](https://nevware21.github.io/ts-utils/typedoc/functions/asString.html)(); [getLength](https://nevware21.github.io/ts-utils/typedoc/functions/getLength.html)(); [isString](https://nevware21.github.io/ts-utils/typedoc/functions/isString.html)(); [isStringObject](https://nevware21.github.io/ts-utils/typedoc/functions/isStringObject.html)(); [isStringLike](https://nevware21.github.io/ts-utils/typedoc/functions/isStringLike.html)(); [strAt](https://nevware21.github.io/ts-utils/typedoc/functions/strAt.html)(); [strCount](https://nevware21.github.io/ts-utils/typedoc/functions/strCount.html)(); [strEndsWith](https://nevware21.github.io/ts-utils/typedoc/functions/strEndsWith.html)(); [strEndsWithAny](https://nevware21.github.io/ts-utils/typedoc/functions/strEndsWithAny.html)(); [strIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/strIndexOf.html)(); [strIsNullOrEmpty](https://nevware21.github.io/ts-utils/typedoc/functions/strIsNullOrEmpty.html)(); [strIsNullOrWhiteSpace](https://nevware21.github.io/ts-utils/typedoc/functions/strIsNullOrWhiteSpace.html)(); [strLastIndexOf](https://nevware21.github.io/ts-utils/typedoc/functions/strLastIndexOf.html)(); [strLeft](https://nevware21.github.io/ts-utils/typedoc/functions/strLeft.html)(); [strMatchAll](https://nevware21.github.io/ts-utils/typedoc/functions/strMatchAll.html)(); [strNormalizeNewlines](https://nevware21.github.io/ts-utils/typedoc/functions/strNormalizeNewlines.html)(); [strPadEnd](https://nevware21.github.io/ts-utils/typedoc/functions/strPadEnd.html)(); [strPadStart](https://nevware21.github.io/ts-utils/typedoc/functions/strPadStart.html)(); [strRepeat](https://nevware21.github.io/ts-utils/typedoc/functions/strRepeat.html)(); [strReplace](https://nevware21.github.io/ts-utils/typedoc/functions/strReplace.html)(); [strReplaceAll](https://nevware21.github.io/ts-utils/typedoc/functions/strReplaceAll.html)(); [strRight](https://nevware21.github.io/ts-utils/typedoc/functions/strRight.html)(); [strSlice](https://nevware21.github.io/ts-utils/typedoc/functions/strSlice.html)(); [strSplit](https://nevware21.github.io/ts-utils/typedoc/functions/strSplit.html)(); [strStartsWith](https://nevware21.github.io/ts-utils/typedoc/functions/strStartsWith.html)(); [strStartsWithAny](https://nevware21.github.io/ts-utils/typedoc/functions/strStartsWithAny.html)(); [strSubstr](https://nevware21.github.io/ts-utils/typedoc/functions/strSubstr.html)(); [strSubstring](https://nevware21.github.io/ts-utils/typedoc/functions/strSubstring.html)(); [strSymSplit](https://nevware21.github.io/ts-utils/typedoc/functions/strSymSplit.html)(); [strTruncate](https://nevware21.github.io/ts-utils/typedoc/functions/strTruncate.html)(); [strTrim](https://nevware21.github.io/ts-utils/typedoc/functions/strTrim.html)(); [strTrimEnd](https://nevware21.github.io/ts-utils/typedoc/functions/strTrimEnd.html)(); [strTrimLeft](https://nevware21.github.io/ts-utils/typedoc/functions/strTrimLeft.html)(); [strTrimRight](https://nevware21.github.io/ts-utils/typedoc/functions/strTrimRight.html)(); [strTrimStart](https://nevware21.github.io/ts-utils/typedoc/functions/strTrimStart.html)(); [strUnwrap](https://nevware21.github.io/ts-utils/typedoc/functions/strUnwrap.html)(); [strWrap](https://nevware21.github.io/ts-utils/typedoc/functions/strWrap.html)(); [strLetterCase](https://nevware21.github.io/ts-utils/typedoc/functions/strLetterCase.html)(); [strCapitalizeWords](https://nevware21.github.io/ts-utils/typedoc/functions/strCapitalizeWords.html)(); [strCamelCase](https://nevware21.github.io/ts-utils/typedoc/functions/strCamelCase.html)(); [strKebabCase](https://nevware21.github.io/ts-utils/typedoc/functions/strKebabCase.html)(); [strSnakeCase](https://nevware21.github.io/ts-utils/typedoc/functions/strSnakeCase.html)(); [strUpper](https://nevware21.github.io/ts-utils/typedoc/functions/strUpper.html)(); [strLower](https://nevware21.github.io/ts-utils/typedoc/functions/strLower.html)(); [strContains](https://nevware21.github.io/ts-utils/typedoc/functions/strContains.html)(); [strIncludes](https://nevware21.github.io/ts-utils/typedoc/functions/strIncludes.html)(); <br/>[polyStrSubstr](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrSubstr.html)(); [polyStrSymSplit](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrSymSplit.html)(); [polyStrTrim](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrTrim.html)(); [polyStrTrimEnd](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrTrimEnd.html)(); [polyStrTrimStart](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrTrimStart.html)(); [polyStrIncludes](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrIncludes.html)(); [polyStrReplaceAll](https://nevware21.github.io/ts-utils/typedoc/functions/polyStrReplaceAll.html)(); </code>
| Symbol                     | <code>[WellKnownSymbols](https://nevware21.github.io/ts-utils/typedoc/enums/WellKnownSymbols.html) (const enum);<br/>[getKnownSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/getKnownSymbol.html)(); [getSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/getSymbol.html)(); [hasSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/hasSymbol.html)(); [isSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/isSymbol.html)(); [newSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/newSymbol.html)(); [symbolFor](https://nevware21.github.io/ts-utils/typedoc/functions/symbolFor.html)(); [symbolKeyFor](https://nevware21.github.io/ts-utils/typedoc/functions/symbolKeyFor.html)();<br/>[polyGetKnownSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/polyGetKnownSymbol.html)(); [polyNewSymbol](https://nevware21.github.io/ts-utils/typedoc/functions/polyNewSymbol.html)(); [polySymbolFor](https://nevware21.github.io/ts-utils/typedoc/functions/polySymbolFor.html)(); [polySymbolKeyFor](https://nevware21.github.io/ts-utils/typedoc/functions/polySymbolKeyFor.html)();</code><br/>Polyfills are used to automatically backfill runtimes that do not support `Symbol`, not all of the Symbol functionality is provided.
| Timer                      | <code>[createTimeout](https://nevware21.github.io/ts-utils/typedoc/functions/createTimeout.html)(); [createTimeoutWith](https://nevware21.github.io/ts-utils/typedoc/functions/createTimeoutWith.html)(); [elapsedTime](https://nevware21.github.io/ts-utils/typedoc/functions/elapsedTime.html)(); [perfNow](https://nevware21.github.io/ts-utils/typedoc/functions/perfNow.html)(); [setGlobalTimeoutOverrides](https://nevware21.github.io/ts-utils/typedoc/functions/setGlobalTimeoutOverrides.html)(); [setMicroTaskFallbackOptions](https://nevware21.github.io/ts-utils/typedoc/functions/setMicroTaskFallbackOptions.html)(); [setNextTickFallbackOptions](https://nevware21.github.io/ts-utils/typedoc/functions/setNextTickFallbackOptions.html)(); [setTimeoutOverrides](https://nevware21.github.io/ts-utils/typedoc/functions/setTimeoutOverrides.html)(); [utcNow](https://nevware21.github.io/ts-utils/typedoc/functions/utcNow.html)(); [scheduleIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleIdleCallback.html)(); [scheduleInterval](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleInterval.html)(); [scheduleMicrotask](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleMicrotask.html)(); [scheduleNextTick](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleNextTick.html)(); [scheduleTimeout](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleTimeout.html)(); [scheduleTimeoutWith](https://nevware21.github.io/ts-utils/typedoc/functions/scheduleTimeoutWith.html)(); [hasIdleCallback](https://nevware21.github.io/ts-utils/typedoc/functions/hasIdleCallback.html)();</code><br/>Microtask helpers extend standard microtasks with cancellable handlers, and provide parity across all supported runtimes by using native `queueMicrotask` when present, Promise-backed scheduling when available, and a timer-backed queue otherwise. <br/>For runtimes that don't support `requestIdleCallback` normal setTimeout() is used with the values from [`setDefaultIdleTimeout`](https://nevware21.github.io/ts-utils/typedoc/functions/setDefaultIdleTimeout.html)() and [`setDefaultMaxExecutionTime`](https://nevware21.github.io/ts-utils/typedoc/functions/setDefaultMaxExecutionTime.html)(); <br /><code>[polyUtcNow](https://nevware21.github.io/ts-utils/typedoc/functions/polyUtcNow.html)();</code>
| Conversion & Encoding      | <code>[encodeAsJson](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsJson.html)(); [encodeAsHtml](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsHtml.html)(); [encodeAsBase64](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsBase64.html)(); [decodeBase64](https://nevware21.github.io/ts-utils/typedoc/functions/decodeBase64.html)(); [encodeAsBase64Url](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsBase64Url.html)(); [decodeBase64Url](https://nevware21.github.io/ts-utils/typedoc/functions/decodeBase64Url.html)(); [encodeAsHex](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsHex.html)(); [decodeHex](https://nevware21.github.io/ts-utils/typedoc/functions/decodeHex.html)(); [encodeAsUri](https://nevware21.github.io/ts-utils/typedoc/functions/encodeAsUri.html)(); [decodeUri](https://nevware21.github.io/ts-utils/typedoc/functions/decodeUri.html)(); [asString](https://nevware21.github.io/ts-utils/typedoc/functions/asString.html)(); [getIntValue](https://nevware21.github.io/ts-utils/typedoc/functions/getIntValue.html)(); [normalizeJsName](https://nevware21.github.io/ts-utils/typedoc/functions/normalizeJsName.html)(); [strLetterCase](https://nevware21.github.io/ts-utils/typedoc/functions/strLetterCase.html)(); [strCapitalizeWords](https://nevware21.github.io/ts-utils/typedoc/functions/strCapitalizeWords.html)(); [strCamelCase](https://nevware21.github.io/ts-utils/typedoc/functions/strCamelCase.html)(); [strKebabCase](https://nevware21.github.io/ts-utils/typedoc/functions/strKebabCase.html)(); [strSnakeCase](https://nevware21.github.io/ts-utils/typedoc/functions/strSnakeCase.html)(); [strUpper](https://nevware21.github.io/ts-utils/typedoc/functions/strUpper.html)(); [strLower](https://nevware21.github.io/ts-utils/typedoc/functions/strLower.html)(); </code>
| Cache                      | <code>[createCachedValue](https://nevware21.github.io/ts-utils/typedoc/functions/createCachedValue.html)(); [createDeferredCachedValue](https://nevware21.github.io/ts-utils/typedoc/functions/createDeferredCachedValue.html)(); [getDeferred](https://nevware21.github.io/ts-utils/typedoc/functions/getDeferred.html)(); [getWritableDeferred](https://nevware21.github.io/ts-utils/typedoc/functions/getWritableDeferred.html)();</code>
| Lazy                       | <code>[getLazy](https://nevware21.github.io/ts-utils/typedoc/functions/getLazy.html)(); [getWritableLazy](https://nevware21.github.io/ts-utils/typedoc/functions/getWritableLazy.html)(); [lazySafeGetInst](https://nevware21.github.io/ts-utils/typedoc/functions/lazySafeGetInst.html)(); [safeGetLazy](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetLazy.html)(); [safeGetLazy](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetLazy.html)(); [setBypassLazyCache](https://nevware21.github.io/ts-utils/typedoc/functions/setBypassLazyCache.html)() (only for testing, never use it in production);</code>
| Safe                       | <code>[safe](https://nevware21.github.io/ts-utils/typedoc/functions/safe.html)(); [safeGetLazy](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetLazy.html)(); [safeGet](https://nevware21.github.io/ts-utils/typedoc/functions/safeGet.html)(); [safeGetDeferred](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetDeferred.html)(); [safeGetWritableDeferred](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetWritableDeferred.html)(); [lazySafeGetInst](https://nevware21.github.io/ts-utils/typedoc/functions/lazySafeGetInst.html)(); [safeGetWritableLazy](https://nevware21.github.io/ts-utils/typedoc/functions/safeGetWritableLazy.html)(); </code>
| Diagnostic                 | <code>[dumpObj](https://nevware21.github.io/ts-utils/typedoc/functions/dumpObj.html)(); </code>
| RegEx                 | <code>[createFilenameRegex](https://nevware21.github.io/ts-utils/typedoc/functions/createFilenameRegex.html)(); [createLiteralRegex](https://nevware21.github.io/ts-utils/typedoc/functions/createLiteralRegex.html)(); [createWildcardRegex](https://nevware21.github.io/ts-utils/typedoc/functions/createWildcardRegex.html)(); [makeGlobRegex](https://nevware21.github.io/ts-utils/typedoc/functions/makeGlobRegex.html)(); </code>

> Unless otherwise stated in the functions documentation polyfills are used to automatically backfill unsupported functions in older ES5 runtimes

## Why Use ts-utils?

### 1. Better Minification

Using ts-utils helper functions can significantly reduce your bundle size compared to standard JavaScript methods:

```typescript
// Standard JavaScript - Can't be minified effectively
function stdCode(obj) {
  if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i++) {
      if (Object.prototype.hasOwnProperty.call(obj, i)) {
        // Do something
      }
    }
  }
}

// Using ts-utils - Allows better minification
import { isArray, arrForEach, objHasOwnProperty } from "@nevware21/ts-utils";

function optimizedCode(obj) {
  if (isArray(obj)) {
    arrForEach(obj, (value, idx) => {
      if (objHasOwnProperty(obj, idx)) {
        // Do something
      }
    });
  }
}
```

When minified, the ts-utils version is significantly smaller as function names can be reduced to single characters.

### 2. Cross-Environment Compatibility

Write code once that works across all environments without worrying about platform-specific APIs:

```typescript
import { getGlobal, isNode, isWebWorker } from "@nevware21/ts-utils";

// Safely access the global object in any environment
const globalObj = getGlobal();

// Environment detection
if (isNode()) {
  // Node.js specific code
} else if (isWebWorker()) {
  // Web Worker specific code
} else {
  // Browser specific code
}
```

### 3. Type Safety

Robust type checking utilities to make your code more reliable:

```typescript
import { 
  isString, isNumber, isObject, isArray, 
  isNullOrUndefined, isPromise 
} from "@nevware21/ts-utils";

function processValue(value: any) {
  if (isString(value)) {
    return value.toUpperCase();
  } else if (isNumber(value)) {
    return value * 2;
  } else if (isArray(value)) {
    return value.length;
  } else if (isPromise(value)) {
    return value.then(result => result);
  } else if (isNullOrUndefined(value)) {
    return "No value provided";
  }
  
  return "Unknown type";
}
```

#### Checking for `undefined` and `null`

`isUndefined` and `isNullOrUndefined` also return `true` for the string `"undefined"`. To replace `=== undefined` or `== null`, use the `isStrict...` helpers:

| Helper | `undefined` | `null` | `"undefined"` | Narrows the type | Use in place of |
|--------|-------------|--------|---------------|------------------|-----------------|
| `isUndefined` | `true` | `false` | `true` | No | |
| `isStrictUndefined` | `true` | `false` | `false` | Yes | `value === undefined` |
| `isNullOrUndefined` | `true` | `true` | `true` | No | |
| `isStrictNullOrUndefined` | `true` | `true` | `false` | Yes | `value == null` |

### 4. Modern ECMAScript Features

Support for newer ECMAScript features with backward compatibility:

```typescript
import {
  arrFindLast, arrFindLastIndex, // ES2023
  objGetOwnPropertyDescriptors, // ES2017
  strPadStart, strPadEnd, // ES2017
  strReplaceAll, // ES2021
  isBigInt, // ES2020
  isWeakMap, isWeakSet // ES2015+
} from "@nevware21/ts-utils";

// Using ES2023 array methods with backward compatibility
const numbers = [5, 12, 8, 130, 44];
const lastBigNumber = arrFindLast(numbers, num => num > 10); // 44
const lastBigNumberIndex = arrFindLastIndex(numbers, num => num > 10); // 4

// Safe property descriptor access (ES2017)
const descriptors = objGetOwnPropertyDescriptors(myObject);

// String padding (ES2017)
const paddedString = strPadStart("123", 5, "0"); // "00123"
const paddedEnd = strPadEnd("hello", 10, "."); // "hello....."

// String replaceAll (ES2021)
const replaced = strReplaceAll("a-b-a", "a", "x"); // "x-b-x"

// Safe type checks for modern types
if (isBigInt(someValue)) {
  // Handle BigInt (ES2020) safely
}
```

## Test Environments

This library is thoroughly tested in:

- Node.js (18, 20, 22, 24)
- Modern browsers (via Chromium headless)
- Web Workers (via Chromium headless)

All polyfill functions are tested against native implementations to ensure full compatibility.

## Module Support

The library supports multiple module formats to accommodate different project setups:

- ES Modules (ESM)
- CommonJS (CJS)
- Universal Module Definition (UMD)

> Note: Always import the package by its name (`@nevware21/ts-utils`). Importing one of its files by its path (eg. from `dist`) is not supported. It may work today, but it can stop working in any future release. The only exceptions are the polyfills bundles, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html).

### Using the ES2015 and Later Builds

The package includes an ES5 build, which bundlers and Node use by default, and ES2015, ES2020, ES2022 and ESNext builds. If you don't need to support ES5 runtimes (eg. IE), you can select a later build, which is smaller as it leaves out the polyfills of the functions which its version and the versions before it added (see [Leaving Out the Polyfills](#leaving-out-the-polyfills)), by adding its condition to your bundler's conditions:

| Build | Condition | Leaves out the polyfills of the functions added by | Needs at least | Files |
|-------|-----------|----------------------------------------------------|----------------|-------|
| ES2015 | `es2015` | ES2015 | Chrome 49, Edge 14, Firefox 51, Safari 10, Node 6 | `dist/es6` and `bundle/es6` |
| ES2020 | `es2020` | ES2015 to ES2020 | Chrome 73, Edge 79, Firefox 67, Safari 13, Node 12 | `dist/es2020` and `bundle/es2020` |
| ES2022 | `es2022` | ES2015 to ES2022 | Chrome 93, Edge 93, Firefox 92, Safari 15.4, Node 16.9 | `dist/es2022` and `bundle/es2022` |
| ESNext | `esnext` | Every version, as it is the latest version which this library supports | The current versions of the browsers and Node | `dist/esnext` |

For example, for the ES2015 build (use `es2020`, `es2022` or `esnext` for the others):

| Bundler | Option |
|---------|--------|
| Vite | `resolve: { conditions: ["es2015", ...defaultClientConditions] }` (with `import { defaultClientConditions } from "vite"`, as the option replaces the default conditions). Before Vite 6 use `conditions: ["es2015"]`, which adds to the default conditions |
| webpack | `resolve: { conditionNames: ["es2015", "..."] }` (`"..."` keeps the default conditions) |
| esbuild | `conditions: ["es2015", "module"]` (esbuild only adds its `module` condition from v0.16, when no conditions are set, and not with the `neutral` platform, so a config which uses the `neutral` platform should include `module`, otherwise a bundle which both imports and requires the package includes two copies of it, and one for the `node` platform, otherwise it isn't tree-shaken, see [Two Copies in One esbuild Bundle](https://nevware21.github.io/ts-utils/build-selection.html#two-copies-in-one-esbuild-bundle)) |
| Rollup | `nodeResolve({ exportConditions: ["es2015"] })` (with `@rollup/plugin-node-resolve`) |
| Metro | `resolver: { unstable_conditionNames: ["react-native", "es2015"] }` (for the web use `browser` instead of `react-native`, without either a bundle can include two copies of the package, see [Two Copies in One Metro Bundle](https://nevware21.github.io/ts-utils/build-selection.html#two-copies-in-one-metro-bundle)) |

> Notes:
> - Select a build only when all of your target runtimes have the functions of its version, eg. `Object.hasOwn` and `Array.prototype.at` for the ES2022 build. The "Needs at least" column gives the earliest versions which have all of the functions whose polyfills the build leaves out, and which support ES2015 syntax (from MDN's browser compatibility data), except for the ESNext build (see the next note). Every browser on iOS needs the Safari version given, unless it uses its own engine (allowed in some regions).
> - The ESNext build follows the latest version which this library supports, so a later release can leave out more polyfills from it (eg. when it marks the functions of a newer ES version). Only select it when your target runtimes are always the current versions.
> - Keep `module` in your conditions, as the options above do (Metro doesn't need it). Without it some esbuild, Rolldown and Vite bundles which both import and require the package throw, eg. `arrSlice is not a function`, see [One Copy for an Import and a `require()`](https://nevware21.github.io/ts-utils/build-selection.html#one-copy-for-an-import-and-a-require) for these and the other known cases.
> - When more than one of these conditions is set, the latest build is used, eg. the Angular CLI's esbuild builder adds the `es2020` and `es2015` conditions, so Angular builds use the ES2020 build without a change.
> - A condition also selects the entry of every other package in your bundle that has it, so check that your target runtimes support the result.
> - For Vite this only changes the browser build, a server (SSR) build still uses the ES5 build.
> - These options are for browser bundles. They were checked with Vite 8.4, webpack 5.113, esbuild 0.28, Rollup 4 and 5 (with `@rollup/plugin-node-resolve` 16.1) and Metro 0.88.
> - A bundler which doesn't read the package's `exports` (eg. webpack 4) uses the `esnext` main field instead, which is the ES2015 build (the later builds are only selected by their condition), eg. `resolve: { mainFields: ["esnext", "browser", "module", "main"] }`, which changes every package in your bundle that has an `esnext` field. Bundlers which read `exports` ignore the main fields for this package (the `esnext` main field isn't a condition, and the `esnext` condition selects the ESNext build, not ES2015), see [How a Bundler Selects a Build](https://nevware21.github.io/ts-utils/build-selection.html).
> - Node uses the ES5 CommonJS build for both `require()` and `import`, or a later one with its condition, eg. `node --conditions=es2022` (or `NODE_OPTIONS=--conditions=es2022`, eg. for a tool which an npm script starts), which also selects the entry of every other package that has the condition. The option needs Node 14.9 or later, or 12.19 or a later 12.x. An earlier Node always uses the ES5 build.
> - Every build has the same types (`dist/types/ts-utils.d.ts`), so selecting a build doesn't change type checking.

### Leaving Out the Polyfills

Several helpers call a polyfill on a runtime which doesn't have the native function, eg. `strStartsWith()` calls `polyStrStartsWith()` when `String.prototype.startsWith` is missing (IE). So the ES5 build includes these polyfills, and a bundle which uses one of these helpers includes its polyfill (and the code it uses). Each later build leaves out the polyfills of the functions which its version and the versions before it added, so a bundle which selects it (see [Using the ES2015 and Later Builds](#using-the-es2015-and-later-builds)) doesn't include them. The polyfills of the functions which a later version added are still included (eg. `Array.prototype.includes` (ES2016) in the ES2015 build, or `String.prototype.replaceAll` (ES2021) in the ES2020 build), as a runtime of that build's version may not have them.

For example (minified with esbuild):

| Imports | ES5 | ES2015 | ES2020 | ES2022 | ESNext |
|---------|-----|--------|--------|--------|--------|
| `arrFrom` | ~5 KB | ~0.1 KB | ~0.1 KB | ~0.1 KB | ~0.1 KB |
| `arrKeys` | ~3.8 KB | ~0.24 KB | ~0.24 KB | ~0.24 KB | ~0.24 KB |
| `strStartsWith` | ~1.4 KB | ~0.34 KB | ~0.34 KB | ~0.34 KB | ~0.34 KB |
| `getKnownSymbol` | ~2.5 KB | ~1.5 KB | ~1.5 KB | ~1.5 KB | ~1.5 KB |
| `objFromEntries` | ~4.4 KB | ~3.5 KB | ~0.12 KB | ~0.12 KB | ~0.12 KB |
| `strMatchAll` | ~6 KB | ~5 KB | ~0.33 KB | ~0.33 KB | ~0.33 KB |
| `strReplaceAll` | ~3.9 KB | ~2.9 KB | ~2.9 KB | ~0.34 KB | ~0.34 KB |
| `arrFindLast` | ~0.9 KB | ~0.9 KB | ~0.9 KB | ~0.9 KB | ~0.27 KB |
| 57 commonly used helpers | ~15 KB | ~12.5 KB | ~8 KB | ~6.9 KB | ~6.9 KB |

> Notes:
> - The ES2015 build leaves out the polyfills of `arrFill`, `arrFind`, `arrFindIndex`, `arrFrom`, `arrKeys`, `isInteger`, `mathTrunc`, `objIs`, `objSetPrototypeOf`, `strEndsWith`, `strIncludes` (and `strContains`), `strRepeat` and `strStartsWith`, and the `Symbol` polyfill of `getKnownSymbol`, `newSymbol`, `symbolFor` and `symbolKeyFor`.
> - The ES2020 build also leaves out the polyfills of `arrIncludes` (and `arrContains`) (ES2016), `objEntries`, `objValues`, `objGetOwnPropertyDescriptors`, `strPadStart` and `strPadEnd` (ES2017), `arrFlatMap`, `objFromEntries`, `strTrimStart` (and `strTrimLeft`) and `strTrimEnd` (and `strTrimRight`) (ES2019), and `strMatchAll` (ES2020).
> - The ES2022 build also leaves out the polyfills of `strReplaceAll` (ES2021), and `arrAt`, `objHasOwn` and `strAt` (ES2022).
> - The ESNext build leaves out every polyfill which a helper calls for a newer function, also those of `arrFindLast`, `arrFindLastIndex` and `arrWith` (ES2023), and those of the functions which a later release marks for a later version.
> - On a runtime without the native function, these helpers of a build which leaves out their polyfill throw a `TypeError`, except `getKnownSymbol` and `newSymbol`, which return `undefined` and `null` (as when `noPoly` is passed). Load the polyfills bundle for the runtime first and they use the functions which it installs, see [Polyfills](#polyfills).
> - The helpers which use one of these helpers throw too: in the ES2022 and ESNext builds those which use `objHasOwn`, eg. `objDefine`, `objForEachKey` (and so `objExtend`, `objCopyProps`, `objDeepCopy`, `deepExtend` and `createEnum`), `objPick`, `objDiff`, `arrGroupBy` and `readArgs`; in the ES2020 and later builds `encodeAsJson`, which uses `strPadStart`; and in the ES2015 and later builds `createCustomError`, `strEndsWithAny`, `strStartsWithAny`, `strUnwrap` and `isIntegerInRange`, which use `objSetPrototypeOf`, `strEndsWith`, `strStartsWith` and `isInteger`.
> - The polyfills themselves (the `poly*` functions, eg. `polyArrFrom`) are only exported by the ES5 build, and the polyfills bundles (see [Polyfills](#polyfills)) install them. The ES2015 and later builds don't export them, so their bundles don't include functions which nothing in them uses. The types still declare them (every build has the same types), so an import of one compiles, but with a later build it fails when it is bundled or loaded.

## Language Support

### ES5 Compatibility

The main entry points of this library (the package's `main` and `module` fields, and its `exports` without the `es2015`, `es2020`, `es2022` or `esnext` condition) maintain ES5 compatibility for all v0.x and v1.x releases, ensuring support for any runtime that supports ES5 or higher. The ES2015, ES2020, ES2022 and ESNext entry points are additional, see [Browser Support](#browser-support).

Internal polyfills are used to backfill ES5 functionality which is not provided by older runtimes / browsers.

#### ES3 Fallbacks removed (since 0.20.1)

- The ES3 fallbacks are removed from the main bundle, as ES5 is the supported baseline: `objCreate`, `objIsFrozen`, `objIsSealed`, `objIsExtensible`, `strTrim` and `utcNow` use the native function without a fallback, and the `objEntries` and `objValues` fallbacks (`polyObjEntries` and `polyObjValues`) use the native `Object.getOwnPropertyNames`, or without one when they were loaded the one defined when they are called (eg. the polyfill which the polyfills bundle installs) rather than an ES3 polyfill
- **Breaking change:** on a runtime without these ES5 functions (eg. IE 8) they throw a `TypeError`, so load the polyfills bundle first, which still installs `Object.keys`, `Object.getOwnPropertyNames`, `Object.isFrozen`, `Object.isSealed`, `Object.isExtensible`, `Object.preventExtensions`, `Array.isArray` and `String.prototype.trim`, or your own polyfills (eg. for `Object.create` and `Date.now`, which it doesn't install)
- And the `polyObjKeys`, `polyIsArray`, `polyStrTrim` and `polyUtcNow` are deprecated, as they are no longer used as fallbacks (the polyfills bundle still installs the first three), and the internal `polyObjCreate` (the `objCreate` fallback) is removed

#### Future ECMAScript Support

Starting with v2.x, the library plans to update its baseline (the main entry points) to target newer ECMAScript versions, reducing the need for polyfills as browser and runtime support evolves.

Until then the main entry points stay ES5, and the package also provides ES2015, ES2020, ES2022 and ESNext entry points (see [Using the ES2015 and Later Builds](#using-the-es2015-and-later-builds)), so an app which doesn't need to support ES5 runtimes can move to a newer build before v2.x. The ESNext build is the latest version which this library supports, so it also leaves out the polyfills of the functions which a later release (eg. v2.x) marks for a newer version.

### Browser Support

The main entry points use the ES5 builds, which run in the latest browsers and in Internet Explorer 9+. The ES2015, ES2020, ES2022 and ESNext builds are additional entry points (see [Using the ES2015 and Later Builds](#using-the-es2015-and-later-builds)), which don't run in Internet Explorer and need a runtime of their version.

| Build | Format | Used by | Language | ![Chrome](https://raw.githubusercontent.com/alrra/browser-logos/master/src/chrome/chrome_48x48.png) ![Firefox](https://raw.githubusercontent.com/alrra/browser-logos/master/src/firefox/firefox_48x48.png) ![Edge](https://raw.githubusercontent.com/alrra/browser-logos/master/src/edge/edge_48x48.png) ![Opera](https://raw.githubusercontent.com/alrra/browser-logos/master/src/opera/opera_48x48.png) ![Safari](https://raw.githubusercontent.com/alrra/browser-logos/master/src/safari/safari_48x48.png) | ![IE](https://raw.githubusercontent.com/alrra/browser-logos/36.0.0/internet-explorer/internet-explorer_48x48.png) |
|-------|--------|---------|:--------:|:---:|:---:|
| `dist/es5/main/ts-utils.js` | UMD (CommonJS, AMD or a global) | The `main` and `jsdelivr` fields, and Node (both `require()` and `import`) | ES5 | Latest ✔ | 9+ ✔ |
| `dist/es5/mod/ts-utils.js` | ES module | The `module` field, and bundlers | ES5 | Latest ✔ | 9+ ✔ (bundled) |
| `bundle/es5/umd/ts-utils.js` | UMD (CommonJS, AMD or a global) | A script tag, an AMD loader or `require()` | ES5 | Latest ✔ | 9+ ✔ |
| `bundle/es5/iife/ts-utils.js` | IIFE (sets the `nevware21["ts-utils"]` global) | A script tag | ES5 | Latest ✔ | 9+ ✔ |
| `bundle/es5/ts-polyfills-utils.js` | UMD (CommonJS or a global) | A script tag, or an import for its side effects (see [Polyfills](#polyfills)) | ES5 | Latest ✔ | 9+ ✔ |
| `bundle/es5/ts-polyfills-utils-loader.js` | IIFE (no exports) | A script tag, which loads the polyfills bundle that the browser needs (see [Polyfills](#polyfills)) | ES5 | Latest ✔ | 9+ ✔ |
| `dist/es6/main/ts-utils.js` | UMD (CommonJS, AMD or a global) | The `esnext:main` field, Node with `--conditions=es2015`, and a `require()` in a bundler with the `es2015` condition which doesn't set `module` | ES2015 | Latest ✔ | ❌ |
| `dist/es6/mod/ts-utils.js` | ES module | The `esnext` and `esnext:module` fields, and bundlers with the `es2015` condition | ES2015 | Latest ✔ | ❌ |
| `bundle/es6/umd/ts-utils.js` | UMD (CommonJS, AMD or a global) | A script tag, an AMD loader or `require()` | ES2015 | Latest ✔ | ❌ |
| `bundle/es6/iife/ts-utils.js` | IIFE (sets the `nevware21["ts-utils"]` global) | A script tag | ES2015 | Latest ✔ | ❌ |
| `bundle/es6/ts-polyfills-utils-es2015.js` | IIFE (no exports) | A script tag, or an import for its side effects (see [Polyfills](#polyfills)) | ES2015 | Latest ✔ | ❌ |
| `dist/es2020/main/ts-utils.js` and `dist/es2020/mod/ts-utils.js` | UMD and ES module | Bundlers with the `es2020` condition, and Node with `--conditions=es2020` | ES2020 | Latest ✔ | ❌ |
| `bundle/es2020/umd/ts-utils.js` | UMD (CommonJS, AMD or a global) | A script tag, an AMD loader or `require()` | ES2020 | Latest ✔ | ❌ |
| `bundle/es2020/iife/ts-utils.js` | IIFE (sets the `nevware21["ts-utils"]` global) | A script tag | ES2020 | Latest ✔ | ❌ |
| `bundle/es2020/ts-polyfills-utils-es2020.js` | IIFE (no exports) | A script tag, or an import for its side effects (see [Polyfills](#polyfills)) | ES2020 | Latest ✔ | ❌ |
| `dist/es2022/main/ts-utils.js` and `dist/es2022/mod/ts-utils.js` | UMD and ES module | Bundlers with the `es2022` condition, and Node with `--conditions=es2022` | ES2022 | Latest ✔ | ❌ |
| `bundle/es2022/umd/ts-utils.js` | UMD (CommonJS, AMD or a global) | A script tag, an AMD loader or `require()` | ES2022 | Latest ✔ | ❌ |
| `bundle/es2022/iife/ts-utils.js` | IIFE (sets the `nevware21["ts-utils"]` global) | A script tag | ES2022 | Latest ✔ | ❌ |
| `bundle/es2022/ts-polyfills-utils-es2022.js` | IIFE (no exports) | A script tag, or an import for its side effects (see [Polyfills](#polyfills)) | ES2022 | Latest ✔ | ❌ |
| `dist/esnext/main/ts-utils.js` and `dist/esnext/mod/ts-utils.js` | UMD and ES module | Bundlers with the `esnext` condition, and Node with `--conditions=esnext` | ESNext | Latest ✔ | ❌ |

> Notes:
> - The ES5 builds only use ES5 syntax and include the polyfills which their helpers call on a runtime without a function which a later version added (eg. `strStartsWith()` on IE), so they run on any ES5 runtime. A runtime without the ES5 functions (eg. IE 8) needs polyfills for them, see [ES3 Fallbacks removed](#es3-fallbacks-removed-since-0201).
> - The ES2015 and later builds use ES2015 syntax (eg. `const` and arrow functions) and leave out the polyfills of the functions which their version and the versions before it added (see [Leaving Out the Polyfills](#leaving-out-the-polyfills)), so they don't run in IE. When one is transpiled to ES5, load the full polyfills bundle (`bundle/es5/ts-polyfills-utils.min.js`) first: it installs these functions and registers its `Symbol` polyfill for the later builds (it doesn't install a global `Symbol`, so the transpiled code itself mustn't need one, eg. for `for...of`). It can't install `Object.setPrototypeOf` on IE 9 and 10, so `objSetPrototypeOf` and `createCustomError` still throw a `TypeError` there. The ES2020, ES2022 and ESNext builds need a runtime with the functions of their version, or the polyfills bundle for the runtime loaded first (see [Polyfills](#polyfills)), and the ESNext build those of the latest version which this library supports.
> - IE can't load an ES module itself, so `dist/es5/mod` runs in IE 9+ once a bundler has converted it into a script. The latest browsers can also load either ES module directly (eg. with `<script type="module">`).
> - Each bundle also has a minified copy (`.min.js`), and each build and bundle has a source map (`.js.map`), see [Source Maps](https://nevware21.github.io/ts-utils/build-selection.html#source-maps).

> Internet Explorer support will be dropped in v2.x

### Polyfills

All of the included polyfills are tested against the current native implementation running in `node`, `browser` and `worker` environments to ensure that they conform to the current specification, these polyfills are only internally used for ES5 compatibility and when running in an environment (mostly IE) that does not support the required function. The ES2015 and later builds leave out the polyfills of the functions which their version and the versions before it added, see [Leaving Out the Polyfills](#leaving-out-the-polyfills).

Some additional polyfills are provided for simple backward compatibility to enable the utility functions in older environments, however, you don't have to use or include these provided polyfills. If you need to use them you can either load a pre-packaged "polyfill" bundle (eg. `bundle/es5/ts-polyfills-utils.min.js`, or the non-minified `bundle/es5/ts-polyfills-utils.js`) with a script tag (eg. from your own site, or from a CDN such as unpkg or jsDelivr, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html), it installs the polyfills even when the page has an AMD loader), or import it for its side effects from your own bundle (eg. `import "@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.js";`, the package marks the polyfills bundles as having side effects so a bundler keeps the import), or more simply provide your own alternatives.

The full bundle is for an ES5 runtime, and the bundle of a later ES version (built from that version's build, so it needs a runtime of its version) only installs the functions which the later versions added, so it is smaller. Each also has a minified copy (`.min.js`):

| Bundle | For a runtime of | Installs the missing functions added by |
|--------|------------------|-----------------------------------------|
| `bundle/es5/ts-polyfills-utils.js` | ES5 (eg. IE 9+) | ES2015 and later, and some of ES5 (see [ES3 Fallbacks removed](#es3-fallbacks-removed-since-0201)) |
| `bundle/es6/ts-polyfills-utils-es2015.js` | ES2015 | ES2016 and later |
| `bundle/es2020/ts-polyfills-utils-es2020.js` | ES2020 | ES2021 and later |
| `bundle/es2022/ts-polyfills-utils-es2022.js` | ES2022 | ES2023 and later |

Load the bundle for your oldest target runtime first (eg. with a script tag before your app's bundle, or as the first import of your entry module, as a later build reads some functions, eg. `Object.hasOwn`, when it is loaded), and a later build works on that runtime, as the bundle installs the functions whose polyfills the build leaves out (see [Leaving Out the Polyfills](#leaving-out-the-polyfills)). Eg. the ESNext build with the ES2020 bundle on an ES2020 runtime, or the ES2015 build transpiled to ES5 with the full bundle (see [Browser Support](#browser-support)). On a runtime without `Symbol` the full bundle registers its `Symbol` polyfill for the ES2015 and later builds rather than installing a global `Symbol`, and it only installs `Object.setPrototypeOf` where an object's prototype can be changed (not IE 9 or 10, while IE 11 has the native function). There is no ESNext bundle, as the current runtimes have every function which this library polyfills.

Or let the polyfills loader (`bundle/es5/ts-polyfills-utils-loader.min.js`, ~2 KB) select the bundle: add it with a script tag (without `async`, `defer` or `type="module"`) before your page's other scripts, and it loads the bundle which the browser needs (or none) from its own location, so host the package's `bundle` folder as it is (the loader in `bundle/es5` loads eg. `bundle/es2020/ts-polyfills-utils-es2020.min.js`, or the non-minified bundle for the non-minified loader):

```html
<script src="/lib/ts-utils/bundle/es5/ts-polyfills-utils-loader.min.js"></script>
<script src="/js/app.js"></script>
```

The loader can also be loaded from a CDN (unpkg or jsDelivr, from which it loads the bundle), load the bundles from another folder (set with a `data-base-path` attribute of its script tag), or be inline in the page's script tag, see [Loading the Polyfills](https://nevware21.github.io/ts-utils/polyfills.html#with-the-loader).

- It checks for each function which the bundles install (and `Symbol`), and loads the latest bundle which installs those that are missing. As the later bundles use ES2015 syntax (which eg. Safari 9 and Edge 13 don't fully support, although they have the ES2015 functions), it only loads the ES2015 bundle when the ES2016 and ES2017 functions exist, otherwise the full bundle.
- While the page is parsed it writes the bundle's script tag after its own (`document.write`), so the bundle runs before the page's next script (browsers may block a script which is written this way from another site, eg. Chrome on a slow connection, see [How the Loader Adds the Bundle](https://nevware21.github.io/ts-utils/polyfills.html#how-the-loader-adds-the-bundle)). Otherwise (eg. its script tag is `async`, `defer` or `type="module"`, it is added after the page is parsed, or the browser ignores the write) it adds the bundle to the page's head, where it runs when it has loaded, so the page's scripts which need the polyfills must wait for it.
- A `nonce` of its script tag is added to the bundle's (for a Content Security Policy), and it does nothing in a worker or Node (where there is no document), so in a worker load the bundle with `importScripts()` (or, in a module worker, import it), see [In a Worker](https://nevware21.github.io/ts-utils/polyfills.html#in-a-worker).

Each polyfills bundle installs the missing functions (without replacing an existing native function). The full bundle also adds `polyArrAt`, `polyArrFill`, `polyArrFlatMap`, `polyArrWith` and `polyStrReplaceAll` (which the ES5 build of the main package also exports) to the `nevware21["ts-utils"]` namespace (alongside the main bundle's functions when the main bundle is loaded first, loading it afterwards replaces the namespace), or returns them when it is loaded with `require()`, while the bundles of the later versions have no exports. Some of the polyfill implementations are also exported by the ES5 build of the main package (eg. `polyArrFrom`, `polyArrIncludes`, `polyObjEntries`, `polyStrIncludes` and `polyStrTrim`), but several of those installed by the bundle are not (eg. for `Object.values`, `Object.fromEntries`, and `String.prototype.padStart`, `padEnd`, `startsWith` and `endsWith`), see the [polyfill initializer](https://github.com/nevware21/ts-utils/blob/main/lib/src/internal/poly_install.ts) for the full list.

> Notes:
> - While some polyfills are provided to "somewhat" support older environments this library does not intend to become a fully fledged polyfill library. And the polyfills provided (or contributed) are just the minimum set that have been required over time. And should be less necessary are time moves forward.
> - Several functions use the [Object.defineProperty](https://caniuse.com/?search=Object.defineProperty) and therefore support is limited to runtimes or good polyfills that can correctly implement this functionality. (eg. objDefine, objDefineAccessors, getLazy, createCachedValue, createEnum, scheduleTimeout, getKnownSymbol and the helpers which read a well-known symbol, such as createIterable and iterForOf)

### TypeScript Support

Built with TypeScript v5.2.2, while currently limiting exported types to those supported by TypeScript v3.4+.

## Size Analysis and Bundle Optimization

### Bundle Size Impact

The ts-utils library is designed with size optimization as a primary goal. Each function is independently importable and has been optimized for tree-shaking in modern bundlers like Webpack and Rollup. This allows you to include only what you need in your final bundle.

Here's a comparison of bundle sizes when using ts-utils versus standard JavaScript approaches:

| Scenario | Standard JS | With ts-utils | Size Reduction |
|----------|-------------|---------------|----------------|
| Basic type checking | ~1.2KB | ~0.3KB | ~75% |
| Array operations | ~0.9KB | ~0.4KB | ~55% |
| String utilities | ~1.5KB | ~0.6KB | ~60% |
| Object helpers | ~2.1KB | ~0.8KB | ~62% |

For detailed byte-level measurements and concrete size optimization strategies, check out our [Bundle Size Optimization Guide](https://nevware21.github.io/ts-utils/size-optimization.html).


> Note: Actual size savings depend on your specific usage patterns, minification settings, and bundler configuration.

### When to Use ts-utils for Repeated Functions

You should consider using ts-utils helper functions when:

1. **Your code uses the same operations repeatedly**: If you're frequently checking types, manipulating arrays/objects, or working with strings, using ts-utils can reduce repetition and improve minification.

2. **Bundle size is a concern**: For applications where download size matters (e.g., mobile web apps, SPAs), ts-utils can significantly reduce your bundle size through better minification.

3. **Cross-environment compatibility is needed**: When your code needs to run across Node.js, browsers, and web workers without environment-specific code paths.

4. **You want better tree-shaking**: The library is designed to allow bundlers to eliminate unused code effectively.

5. **Consistent API access is important**: ts-utils provides a unified API for accessing functionality that might be implemented differently across environments.

For example, instead of repeating this pattern across your codebase:

```javascript
// Before: Multiple instances of this pattern across your code
if (typeof value === 'object' && value !== null && Array.isArray(value)) {
  for (let i = 0; i < value.length; i++) {
    if (Object.prototype.hasOwnProperty.call(value, i)) {
      // Do something with value[i]
    }
  }
}
```

Use ts-utils to make it more concise and minification-friendly:

```javascript
// After: More concise, better minification
import { isArray, arrForEach, objHasOwnProperty } from "@nevware21/ts-utils";

if (isArray(value)) {
  arrForEach(value, (item, idx) => {
    if (objHasOwnProperty(value, idx)) {
      // Do something with item
    }
  });
}
```

For more information on performance and minification benefits, see our [Usage Guide](https://nevware21.github.io/ts-utils/usage-guide.html#performance-and-minification-benefits).

For detailed documentation on all available utilities, refer to the [main documentation site](https://nevware21.github.io/ts-utils/).

## License

MIT
