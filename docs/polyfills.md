# Loading the Polyfills

The polyfills bundles install the native functions which a runtime is missing (eg. `Array.prototype.at` or `String.prototype.padStart`), without replacing any which it has. Load one before your page's other scripts when:

- You use the ES2015 or a later build (eg. ESNext) on a runtime which is older than the build's version, as these builds leave out the polyfills of the functions which their version and the versions before it added (see [Leaving Out the Polyfills](https://github.com/nevware21/ts-utils#leaving-out-the-polyfills)).
- Your own code (or another library) calls these functions on an older runtime (eg. IE).

The ES5 build's helpers include the polyfills which they call, so they only need a bundle on a runtime without the ES5 functions (see [ES3 Fallbacks removed](https://github.com/nevware21/ts-utils#es3-fallbacks-removed-since-0201)).

You can load a bundle yourself, or let the polyfills loader load the one which the browser needs, from your own site or from a CDN which serves npm packages (unpkg or jsDelivr), with the latest release or a specific version.

## The Bundles

The npm package (`@nevware21/ts-utils`) has these bundles, each with a minified copy (`.min.js`):

| Bundle | For a runtime of | Installs the missing functions added by |
|--------|------------------|-----------------------------------------|
| `bundle/es5/ts-polyfills-utils.js` (the full bundle) | ES5 (eg. IE 9+) | ES2015 and later, and some of ES5 (see [ES3 Fallbacks removed](https://github.com/nevware21/ts-utils#es3-fallbacks-removed-since-0201)) |
| `bundle/es6/ts-polyfills-utils-es2015.js` | ES2015 | ES2016 and later |
| `bundle/es2020/ts-polyfills-utils-es2020.js` | ES2020 | ES2021 and later |
| `bundle/es2022/ts-polyfills-utils-es2022.js` | ES2022 | ES2023 and later |
| `bundle/es5/ts-polyfills-utils-loader.js` (the loader) | ES5 (eg. IE 9+) | None, it loads the bundle which the browser needs (see [With the Loader](#with-the-loader)) |

Use the bundle for your oldest target runtime, as the ES2015 and later bundles use ES2015 syntax (eg. arrow functions and `let`). The ES2015, ES2020 and ES2022 bundles and the loader were added in version 0.21.0, earlier versions only have the full bundle.

### What Each Bundle Installs

Each bundle installs the functions which were added after its version, when the runtime doesn't have them:

| Added by | Functions | Full | ES2015 | ES2020 | ES2022 |
|----------|-----------|:----:|:------:|:------:|:------:|
| ES2015 | `Array.from`, `Array.prototype.fill`, `Array.prototype.find`, `Array.prototype.findIndex`, `Array.prototype.keys`, `Math.trunc`, `Number.isInteger`, `Object.is`, `Object.setPrototypeOf`, `String.prototype.endsWith`, `String.prototype.includes`, `String.prototype.repeat`, `String.prototype.startsWith` | ✔ | | | |
| ES2016 | `Array.prototype.includes` | ✔ | ✔ | | |
| ES2017 | `Object.entries`, `Object.getOwnPropertyDescriptors`, `Object.values`, `String.prototype.padEnd`, `String.prototype.padStart` | ✔ | ✔ | | |
| ES2019 | `Array.prototype.flatMap`, `Object.fromEntries`, `String.prototype.trimEnd`, `String.prototype.trimLeft`, `String.prototype.trimRight`, `String.prototype.trimStart` | ✔ | ✔ | | |
| ES2020 | `String.prototype.matchAll` | ✔ | ✔ | | |
| ES2021 | `String.prototype.replaceAll` | ✔ | ✔ | ✔ | |
| ES2022 | `Array.prototype.at`, `Object.hasOwn`, `String.prototype.at` | ✔ | ✔ | ✔ | |
| ES2023 | `Array.prototype.findLast`, `Array.prototype.findLastIndex`, `Array.prototype.with` | ✔ | ✔ | ✔ | ✔ |

- A bundle needs the functions of its own version, eg. the ES2022 bundle throws when it is loaded on a runtime without `Object.hasOwn`.
- The full bundle can't install `Object.setPrototypeOf` on IE 9 and 10, as they can't change an object's prototype. On a runtime without `Symbol` it registers its `Symbol` polyfill for the ES2015 and later builds, without installing a global `Symbol`.
- The other functions of these versions aren't installed, eg. `Object.assign`, `Promise`, `Map`, `Promise.any`, `WeakRef`, `Array.prototype.toSorted` or the `at()` of a typed array. If your code needs them use a polyfill library (eg. core-js).

## Choosing the Version

unpkg and jsDelivr serve the files of each released version of the package, the version is part of the URL:

| Version | unpkg | jsDelivr |
|---------|-------|----------|
| The latest release | `https://unpkg.com/@nevware21/ts-utils/bundle/...` | `https://cdn.jsdelivr.net/npm/@nevware21/ts-utils/bundle/...` |
| A specific version (eg. `x.y.z`) | `https://unpkg.com/@nevware21/ts-utils@x.y.z/bundle/...` | `https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@x.y.z/bundle/...` |
| The latest release of a version range (eg. `0` for the latest 0.x) | `https://unpkg.com/@nevware21/ts-utils@0/bundle/...` | `https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@0/bundle/...` |

unpkg redirects a URL without a specific version to the URL of the version which it selects, and jsDelivr serves it directly.

Use a specific version in production, eg. the version which your app uses (from its `package.json`):

- Its files never change (a released npm version can't be changed), so the browser and the CDN can cache them, and a script tag can check them with [Subresource Integrity](#subresource-integrity).
- The latest release (or the latest of a range) changes when a new version is released, so your page can load a version which you haven't tested with it, and the latest release can also be a new major version (a range of one major version, eg. `0`, can't). The browser and the CDN can keep using the version which they cached for a while, so your users can have different versions.

So only use the latest release where this doesn't matter, eg. for a test page or a demo.

## Without the Loader

Add the bundle with a script tag (without `async`, `defer` or `type="module"`) before your page's other scripts, so it runs before them. A `type="module"` script only runs after the page is parsed, and the older browsers without module support (eg. IE) don't run it.

The only script which must run before the bundle is es6-shim on a browser without `Symbol` (eg. IE 9 to 11): after the bundle es6-shim keeps the bundle's `Array.prototype.keys`, whose iterator es6-shim's `Array.from` and `Set` can't iterate. The same applies to the loader.

### From Your Own Site

Copy the bundle from the package (eg. `node_modules/@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.min.js`) to your site:

```html
<script src="/lib/ts-utils/bundle/es5/ts-polyfills-utils.min.js"></script>
<script src="/js/app.js"></script>
```

### From a CDN

```html
<!-- The latest release, eg. for a test page (use a specific version in production) -->
<script src="https://cdn.jsdelivr.net/npm/@nevware21/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.min.js"></script>
<script src="/js/app.js"></script>
```

```html
<!-- A specific version, replace x.y.z with it -->
<script src="https://unpkg.com/@nevware21/ts-utils@x.y.z/bundle/es2020/ts-polyfills-utils-es2020.min.js"></script>
<script src="/js/app.js"></script>
```

With a Content Security Policy which lists the hosts in its `script-src`, add the CDN's host (eg. `https://cdn.jsdelivr.net` or `https://unpkg.com`).

### Subresource Integrity

With a specific version, the script tag can have an `integrity` attribute (the hash of the file), so the browser only runs the file which you expect, with `crossorigin="anonymous"` (unpkg and jsDelivr allow it). The CDNs serve the files of the npm package, so you can create the hash from the file in your `node_modules` (of the same version), with `openssl` in a POSIX shell (eg. Git Bash on Windows):

```sh
echo "sha384-$(openssl dgst -sha384 -binary node_modules/@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.min.js | openssl base64 -A)"
```

Or with Node, in any shell (eg. PowerShell or the Windows command prompt):

```sh
node -e "console.log('sha384-' + require('crypto').createHash('sha384').update(require('fs').readFileSync(process.argv[1])).digest('base64'))" node_modules/@nevware21/ts-utils/bundle/es5/ts-polyfills-utils.min.js
```

```html
<script src="https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@x.y.z/bundle/es5/ts-polyfills-utils.min.js"
    integrity="sha384-..." crossorigin="anonymous"></script>
```

### From Your Bundler

Import the bundle for its side effects as the first import of your entry module (the package marks the polyfills bundles as having side effects, so a bundler keeps the import):

```ts
import "@nevware21/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.js";
```

### In a Worker

A worker has no document, so the loader does nothing there. Load the bundle with `importScripts()` at the start of the worker's script:

```js
importScripts("/lib/ts-utils/bundle/es5/ts-polyfills-utils.min.js");
```

Or, in a module worker, import it as the first import of the worker's module:

```js
import "/lib/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.min.js";
```

## With the Loader

The polyfills loader (`bundle/es5/ts-polyfills-utils-loader.min.js`, ~2 KB minified) checks for the functions which the bundles install, and loads the bundle which the browser needs, or none (eg. in the current browsers):

- It loads the latest bundle which installs the missing functions, and the full bundle without `Symbol`.
- As the ES2015 and later bundles use ES2015 syntax, which some browsers with every ES2015 function don't fully support (eg. Safari 9 doesn't support arrow functions and `let`, and Edge 13 default parameters), it only loads the ES2015 bundle when the ES2016 and ES2017 functions exist, otherwise the full bundle.
- The minified loader loads the minified bundles, and the non-minified loader the non-minified bundles.

Add it with a script tag (without `async`, `defer` or `type="module"`) before your page's other scripts, see [How the Loader Adds the Bundle](#how-the-loader-adds-the-bundle). With `type="module"` it only runs after the page is parsed, so your app (also when it is a module) runs before the bundle, and the older browsers without module support (eg. IE) don't run it. Only use the loader with its own script tag (or [inline](#inline)), not as an import in your app's bundle: there it would load the bundle from the location of your app's script, after your app has run. With a bundler, import the bundle instead (see [From Your Bundler](#from-your-bundler)).

Add it before any other polyfill library (eg. core-js) too, except es6-shim (see [Without the Loader](#without-the-loader)), as it selects the bundle by the functions which exist. After a library which added the ES2016 and ES2017 functions to an older browser (eg. Safari 9), it can load a bundle whose syntax the browser doesn't support, so nothing is installed. Only where the library also added `Symbol` (eg. in IE) does it load the full bundle for any function which is still missing. When the library must run first and you support these browsers, load the full bundle yourself (see [Without the Loader](#without-the-loader)).

### From Your Own Site

The loader loads the bundle from its own location, so copy the package's `bundle` folder (with its `es5`, `es6`, `es2020` and `es2022` folders) to your site as it is, eg. the loader in `/lib/ts-utils/bundle/es5/` loads `/lib/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.min.js`:

```html
<script src="/lib/ts-utils/bundle/es5/ts-polyfills-utils-loader.min.js"></script>
<script src="/js/app.js"></script>
```

### From a CDN

The loader loads the bundle from the same CDN, with the same version in its URL (eg. the latest release when the loader's URL has no version):

```html
<!-- The latest release, eg. for a test page (use a specific version in production) -->
<script src="https://cdn.jsdelivr.net/npm/@nevware21/ts-utils/bundle/es5/ts-polyfills-utils-loader.min.js"></script>
<script src="/js/app.js"></script>
```

```html
<!-- A specific version, replace x.y.z with it -->
<script src="https://unpkg.com/@nevware21/ts-utils@x.y.z/bundle/es5/ts-polyfills-utils-loader.min.js"></script>
<script src="/js/app.js"></script>
```

- With the latest release (or the latest of a range), the bundle's URL doesn't have a specific version either, so the CDN selects the version of each file. When a new version is released, the loader and its bundle can be from different releases for a while (eg. when the browser has cached one of them), while with a specific version they are always from the same one (see [Choosing the Version](#choosing-the-version)).
- With a Content Security Policy which lists the hosts in its `script-src`, add the CDN's host (eg. `https://cdn.jsdelivr.net` or `https://unpkg.com`), for the loader and the bundle which it loads from the same CDN.
- The loader's script tag can have an `integrity` attribute, but the loader can't add one to the bundle which it loads, so load the bundle yourself when each script must have one (see [Without the Loader](#without-the-loader)).
- jsDelivr's combined URLs (`https://cdn.jsdelivr.net/combine/...`) aren't the loader's location, so a loader in one needs a `data-base-path` (see [From Another Location](#from-another-location)).

### From Another Location

A `data-base-path` attribute of the loader's script tag sets where it loads the bundles from: the package's `bundle` folder (the folder with its `es5`, `es6`, `es2020` and `es2022` folders), with or without a trailing `/` (the spaces around it are removed, and an empty one is the same as none). A relative path is relative to the page (or its `<base href>`), like the page's other URLs. Eg. the loader is hosted with your scripts and the bundles come from a CDN, use the version of the loader which you host:

```html
<script src="/js/ts-polyfills-utils-loader.min.js"
    data-base-path="https://cdn.jsdelivr.net/npm/@nevware21/ts-utils@x.y.z/bundle/"></script>
<script src="/js/app.js"></script>
```

A browser without `document.currentScript` (eg. IE) finds the loader's script tag by the loader's file name (`ts-polyfills-utils-loader.js` or `.min.js`) or its `data-base-path`, otherwise while the page is parsed it is the page's last script. So when you rename the loader's file, give its script tag a `data-base-path`, or load it with a script tag without `async`, `defer` or `type="module"`.

### Inline

The loader's code can be inline in the page's script tag, which saves a request. It then has no location of its own, so it needs the `data-base-path` (without it nothing is loaded), and it loads the minified bundles. Copy the code of `bundle/es5/ts-polyfills-utils-loader.min.js` from the version in the `data-base-path` (eg. from your `node_modules`), so the loader and the bundles are from the same release:

```html
<script data-base-path="https://unpkg.com/@nevware21/ts-utils@x.y.z/bundle/">
/* The code of bundle/es5/ts-polyfills-utils-loader.min.js from version x.y.z */
</script>
<script src="/js/app.js"></script>
```

The `data-base-path` can also be your own site's copy of the `bundle` folder, eg. `data-base-path="/lib/ts-utils/bundle/"`. Put the inline loader in the page's HTML, rather than adding its script with another script: while the page is parsed a script which another script added (eg. from a timer) can replace the page when it writes the bundle.

With a Content Security Policy, give the inline script a `nonce` attribute, which the loader adds to the bundle's script tag. The inline script's hash in the policy only allows the loader, so the policy's `script-src` must also allow the bundle's location (eg. `https://unpkg.com`, or `'self'` for your own site). A policy with `'strict-dynamic'` ignores these locations, so it needs the `nonce`.

### How the Loader Adds the Bundle

- While the page is parsed, a loader which is inline (where `async` and `defer` don't apply) or whose script tag isn't `async` or `defer`, in both cases without `type="module"`, writes the bundle's script tag after its own (`document.write`), so the bundle runs before the page's next script.
- Otherwise (eg. its script tag is `async`, `defer` or `type="module"`, the loader is added after the page is parsed, or the browser ignores the write, as it does for a loader which another script added, or doesn't support it, eg. an XHTML page) it adds the bundle to the page's head, where it runs when it has loaded, so the page's scripts which need the polyfills must wait for it: a script which the page adds without `async` after the loader ran (eg. `script.async = false`) runs after the bundle, while other code must wait for the bundle to load (eg. for the page's `load` event).
- On IE 9 and 10 a page is already `interactive` while it is parsed, and in a frame the loader can't tell that it is still being parsed, so it adds the bundle to the head as above. A page in a frame whose next scripts need the polyfills on these versions loads the bundle itself (see [Without the Loader](#without-the-loader)).
- A `nonce` of the loader's script tag is added to the bundle's, for a Content Security Policy.
- A page which enforces Trusted Types (`require-trusted-types-for 'script'` in its Content Security Policy) blocks both ways of adding the bundle, so when one is needed (Chrome and Edge 83 to 109 both enforce Trusted Types and need one) the loader throws a `TypeError` and loads nothing. Create a `default` Trusted Types policy which allows the loader's script tag and the bundle's URL before the loader, or load the bundle yourself (see [Without the Loader](#without-the-loader)).
- Browsers may block a script which is written with `document.write` from another site on a slow connection (eg. Chrome on 2G), which includes a bundle from a CDN. The current browsers have every function, so only an older browser which needs a bundle is affected, to avoid it host the bundles on your own site, or load the bundle yourself (see [Without the Loader](#without-the-loader)).
- It does nothing in a worker or Node, where there is no document (see [In a Worker](#in-a-worker)).
