/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

/**
 * The value which a callback returns to stop the iteration, it is -1 so a callback may also return -1. It is used by:
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/arrForEach.html | arrForEach}
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/iterForOf.html | iterForOf}
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKey.html | objForEachKey}
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/objForEachKeySafe.html | objForEachKeySafe}
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKey.html | forEachOwnKey}
 * - {@link https://nevware21.github.io/ts-utils/typedoc/functions/forEachOwnKeySafe.html | forEachOwnKeySafe}
 *
 * Any other value which a callback returns is ignored.
 * @since 0.21.0
 * @group Array
 * @group ArrayLike
 * @group Iterator
 * @group Object
 * @example
 * ```ts
 * arrForEach(items, (item) => {
 *     if (item === "stop") {
 *         // Don't call the callback for the rest of the items
 *         return STOP_ITERATION;
 *     }
 * });
 *
 * objForEachKey(obj, (key, value) => {
 *     if (key === "last") {
 *         return STOP_ITERATION;
 *     }
 * });
 * ```
 */
export const STOP_ITERATION: -1 = -1;
