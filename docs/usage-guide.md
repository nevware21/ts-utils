# Usage Guide for @nevware21/ts-utils

This guide provides practical examples for using the @nevware21/ts-utils library in your JavaScript or TypeScript projects.

## Table of Contents
- [Installation](#installation)
- [Basic Usage](#basic-usage)
  - [Type Checking Functions](#type-checking-functions)
  - [Type Utility Aliases](#type-utility-aliases)
  - [Array Operations](#array-operations)
  - [Object Manipulations](#object-manipulations)
  - [String Functions](#string-functions)
  - [Safe Operations](#safe-operations)
- [Runtime Environment Helpers](#runtime-environment-helpers)
- [Scheduling Semantics and Known Limitations](#scheduling-semantics-and-known-limitations)
- [Advanced Usage](#advanced-usage)
  - [Working with Iterators](#working-with-iterators)
  - [Lazy Evaluation](#lazy-evaluation)
  - [Deep Copy with Custom Handlers](#deep-copy-with-custom-handlers)
- [Performance and Minification Benefits](#performance-and-minification-benefits)

## Installation

Install the npm package:

```bash
npm install @nevware21/ts-utils --save
```

It is recommended to use the following definition in your `package.json` to maintain compatibility with future releases:

```json
{
  "dependencies": {
    "@nevware21/ts-utils": ">= 0.21.4 < 2.x"
  }
}
```

The package's main entry points are its ES5 build. If you don't need to support ES5 runtimes (eg. IE), a bundler or Node can select its ES2015, ES2020, ES2022 or ESNext build instead, which leave out the polyfills of the functions which their version and the versions before it added, see [Using the ES2015 and Later Builds](https://github.com/nevware21/ts-utils#using-the-es2015-and-later-builds). A bundler which reads the package's `exports` selects one by its condition (`es2015`, `es2020`, `es2022` or `esnext`) and ignores the main fields (the `esnext` main field isn't a condition, and the `esnext` condition selects the ESNext build, not ES2015), see [How a Bundler Selects a Build](./build-selection.md).

## Basic Usage

### Type Checking Functions

The library provides numerous type checking functions to safely verify types in JavaScript:

```typescript
import { 
  isArray, isString, isObject, isFunction, isNumber, isBoolean, 
  isDefined, isUndefined, isNullOrUndefined, isTruthy
} from "@nevware21/ts-utils";

// Basic type checks
const value = "test";
if (isString(value)) {
  // Work with string...
}

// Array check (safer than instanceof Array)
const arr = [1, 2, 3];
if (isArray(arr)) {
  // Work with array...
}

// Null/undefined checks
if (!isNullOrUndefined(value)) {
  // Safe to use value
}

// Truthiness check
if (isTruthy(value)) {
  // Value is not false, 0, "", null, undefined, etc.
}
```

### Type Utility Aliases

Type-only aliases help define stronger contracts for APIs and config models:

```typescript
import type {
  DeepPartial,
  DeepReadonly,
  DeepRequired,
  Mutable,
  NonEmptyArray,
  ReadonlyRecord,
  ValueOf
} from "@nevware21/ts-utils";

type ThemeMap = ReadonlyRecord<"light" | "dark", { primary: string }>;
type ThemeName = ValueOf<{ light: "light"; dark: "dark" }>;

type User = {
  readonly id: string;
  profile?: {
    email?: string;
    tags?: string[];
  };
};

type UserPatch = DeepPartial<User>;
type FrozenUser = DeepReadonly<User>;
type NormalizedUser = DeepRequired<User>;
type WritableUser = Mutable<User>;

const batch: NonEmptyArray<User> = [{ id: "u1" }];
```

### Array Operations

Array helper functions provide polyfill support and consistent API across environments:

```typescript
import { 
  arrForEach, arrMap, arrFilter, arrFind, arrReduce, 
  arrIncludes, arrSlice, arrFrom 
} from "@nevware21/ts-utils";

const numbers = [1, 2, 3, 4, 5];

// Iterate through array
arrForEach(numbers, (value, index) => {
  console.log(`Value at ${index}: ${value}`);
});

// Transform array
const doubled = arrMap(numbers, (value) => value * 2);
// [2, 4, 6, 8, 10]

// Filter array
const evens = arrFilter(numbers, (value) => value % 2 === 0);
// [2, 4]

// Find element
const found = arrFind(numbers, (value) => value > 3);
// 4

// Create array from iterable
const arrayFromString = arrFrom("hello");
// ["h", "e", "l", "l", "o"]
```

### Object Manipulations

Safely work with objects using these utility functions:

```typescript
import { 
  objForEachKey, objAssign, objCopyProps, objDeepCopy,
  objKeys, objValues, objEntries, objHasOwnProperty 
} from "@nevware21/ts-utils";

const person = {
  name: "Alice",
  age: 30,
  city: "Wonderland"
};

// Iterate through object keys
objForEachKey(person, (key, value) => {
  console.log(`${key}: ${value}`);
});

// Safe property check
if (objHasOwnProperty(person, "age")) {
  console.log(person.age);
}

// Deep copy objects
const personCopy = objDeepCopy(person);

// Get array of keys
const keys = objKeys(person);
// ["name", "age", "city"]

// Merge objects safely
const merged = objAssign({}, person, { job: "Developer" });
```

### String Functions

String manipulation with built-in polyfill support:

```typescript
import { 
  strTrim, strStartsWith, strEndsWith, strIncludes,
  strCount, strLeft, strRight, strSubstring, strTruncate, strIsNullOrEmpty,
  strCamelCase, strCapitalizeWords, strKebabCase, strSnakeCase
} from "@nevware21/ts-utils";

const text = "  Hello World!  ";

// Basic operations
const trimmed = strTrim(text);           // "Hello World!"
const hasPrefix = strStartsWith(text, "  He");  // true
const hasSuffix = strEndsWith(trimmed, "!");    // true
const includes = strIncludes(text, "World");    // true

// Get substrings
const leftPart = strLeft(trimmed, 5);    // "Hello"
const rightPart = strRight(trimmed, 7);  // "World!" 
const truncated = strTruncate(trimmed, 8, "..."); // "Hello..."
const worldCount = strCount(trimmed, "l"); // 3

// Case transformations
const camelCase = strCamelCase("hello-world");  // "helloWorld"
const titleCase = strCapitalizeWords("hELLo-world from_ts-utils"); // "Hello-World From_Ts-Utils"
const kebabCase = strKebabCase("helloWorld");   // "hello-world"
const snakeCase = strSnakeCase("helloWorld");   // "hello_world"

// Conversion behavior differences
// strCapitalizeWords: keeps separators and lowercases the rest of each word
// strCamelCase: removes separators and joins words
// strKebabCase / strSnakeCase: normalize into a single delimiter style

// Check for empty strings
if (!strIsNullOrEmpty(text)) {
  // Safe to work with text
}
```

### Safe Operations

Perform operations safely without worrying about null/undefined errors:

```typescript
import { safe, safeGet, safeGetLazy } from "@nevware21/ts-utils";

const obj: any = {
  user: {
    profile: {
      name: "Alice"
    }
  }
};

// Safe function execution, the result has the returned value (v) or the thrown error (e)
const result = safe(() => {
  // This code won't throw even if something is undefined
  return obj.user.profile.address.street;
});

// Safe property access (nested)
const name = safeGet(() => obj.user.profile.name, "Unknown"); // "Alice"
const street = safeGet(() => obj.user.profile.address.street, "Unknown"); // "Unknown"

// Lazy evaluation (only computed when needed)
const lazyValue = safeGetLazy(() => {
  // Complex calculation only performed when lazyValue.v is first read
  return calculateSomething(obj);
}, "Default value");
```

## Runtime Environment Helpers

Check and access runtime environment features safely:

```typescript
import { 
  isNode, isWebWorker, hasWindow, hasDocument,
  getGlobal, getWindow, getDocument, getNavigator, getProcess
} from "@nevware21/ts-utils";

// Environment detection
if (isNode()) {
  // Node.js specific code
} else if (isWebWorker()) {
  // Web Worker specific code
} else if (hasWindow()) {
  // Browser-specific code
}

// Safe access to global objects
const global = getGlobal();
const doc = hasDocument() ? getDocument() : null;
const theProcess = getProcess(); // null when the runtime doesn't have a process
```

## Scheduling Semantics and Known Limitations

When using timer helpers, especially `scheduleNextTick()`, ordering depends on the runtime capabilities and whether you mix direct native APIs with ts-utils wrappers.

### Fallback priority used by `scheduleNextTick()`

`scheduleNextTick()` resolves scheduling in this order:

1. Native `process.nextTick` (Node.js)
2. Native `queueMicrotask`
3. Promise microtask fallback (`Promise.resolve().then(...)`)
4. Timer-backed fallback (`setTimeout(..., 0)`)

### Mixing direct native calls with `scheduleNextTick()`

- In modern browser/worker runtimes (where native `process.nextTick` is not available), `scheduleNextTick()` adds its callbacks to its own queue, which is run in one native `queueMicrotask()` job (requested when the first callback is added).
- So mixing it with direct native `queueMicrotask()` calls isn't insertion/FIFO ordered: a `scheduleNextTick()` callback which is added while that job is pending runs in it, before a native `queueMicrotask()` callback which was queued earlier, eg. `queueMicrotask(q1); scheduleNextTick(n1); queueMicrotask(q2); scheduleNextTick(n2);` runs `q1`, `n1`, `n2`, `q2`.
- `scheduleMicrotask()` works the same way when it uses the Promise fallback (no native `queueMicrotask`): its callbacks run together in one Promise job, so a native Promise callback which was queued between two `scheduleMicrotask()` calls runs after both of them.
- This also means `scheduleNextTick()` does not get special priority over a previously queued native `queueMicrotask()` callback in browser/worker environments.
- For deterministic ordering, prefer one strategy per critical path: either use only native microtask APIs directly or use ts-utils wrappers (`scheduleNextTick()` / `scheduleMicrotask()`) consistently.

Node.js note:

- In Node.js, native `process.nextTick` has existed for a long time and `scheduleNextTick()` uses it when available, so the browser/worker `queueMicrotask` mixing concern is generally not the primary issue.

### Known limitation in timer-backed fallback environments

In older runtimes where `process.nextTick`, `queueMicrotask`, and Promise are not available (or `queueMicrotask()` / `Promise.resolve()` throws), `scheduleNextTick()` falls back to `setTimeout(..., 0)`.

In this mode:

- `scheduleNextTick()` is no longer a true microtask.
- It cannot preempt a user's directly scheduled native timers that were already queued.
- Ordering between user timers and `scheduleNextTick()` becomes macrotask queue ordering and may differ from microtask-like expectations.

Example:

```typescript
import { scheduleNextTick } from "@nevware21/ts-utils";

setTimeout(() => {
  console.log("user timeout");
}, 0);

scheduleNextTick(() => {
  console.log("scheduleNextTick");
});

// In timer-backed fallback environments, output may be:
// "user timeout"
// "scheduleNextTick"
```

### Known issue when the global `process` is replaced

The global `process` isn't expected to be replaced while an application runs. `getProcess()`, `isNode()`, `getProcessNextTick()` and `scheduleNextTick()` share one cached lookup of it, which is made by the first of them that is called, and the last three also cache their own result. So a `process` which is assigned after that isn't used until the cached values are refreshed.

#### In production: refresh the cached values

Call the function which returns the cached value with `false` as its optional `useCached` argument. It looks the value up again, and caches and returns the new one. Refresh them in this order, as `isNode()` uses the cached value of `getProcess()`, and `getProcessNextTick()` uses both:

```typescript
import { getProcess, getProcessNextTick, isNode } from "@nevware21/ts-utils";

// After the global process has been replaced
getProcess(false);
isNode(false);
getProcessNextTick(false);
```

- `getProcess()` and the `useCached` argument are available since 0.21.4 (`getGlobal()` already had it). The other functions which return a cached global (eg. `getWindow(false)`, `getNavigator(false)` or `getPerformance(false)`) and `isWebWorker()` have it too. When the global scope object itself was replaced, call `getGlobal(false)` first.
- Each copy of ts-utils has its own cached values, so when the page (or the process) has more than one only the copy whose functions are called is refreshed.
- `scheduleNextTick()` can't be refreshed: once it has been called it keeps using the `process.nextTick` which it found then, or a fallback when there wasn't one. For it to use the new `process`, replace the `process` and refresh `getProcess()` and `isNode()` before the first call of `scheduleNextTick()`.

#### In tests: bypass the cache

Call `setBypassLazyCache(true)` while the `process` is replaced, then each call (also of `scheduleNextTick()`) uses the current `process`. Always turn it off again when the test has finished. The values which were cached before are then used again, also when a function was called with `false` while the bypass was on:

```typescript
import { setBypassLazyCache } from "@nevware21/ts-utils";

beforeEach(() => {
  setBypassLazyCache(true);
});

afterEach(() => {
  setBypassLazyCache(false);
});
```

> **Never use `setBypassLazyCache()` in production.** It is a test hook: while it is on the lookups aren't cached, so each global is looked up again every time it is used, and it also affects the other copies of ts-utils on the same page (or in the same process).

### Errors thrown by fallback callbacks

When `scheduleMicrotask()` or `scheduleNextTick()` uses a fallback queue (the Promise or timer-backed fallback, and in browser/worker runtimes every `scheduleNextTick()` call, see above), an error thrown by a callback doesn't stop the other callbacks, it is reported as an uncaught exception by a `setTimeout(..., 0)` which rethrows it. A call (`scheduleMicrotask()`, `scheduleNextTick()`, a handler's `refresh()` or `scheduleTimeout()`) never throws the error of another callback, only that of its own callback, when the fallback runs it inside the call (eg. a `setTimeout` override which runs its callbacks at once) and its error can't be reported.

Edge case, the error is lost: when that reporting `setTimeout` throws (eg. a `setTimeoutOverrides()` override which throws) while the callback runs inside the call of another callback (eg. a `setTimeout` override or a `Promise` replacement which runs the queue at once), the error is neither reported nor thrown. Likewise with a `setTimeout` which runs its callbacks at once and throws their errors back (eg. a test shim), such an error is thrown inside that `setTimeout` and isn't passed on to the call.

### Practical guidance

- only use `scheduleTimeout()`, `scheduleMicrotask()` and `scheduleNextTick()` to ensure the correct execution order.
- Use `scheduleNextTick()` for cross-runtime behavior, but do not assume it always has higher priority than directly queued native `queueMicrotasks` in browser/worker environments.
- Avoid relying on strict microtask-before-timer guarantees in environments that require timer fallback (unless you only use the `scheduleXXXXX()` functions)
- For app-level deterministic ordering, pick one scheduling strategy per critical execution path and avoid mixing native and wrapped scheduling primitives.

## Advanced Usage

### Working with Iterators

Create and work with iterators and iterables:

```typescript
import { 
  createIterator, createArrayIterator, makeIterable,
  isIterable, isIterator, iterForOf
} from "@nevware21/ts-utils";

// Create a custom iterator
let index = 0;
const rangeIterator = createIterator<number>({
  n: function () {
    // Set the next value and return true when there are no more values
    this.v = index++;
    return this.v >= 5;
  }
});

// Make an object iterable
let pos = 0;
const items = [1, 2, 3, 4, 5];
const iterableObject = makeIterable({ items }, {
  n: function () {
    this.v = items[pos++];
    return pos > items.length;
  }
});

// Loop using iterForOf (works with any iterable)
iterForOf(iterableObject, (value) => {
  console.log(value);
});
```

### Lazy Evaluation

Use lazy evaluation to defer expensive operations until needed:

```typescript
import { getLazy, getWritableLazy } from "@nevware21/ts-utils";

// Create a lazy value
const lazyValue = getLazy(() => {
  console.log("Computing expensive value...");
  return performExpensiveCalculation();
});

// Value is calculated only when accessed
console.log("Before accessing lazy value");
const value = lazyValue.v;  // "Computing expensive value..." is logged here
console.log(`The value is ${value}`);

// Writable lazy value
const writableLazy = getWritableLazy(() => "initial value");
console.log(writableLazy.v);  // "initial value"

// Update the lazy value
writableLazy.v = "new value";
console.log(writableLazy.v);  // "new value"
```

### Deep Copy with Custom Handlers

Handle complex objects during deep copying:

```typescript
import { objDeepCopy, IObjDeepCopyHandlerDetails, isMap } from "@nevware21/ts-utils";

class User {
  constructor(public id: string, public name: string) {}
  
  greet() {
    return `Hello, my name is ${this.name}`;
  }
}

// Custom deep copy handler
function customDeepCopyHandler(details: IObjDeepCopyHandlerDetails): boolean {
  const value = details.value;
  
  if (value instanceof User) {
    // Create a new User instance
    details.result = new User(value.id, value.name);
    return true;  // We handled this object type
  }
  
  // Let the default implementation handle other types
  return false;
}

const original = {
  user: new User("123", "Alice"),
  settings: new Map<string, string | number>([
    ["theme", "dark"],
    ["fontSize", 16]
  ])
};

const copy = objDeepCopy(original, customDeepCopyHandler);
console.log(copy.user.greet());  // "Hello, my name is Alice"
console.log(copy.user !== original.user);  // true - different instances
```

## Performance and Minification Benefits

Using ts-utils functions instead of direct JS methods provides better minification due to:

1. **Function Name Minification**: Helper functions from ts-utils get minified to single letters while standard JS methods cannot.

2. **Error Prevention**: Many ts-utils functions handle edge cases that standard JS methods might not.

3. **Consistent API**: Works across different browsers and environments without worrying about polyfills.

Example comparison of minified code:

```javascript
// Using ts-utils (minified)
function fn(t){var r=[];if(a(t)){f(t,function(v,i){if(h(t,v)){r.push(i+":"+v)}})}else{k(t,function(k,v){if(v){r.push(k+"="+v)}})}return r}

// Using standard JS (minified)
function fn(t){var r=[];if(Array.isArray(t)){for(var i=0;i<t.length;i++){if(i in t){var v=t[i];if(t.hasOwnProperty(v)){r.push(i+":"+v)}}}}else{Object.keys(t).forEach(function(k){var v=t[k];if(v){r.push(k+"="+v)}})}return r}
```

While ts-utils adds a small overhead for the first usage, the savings increase significantly as you use more functions throughout your code.
