// Shared relative-time formatting & singleton clock for JTime / Time.

/**
 * @typedef {Date | number | string | null | undefined} TimeInput
 *
 * @typedef {'long' | 'short' | 'narrow'} RelativeTimeStyle
 *
 * @typedef {'relative' | 'short' | 'full'} TimeDisplayFormat
 *
 * @typedef {object} RelativeTimeOptions
 * @property {string | string[]} [locale]
 * @property {RelativeTimeStyle} [style='long']
 * @property {'always' | 'auto'} [numeric='auto']
 * @property {string} [fallback='—']
 *
 * @typedef {object} FullDateOptions
 * @property {string | string[]} [locale]
 * @property {string} [timeZone]
 * @property {'full' | 'long' | 'medium' | 'short'} [dateStyle='medium']
 * @property {'full' | 'long' | 'medium' | 'short'} [timeStyle='medium']
 * @property {string} [fallback='—']
 *
 * @typedef {object} FormatTimeOptions
 * @property {TimeDisplayFormat} [format='relative']
 * @property {string | string[]} [locale]
 * @property {string} [timeZone]
 * @property {RelativeTimeStyle} [style='long']
 * @property {'always' | 'auto'} [numeric='auto']
 * @property {string} [fallback='—']
 *
 * @typedef {(now: number) => void} TimeClockListener
 */

/** @type {Map<string, Intl.RelativeTimeFormat>} */
const rtfCache = new Map();
/** @type {Map<string, Intl.DateTimeFormat>} */
const dtfCache = new Map();

/**
 * Normalize a `Date`, epoch millisecond number, or ISO/numeric string to a valid `Date`, or `null`.
 * @param {TimeInput} value
 * @returns {Date | null}
 */
export function parseTimestamp(value) {
  if (value == null) return null;
  if (value instanceof Date) {
    return Number.isFinite(value.getTime()) ? value : null;
  }
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return null;
    const d = new Date(value);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
      const num = Number(trimmed);
      if (Number.isFinite(num)) {
        const d = new Date(num);
        return Number.isFinite(d.getTime()) ? d : null;
      }
    }
    const d = new Date(trimmed);
    return Number.isFinite(d.getTime()) ? d : null;
  }
  return null;
}

/**
 * Convert a `TimeInput` to an ISO-8601 string for `<time datetime="...">`, or `undefined` if invalid.
 * @param {TimeInput} value
 * @returns {string | undefined}
 */
export function toIsoDateTime(value) {
  const date = parseTimestamp(value);
  return date ? date.toISOString() : undefined;
}

/**
 * @param {string | string[] | undefined} locale
 * @param {RelativeTimeStyle} style
 * @param {'always' | 'auto'} numeric
 * @returns {Intl.RelativeTimeFormat | null}
 */
function getRelativeTimeFormatter(locale, style, numeric) {
  if (typeof Intl === 'undefined' || typeof Intl.RelativeTimeFormat !== 'function') {
    return null;
  }
  const localeKey = Array.isArray(locale) ? locale.join(',') : (locale ?? '');
  const key = `${localeKey}|${style}|${numeric}`;
  let formatter = rtfCache.get(key);
  if (!formatter) {
    try {
      formatter = new Intl.RelativeTimeFormat(locale, { style, numeric });
      rtfCache.set(key, formatter);
    } catch {
      try {
        formatter = new Intl.RelativeTimeFormat(undefined, { style, numeric });
        rtfCache.set(key, formatter);
      } catch {
        return null;
      }
    }
  }
  return formatter;
}

/**
 * @param {string | string[] | undefined} locale
 * @param {string | undefined} timeZone
 * @param {'full' | 'long' | 'medium' | 'short'} dateStyle
 * @param {'full' | 'long' | 'medium' | 'short'} timeStyle
 * @returns {Intl.DateTimeFormat | null}
 */
function getDateTimeFormatter(locale, timeZone, dateStyle, timeStyle) {
  if (typeof Intl === 'undefined' || typeof Intl.DateTimeFormat !== 'function') {
    return null;
  }
  const localeKey = Array.isArray(locale) ? locale.join(',') : (locale ?? '');
  const key = `${localeKey}|${timeZone ?? ''}|${dateStyle}|${timeStyle}`;
  let formatter = dtfCache.get(key);
  if (!formatter) {
    /** @type {Intl.DateTimeFormatOptions} */
    const opts = { dateStyle, timeStyle };
    if (timeZone) opts.timeZone = timeZone;
    try {
      formatter = new Intl.DateTimeFormat(locale, opts);
      dtfCache.set(key, formatter);
    } catch {
      try {
        formatter = new Intl.DateTimeFormat(undefined, { dateStyle, timeStyle });
        dtfCache.set(key, formatter);
      } catch {
        return null;
      }
    }
  }
  return formatter;
}

/**
 * Format a timestamp relative to `now` using `Intl.RelativeTimeFormat`.
 * Returns `options.fallback` (default `'—'`) when `value` is not a valid date.
 * @param {TimeInput} value
 * @param {number | Date} [now]
 * @param {RelativeTimeOptions} [options]
 * @returns {string}
 */
