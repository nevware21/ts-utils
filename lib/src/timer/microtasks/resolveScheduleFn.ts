/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isFunction, isStrictUndefined } from "../../helpers/base";
import { _getGlobalInstFn, getInst } from "../../helpers/environment";
import { ScheduleMicrotaskFn } from "../../helpers/types";
import { UNDEF_VALUE } from "../../internal/constants";
import { _createRunner, _eTaskQueueType, _getRunnerQueueFn, _IQueueRunner } from "./taskQueue";

/**
 * @internal
 * @ignore
 * Returns the current (cached) global Promise class, or undefined when it is not available or can't be used
 */
const _getPromiseCls = (/*#__PURE__*/_getGlobalInstFn<PromiseConstructor | undefined>(() => {
    let promClass = getInst<PromiseConstructor>("Promise");

    return promClass && isFunction(promClass.resolve) ? promClass : UNDEF_VALUE;
}));

// Created when it is first used
let _promiseRunner: _IQueueRunner<PromiseConstructor> | undefined;

/**
 * @internal
 * Shared fallback scheduler options shape used by timer helpers.
 * @since 0.15.0
 */
export interface _IFallbackScheduleOptions {
    scheduleFn?: ScheduleMicrotaskFn;
    useTimeout?: boolean;
}

/**
 * @internal
 * Resolve a fallback schedule function from per-call and default options.
 * The per-call options take precedence over default options.
 * @since 0.15.0
 */
export function _resolveScheduleFn(options: _IFallbackScheduleOptions | undefined, defaultOptions: _IFallbackScheduleOptions | undefined, taskQueueType: _eTaskQueueType): ScheduleMicrotaskFn | undefined {
    let resolvedFn = (options && options.scheduleFn) || (defaultOptions && defaultOptions.scheduleFn);
    if (!resolvedFn) {
        // Per-call options.useTimeout takes full precedence over the global default when it is
        // explicitly provided (even as false), so only fall back to defaultOptions when the per-call
        // value is undefined/absent. usePromise is the inverse: true unless useTimeout is explicitly set.
        let usePromise = !((options && !isStrictUndefined(options.useTimeout))
            ? options.useTimeout
            : (defaultOptions && defaultOptions.useTimeout));
        if (usePromise) {
            // Use the Promise based fallback if available, otherwise use setTimeout
            let promClass = _getPromiseCls();
            if (promClass) {
                !_promiseRunner && (_promiseRunner = _createRunner((promiseCls, flushFn) => {
                    promiseCls.resolve().then(flushFn);
                }));
                resolvedFn = _getRunnerQueueFn(_promiseRunner, promClass, taskQueueType);
            } else {
                // A flush which is pending for a Promise which was used before may never run, so it isn't waited for when
                // that Promise is used again (also by a handler which keeps its schedule function)
                _promiseRunner && (_promiseRunner.k = UNDEF_VALUE);
            }
        }
    }

    return resolvedFn;
}
