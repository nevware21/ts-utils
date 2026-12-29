/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { isFunction } from "../../helpers/base";
import { _getGlobalInstFn, getProcess, isNode } from "../../helpers/environment";
import { ScheduleMicrotaskFn } from "../../helpers/types";
import { UNDEF_VALUE } from "../../internal/constants";
import { _runMicroTask } from "./runMicrotask";

interface IProcessLike {
    nextTick?: (callback: () => void) => void;
}

/**
 * @internal
 * Returns the process.nextTick-based scheduler, re-resolving globals when lazy bypass is active (e.g. tests).
 * @since 0.15.0
 */
export const _getProcessNextTickFn = (/*#__PURE__*/_getGlobalInstFn<ScheduleMicrotaskFn | undefined>(() => {
    // Resolved from the current global state (again on each call while the lazy bypass is active)
    let processInst: IProcessLike = getProcess();

    return (isNode() && processInst && isFunction(processInst.nextTick)) ? function(callback: () => void): void {
        processInst.nextTick(() => {
            _runMicroTask(callback);
        });
    } : UNDEF_VALUE;
}));
