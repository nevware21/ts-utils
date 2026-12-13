# Loading the Polyfills

The polyfills bundles install the native functions which a runtime is missing (eg. `Array.prototype.at` or `String.prototype.padStart`), without replacing any which it has. Load one before your page's other scripts when:

- You use the ES2015 or a later build (eg. ESNext) on a runtime which is older than the build's version, as these builds leave out the polyfills of the functions which their version and the versions before it added (see [Leaving Out the Polyfills](https://github.com/nevware21/ts-utils#leaving-out-the-polyfills)).
- Your own code (or another library) calls these functions on an older runtime (eg. IE).

The ES5 build's helpers include the polyfills which they call, so they only need a bundle on a runtime without the ES5 functions (see [ES3 Fallbacks removed](https://github.com/nevware21/ts-utils#es3-fallbacks-removed-since-0201)).

You can load a bundle from your own site or from a CDN which serves npm packages (unpkg or jsDelivr), with the latest release or a specific version.

## The Bundles

The npm package (`@nevware21/ts-utils`) has these bundles, each with a minified copy (`.min.js`):

| Bundle | For a runtime of | Installs the missing functions added by |
|--------|------------------|-----------------------------------------|
| `bundle/es5/ts-polyfills-utils.js` (the full bundle) | ES5 (eg. IE 9+) | ES2015 and later, and some of ES5 (see [ES3 Fallbacks removed](https://github.com/nevware21/ts-utils#es3-fallbacks-removed-since-0201)) |
| `bundle/es6/ts-polyfills-utils-es2015.js` | ES2015 | ES2016 and later |
| `bundle/es2020/ts-polyfills-utils-es2020.js` | ES2020 | ES2021 and later |
| `bundle/es2022/ts-polyfills-utils-es2022.js` | ES2022 | ES2023 and later |

Use the bundle for your oldest target runtime, as the ES2015 and later bundles use ES2015 syntax (eg. arrow functions and `let`). The ES2015, ES2020 and ES2022 bundles were added after version 0.20.1, which only has the full bundle.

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

## Loading a Bundle

Add the bundle with a script tag (without `async`, `defer` or `type="module"`) before your page's other scripts, so it runs before them. A `type="module"` script only runs after the page is parsed, and the older browsers without module support (eg. IE) don't run it.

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

Load the bundle with `importScripts()` at the start of the worker's script:

```js
importScripts("/lib/ts-utils/bundle/es5/ts-polyfills-utils.min.js");
```

Or, in a module worker, import it as the first import of the worker's module:

```js
import "/lib/ts-utils/bundle/es2020/ts-polyfills-utils-es2020.min.js";
```
