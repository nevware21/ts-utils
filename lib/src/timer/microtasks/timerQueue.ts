/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { _addToQueue, _eTaskQueueType, _ensureSharedTimer } from "./taskQueue";

export { _resetSharedTimer } from "./taskQueue";

/**
 * @internal
 * @since 0.15.0
 */
export function _addNextTickToQueue(callback: () => void, maxQueuedTasks?: number): void {
    _addToQueue(_eTaskQueueType.nextTick, callback, maxQueuedTasks, _ensureSharedTimer);
}

/**
 * @internal
 * @since 0.15.0
 */
export function _addMicrotaskQueue(callback: () => void, maxQueuedTasks?: number): void {
    _addToQueue(_eTaskQueueType.microtask, callback, maxQueuedTasks, _ensureSharedTimer);
}
