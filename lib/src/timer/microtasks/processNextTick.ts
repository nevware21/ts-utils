/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isFunction } from "../../helpers/base";
import { createCachedValue } from "../../helpers/cache";
import { getInst, isNode } from "../../helpers/environment";
import { _globalLazyTestHooks } from "../../helpers/lazy";
import { ICachedValue, ScheduleMicrotaskFn } from "../../helpers/types";
import { UNDEF_VALUE } from "../../internal/constants";
import { _runMicroTask } from "./runMicrotask";

interface IProcessLike {
    nextTick?: (callback: () => void) => void;
}

let _nextTickFn: ICachedValue<ScheduleMicrotaskFn | undefined>;

/**
 * @internal
 * Returns the process.nextTick-based scheduler, re-resolving globals when lazy bypass is active (e.g. tests).
 * @since 0.15.0
 */
export function _getProcessNextTickFn(): ScheduleMicrotaskFn | undefined {
    if (_globalLazyTestHooks.v.lzy || !_nextTickFn) {
        // Resolved from the current global state (again on each call while the lazy bypass is active)
        let processInst = getInst<IProcessLike>("process");
        _nextTickFn = createCachedValue((isNode() && processInst && isFunction(processInst.nextTick)) ? function(callback: () => void): void {
            processInst.nextTick(() => {
                _runMicroTask(callback);
            });
        } : UNDEF_VALUE as any);
    }

    return _nextTickFn.v;
}
