/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isFunction, isStrictUndefined } from "../../helpers/base";
import { createCachedValue, ICachedValue } from "../../helpers/cache";
import { getInst } from "../../helpers/environment";
import { _globalLazyTestHooks } from "../../helpers/lazy";
import { ScheduleMicrotaskFn } from "../../helpers/types";
import { UNDEF_VALUE } from "../../internal/constants";
import { _eTaskQueueType, _getRunnerQueueFn, _IQueueRunner, _resetRunner } from "./taskQueue";

let _promiseCls: ICachedValue<PromiseConstructor | undefined>;
const _promiseRunner: _IQueueRunner<PromiseConstructor> = {
    r: (promiseCls, flushFn) => {
        promiseCls.resolve().then(flushFn);
    }
};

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
            // Use the Promise based fallback if available, otherwise use setTimeout. The global Promise is re-resolved
            // when the lazy bypass flag is active (e.g. during tests) so that changes to the global Promise are
            // reflected
            if (_globalLazyTestHooks.v.lzy || !_promiseCls) {
                let promClass = getInst<PromiseConstructor>("Promise");
                if (promClass && isFunction(promClass.resolve)) {
                    _promiseCls = createCachedValue(promClass);
                    _promiseRunner.f = UNDEF_VALUE;
                } else {
                    // Clear stale Promise cache when Promise is unavailable or invalid so callers can
                    // reliably fall back to timer-backed scheduling.
                    _promiseCls = UNDEF_VALUE;
                    _resetRunner(_promiseRunner);
                }
            }

            // The Promise class is only cached when it's available
            resolvedFn = _promiseCls ? _getRunnerQueueFn(_promiseRunner, _promiseCls.v, taskQueueType) : UNDEF_VALUE;
        }
    }

    return resolvedFn;
}
