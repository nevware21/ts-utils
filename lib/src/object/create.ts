/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { _pureAssign } from "../internal/treeshake_helpers";
import { _objCreate } from "../internal/own_props";

/**
 * Creates an object that has the specified prototype, and that optionally contains specified properties, using the
 * native `Object.create()`. Since 0.20.1 there is no fallback for a runtime without `Object.create` (ES3), as every
 * supported (ES5) runtime defines it, so for such a runtime an `Object.create` polyfill must be loaded before ts-utils.
 * @function
 * @group Object
 * @param obj - Object to use as a prototype. May be null
 * @param properties - JavaScript object that contains one or more property descriptors.
 */
export const objCreate: (obj: any, properties?: PropertyDescriptorMap & ThisType<any>) => any = (/* #__PURE__*/_pureAssign(_objCreate));
