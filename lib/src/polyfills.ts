/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

/// <reference lib="es2015" />

import { _installPolyfills } from "./internal/poly_install";
//#if ES_VERSION < 2015
import { polyArrAt } from "./array/at";
import { polyArrFill } from "./array/fill";
import { polyArrFlatMap } from "./array/flatMap";
import { polyArrWith } from "./array/with";
import { polyStrReplaceAll } from "./string/replace_all";
//#endif

// Adds the polyfills for any of the native functions which are not defined
_installPolyfills();

//#if ES_VERSION < 2015
// Only the full (ES5) polyfills bundle has these exports, the polyfills bundles of the later versions (built from their
// version's build) have none, so they are smaller
export { polyArrAt, polyArrFill, polyArrFlatMap, polyArrWith, polyStrReplaceAll };
//#endif