export function formatRelativeTime(value, now = Date.now(), options = {}) {
  const fallback = options.fallback ?? '—';
  const date = parseTimestamp(value);
  if (!date) return fallback;

  const nowMs =
    now instanceof Date
      ? now.getTime()
      : typeof now === 'number' && Number.isFinite(now)
        ? now
        : Date.now();
  const diffSeconds = Math.round((date.getTime() - nowMs) / 1000);
  const abs = Math.abs(diffSeconds);

  const style = options.style ?? 'long';
  const numeric = options.numeric ?? 'auto';
  const rtf = getRelativeTimeFormatter(options.locale, style, numeric);

  /** @type {Intl.RelativeTimeFormatUnit} */
  let unit;
  /** @type {number} */
  let amount;

  if (abs < 45) {
    unit = 'second';
    amount = abs < 5 && numeric === 'auto' ? 0 : diffSeconds;
  } else if (abs < 3600) {
    unit = 'minute';
    amount = Math.round(diffSeconds / 60);
  } else if (abs < 86400) {
    unit = 'hour';
    amount = Math.round(diffSeconds / 3600);
  } else if (abs < 2592000) {
    unit = 'day';
    amount = Math.round(diffSeconds / 86400);
  } else if (abs < 31536000) {
    unit = 'month';
    amount = Math.round(diffSeconds / 2592000);
  } else {
    unit = 'year';
    amount = Math.round(diffSeconds / 31536000);
  }

  if (rtf) {
    return rtf.format(amount, unit);
  }

  if (amount === 0) return 'now';
  const absAmount = Math.abs(amount);
  const suffix = absAmount === 1 ? unit : `${unit}s`;
  return amount < 0 ? `${absAmount} ${suffix} ago` : `in ${absAmount} ${suffix}`;
}

/**
 * Format a timestamp as a full localized date/time string using `Intl.DateTimeFormat`.
 * Returns `options.fallback` (default `'—'`) when `value` is not a valid date.
 * @param {TimeInput} value
 * @param {FullDateOptions} [options]
 * @returns {string}
 */
export function formatFullDate(value, options = {}) {
  const fallback = options.fallback ?? '—';
  const date = parseTimestamp(value);
  if (!date) return fallback;

  const dateStyle = options.dateStyle ?? 'medium';
  const timeStyle = options.timeStyle ?? 'medium';
  const dtf = getDateTimeFormatter(options.locale, options.timeZone, dateStyle, timeStyle);
  if (dtf) {
    return dtf.format(date);
  }
  return date.toISOString();
}

/**
 * Format a timestamp as a compact localized date/time string (`short` date + `short` time).
 * @param {TimeInput} value
 * @param {FullDateOptions} [options]
 * @returns {string}
 */
export function formatShortDate(value, options = {}) {
  return formatFullDate(value, {
    ...options,
    dateStyle: options.dateStyle ?? 'short',
    timeStyle: options.timeStyle ?? 'short',
  });
}

/**
 * Format a timestamp according to `options.format` (`'relative' | 'short' | 'full'`).
 * @param {TimeInput} value
 * @param {number | Date} [now]
 * @param {FormatTimeOptions} [options]
 * @returns {string}
 */
export function formatTime(value, now = Date.now(), options = {}) {
  const format = options.format ?? 'relative';
  if (format === 'full') {
    return formatFullDate(value, {
      locale: options.locale,
      timeZone: options.timeZone,
      fallback: options.fallback,
    });
  }
  if (format === 'short') {
    return formatShortDate(value, {
      locale: options.locale,
      timeZone: options.timeZone,
      fallback: options.fallback,
    });
  }
  return formatRelativeTime(value, now, {
    locale: options.locale,
    style: options.style,
    numeric: options.numeric,
    fallback: options.fallback,
  });
}

/* ---- Shared singleton clock ---- */

const CLOCK_INTERVAL_MS = 15000;

/** @type {Set<TimeClockListener>} */
const clockListeners = new Set();
/** @type {ReturnType<typeof setInterval> | null} */
let clockTimer = null;

function startClock() {
  if (clockTimer !== null) return;
  if (typeof globalThis.setInterval !== 'function') return;
  clockTimer = globalThis.setInterval(() => {
    const now = Date.now();
    for (const listener of Array.from(clockListeners)) {
      try {
        listener(now);
      } catch {
        // Isolate subscriber errors so other clocks keep ticking.
      }
    }
  }, CLOCK_INTERVAL_MS);
  if (clockTimer && typeof clockTimer === 'object' && 'unref' in clockTimer) {
    const timerWithUnref = /** @type {{ unref?: () => void }} */ (clockTimer);
    timerWithUnref.unref?.();
  }
}

function stopClock() {
  if (clockTimer === null) return;
  if (typeof globalThis.clearInterval === 'function') {
    globalThis.clearInterval(clockTimer);
  }
  clockTimer = null;
}

/**
 * Subscribe to the shared module-level time clock (one interval shared across all instances).
 * Automatically starts on first subscriber and stops when the last subscriber unsubscribes.
 * SSR-safe.
 * @param {TimeClockListener} listener
 * @returns {() => void} Unsubscribe function
 */
export function subscribeTimeClock(listener) {
  if (typeof listener !== 'function') return () => {};
  clockListeners.add(listener);
  if (clockListeners.size === 1) {
    startClock();
  }
  return () => {
    clockListeners.delete(listener);
    if (clockListeners.size === 0) {
      stopClock();
    }
  };
}

/**
 * Returns the number of active subscribers on the shared time clock.
 * @returns {number}
 */
export function getTimeClockSubscriberCount() {
  return clockListeners.size;
}
