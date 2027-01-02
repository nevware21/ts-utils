## Contributing

Welcome and thank you for your interest in contributing to ts-utils

If making a large change we request that you open an [issue][GitHubIssue] first.

[Code of Conduct](https://github.com/nevware21/ts-utils/blob/main/CODE_OF_CONDUCT.md)

[Contributing Guide](https://github.com/nevware21/ts-utils/blob/main/CONTRIBUTING.md)

[GitHub Issues](https://github.com/nevware21/ts-utils/issues)

## Clone and setup

1. Clone the repository and create a new branch
	```
	git clone https://github.com/nevware21/ts-utils.git
	```

2. Install all dependencies
	```
	npm install
	```

	The build uses Rollup 5, which needs Node.js 22.22 or later. To build with an earlier Node.js (eg. 18 or 20), install Rollup 4 after each `npm install`. The `cleanBuild` and `prep-release` scripts always need Node.js 22.22 or later.

	```
	npm install --no-save rollup@4
	```

3. Build

	Rebuilding also runs all of the tests in node, browser, a web worker and generates the typedoc docs.

	```
	npm run rebuild
	```

	With an earlier Node.js (eg. 18 or 20) run these instead, as the `size` step of `rebuild` needs Node.js 22.18 or later.

	```
	npm run build
	npm run test
	npm run size-check
	npm run bundle-check
	```


4. Run Tests

	Run all tests in node, browser and a web worker.
    ```
	npm run test
    ```

5. Generate typedoc
	```
	npm run docs
	```

6. Debugging failing tests in a browser

    This runs karma in "watch" mode to avoid the browser automatically closing, to debug process the Debug button in the corner.

    As this uses watch mode you can also just leave this running as you make code changes, however, if there is a compile error this can cause the browser to be closed.

    Terminating the debug session can require several CTRL-C's in the terminal window used to start the debug session.

	```
	npm run test:debug
	```

    By default this is configured to run using chromiumn based Edge, you can change the `process.env.CHROME_BIN = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";` at the top of the `karma.debug.conf.js` file to use a different chromium based browser.


## Build, test and generate typedoc docs

This will build and run all of the tests in node and in headless chromium.

	```
	npm run rebuild
	```

With an earlier Node.js (eg. 18 or 20) run the commands in step 3 of [Clone and setup](#clone-and-setup) instead.


If you are changing package versions or adding/removing any package dependencies, run> **npm install** before building. Please check-in any files that change under docs\ folder.

## Polyfills and the ES version of each build

The build compiles the source once for each ES version (ES5, ES2015, ES2020, ES2022 and ESNext, whose `ES_VERSION` of 9999 is later than any version, so it leaves out every such block). Before each compile it processes the source with [@nevware21/ts-preproc](https://github.com/nevware21/ts-build-tools/tree/main/lib/pre-proc), with the definitions of that build in `preproc.json`, and afterwards it restores the source. When a helper calls a polyfill for a runtime without a native function, put the call inside a `//#if ES_VERSION < yyyy` ... `//#endif` block, where `yyyy` is the ES version which added the function (eg. `2015` for `String.prototype.startsWith`), so the builds for that version (and later ones) leave it out. The code must be valid both with and without the lines of the block, eg.

	```ts
	//#if ES_VERSION < 2015
	if (!StrProto["startsWith"]) {
	    return polyStrStartsWith(value, searchString, position);
	}
	//#endif
	```

The polyfill functions which the package exports (the `poly*` exports at the end of `lib/src/index.ts`) are inside one `//#if ES_VERSION < 2015` block, so only the ES5 build exports them, and the tree-shaking check (`npm run size-check`) fails when a later build exports one.

A build which fails restores the source itself. If a build is stopped before it restores the source (eg. with Ctrl+C), run `npm run preproc-restore`.
