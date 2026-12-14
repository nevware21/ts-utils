/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { _loadPolyfills } from "./internal/poly_loader";

// The entry of the polyfills loader bundle (bundle/es5/ts-polyfills-utils-loader.js), which loads the polyfills bundle
// that the runtime needs when it is loaded with a script tag
_loadPolyfills();
