/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

/**
 * Return the number of milliseconds that have elapsed since January 1, 1970 00:00:00 UTC.
 *
 * To offer protection against timing attacks and fingerprinting, the precision of utcNow()
 * might get rounded depending on browser settings. In Firefox, the privacy.reduceTimerPrecision
 * preference is enabled by default and defaults to 20µs in Firefox 59; in 60 it will be 2ms.
 *
 * It calls the native `Date.now()`, since 0.20.1 without a fallback for a runtime which doesn't define it (ES3), so
 * for such a runtime a `Date.now` polyfill must be loaded before ts-utils.
 *
 * @since 0.4.4
 * @group Timer
 *
 * @returns A Number representing the milliseconds elapsed since the UNIX epoch.
 * @example
 * ```ts
 * let now = utcNow();
 * ```
 */
/*#__NO_SIDE_EFFECTS__*/
export function utcNow() {
    // Called with ["now"] (which the minifiers turn back into .now), as the ES5 checks of some consumers' builds (eg.
    // ApplicationInsights-JS's ai-rollup-es5check, which checks every module before tree shaking) reject a call of
    // Date.now() in the ES5 output. The global Date is read for each call (eg. for a fake clock which replaces it)
    return Date["now"]();
}

/**
 * Polyfill fallback to return the number of milliseconds that have elapsed since January 1, 1970 00:00:00 UTC.
 *
 * To offer protection against timing attacks and fingerprinting, the precision of utcNow()
 * might get rounded depending on browser settings. In Firefox, the privacy.reduceTimerPrecision
 * preference is enabled by default and defaults to 20µs in Firefox 59; in 60 it will be 2ms.
 *
 * @since 0.4.4
 * @group Timer
 * @group Polyfill
 * @deprecated Since 0.20.1 it is no longer used as the fallback of {@link utcNow} (which uses the native `Date.now()`,
 * ES5), it is only for a runtime without `Date.now` (ES3), and will be removed in a future version.
 *
 * @returns A Number representing the milliseconds elapsed since the UNIX epoch.
  * @example
 * ```ts
 * let now = polyUtcNow();
 * ```
*/
/*#__NO_SIDE_EFFECTS__*/
export function polyUtcNow() {
    return new Date().getTime();
}
