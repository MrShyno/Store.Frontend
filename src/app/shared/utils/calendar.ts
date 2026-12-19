/**
 * Zone-free Jalali presentation — design system §16.3, plan §24.6a rule 6.
 *
 * This module decides the **calendar**, never the zone: a value is read as the
 * wall clock it states and rendered with Persian month names and Persian
 * digits. Zone conversion lives in `timezone.ts` and is always explicit.
 *
 * `Intl` is always given an explicit `timeZone` (rule 3 of §24.6a). The
 * `formatJalali` entry point passes `'UTC'` because it is *reading the value's
 * own fields*, not converting them: that is what "no zone conversion" means
 * here. `formatJalaliAt` takes the caller's verified zone instead.
 */

import { EMPTY_LABEL } from '../i18n/labels';
import { toPersianDigits } from '../i18n/digits';

export type JalaliFormat = 'date' | 'dateTime' | 'time' | 'dateShort';

/** Separator between the date and time in Persian UI copy. */
export const DATE_TIME_SEPARATOR = '، ';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_ONLY_RE = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?$/;
const DATE_TIME_RE =
  /^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(Z|[+-]\d{2}:?\d{2})?$/;

function utcFromParts(
  year: number,
  month: number,
  day: number,
  hour = 0,
  minute = 0,
  second = 0,
  millisecond = 0
): Date | null {
  const date = new Date(
    Date.UTC(year, month - 1, day, hour, minute, second, millisecond)
  );

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date;
}

function fractionToMilliseconds(fraction: string | undefined): number {
  if (!fraction) {
    return 0;
  }

  return Number(`0.${fraction}`) * 1000;
}

/**
 * Reads a display value into a `Date` whose **UTC fields are the stated wall
 * clock**: `'2026-12-05'` → 2026-12-05, `'2026-12-05T09:30:00+03:30'` → 09:30.
 * This is why no `new Date(value)` shortcut is used — it would shift a
 * provider-local value by the phone's zone.
 *
 * Returns `null` for `null`, blank, malformed or impossible values.
 */
export function parseDisplayDate(value: string | Date | null | undefined): Date | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }

  const text = value.trim();

  if (!text) {
    return null;
  }

  const dateOnly = DATE_ONLY_RE.exec(text);

  if (dateOnly) {
    return utcFromParts(Number(dateOnly[1]), Number(dateOnly[2]), Number(dateOnly[3]));
  }

  const timeOnly = TIME_ONLY_RE.exec(text);

  if (timeOnly) {
    const hour = Number(timeOnly[1]);
    const minute = Number(timeOnly[2]);

    if (hour > 23 || minute > 59) {
      return null;
    }

    return utcFromParts(1970, 1, 1, hour, minute, Number(timeOnly[3] ?? 0));
  }

  const dateTime = DATE_TIME_RE.exec(text);

  if (dateTime) {
    const wallClock = utcFromParts(
      Number(dateTime[1]),
      Number(dateTime[2]),
      Number(dateTime[3]),
      Number(dateTime[4]),
      Number(dateTime[5]),
      Number(dateTime[6] ?? 0),
      fractionToMilliseconds(dateTime[7])
    );

    // The components are the value's own stated wall clock, whether or not it
    // carries an offset (`+03:30` 09:30 is shown as 09:30, not converted).
    return wallClock;
  }

  return null;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function getFormatter(timeZone: string, format: Exclude<JalaliFormat, 'dateTime'>): Intl.DateTimeFormat {
  const key = `${timeZone}|${format}`;
  const cached = formatterCache.get(key);

  if (cached) {
    return cached;
  }

  const options: Intl.DateTimeFormatOptions =
    format === 'time'
      ? { calendar: 'persian', timeZone, hour: 'numeric', minute: '2-digit' }
      : format === 'dateShort'
        ? {
            calendar: 'persian',
            timeZone,
            year: 'numeric',
            month: '2-digit',
            day: '2-digit',
            numberingSystem: 'latn'
          }
        : { calendar: 'persian', timeZone, year: 'numeric', month: 'long', day: 'numeric' };

  const formatter = new Intl.DateTimeFormat('fa-IR', options);
  formatterCache.set(key, formatter);

  return formatter;
}

/**
 * Formats a `Date` in an explicit zone. Returns `—` when the zone is not
 * browser-supported instead of throwing (§14.2).
 */
export function formatJalaliAt(
  date: Date | null | undefined,
  timeZone: string,
  format: JalaliFormat = 'date'
): string {
  if (!date || Number.isNaN(date.getTime())) {
    return EMPTY_LABEL;
  }

  try {
    if (format === 'dateTime') {
      const day = getFormatter(timeZone, 'date').format(date);
      const time = getFormatter(timeZone, 'time').format(date);

      return `${day}${DATE_TIME_SEPARATOR}${time}`;
    }

    if (format === 'dateShort') {
      const parts = getFormatter(timeZone, 'dateShort').formatToParts(date);
      const year = parts.find((part) => part.type === 'year')?.value;
      const month = parts.find((part) => part.type === 'month')?.value;
      const dayOfMonth = parts.find((part) => part.type === 'day')?.value;

      if (!year || !month || !dayOfMonth) {
        return EMPTY_LABEL;
      }

      return toPersianDigits(`${year}/${month}/${dayOfMonth}`);
    }

    return getFormatter(timeZone, format).format(date);
  } catch {
    return EMPTY_LABEL;
  }
}

const weekdayFormatter = new Intl.DateTimeFormat('fa-IR', {
  calendar: 'persian',
  timeZone: 'UTC',
  weekday: 'long'
});

const monthDayFormatter = new Intl.DateTimeFormat('fa-IR', {
  calendar: 'persian',
  timeZone: 'UTC',
  month: 'long',
  day: 'numeric'
});

const yearFormatter = new Intl.DateTimeFormat('fa-IR', {
  calendar: 'persian',
  timeZone: 'UTC',
  year: 'numeric'
});

/**
 * Jalali weekday of a calendar value, read as its own wall clock:
 * `'2026-12-05'` → «شنبه». Used by the date strip; no zone conversion.
 */
export function formatJalaliWeekday(value: string | Date | null | undefined): string {
  const date = parseDisplayDate(value);

  return date ? weekdayFormatter.format(date) : EMPTY_LABEL;
}

/**
 * Jalali day and month without the year: `'2026-12-05'` → «۱۴ آذر». Used by
 * the compact date strip; no zone conversion.
 */
export function formatJalaliMonthDay(value: string | Date | null | undefined): string {
  const date = parseDisplayDate(value);

  return date ? toPersianDigits(monthDayFormatter.format(date)) : EMPTY_LABEL;
}

/**
 * Jalali year alone: `'2026-12-05'` → «۱۴۰۵». Used by the landing copyright
 * line; no zone conversion.
 */
export function formatJalaliYear(value: string | Date | null | undefined): string {
  const date = parseDisplayDate(value);

  return date ? toPersianDigits(yearFormatter.format(date)) : EMPTY_LABEL;
}

/**
 * Jalali rendering of a calendar value or provider-local wall clock, with no
 * zone conversion: `'2026-12-05'` → «۱۴ آذر ۱۴۰۵», `'09:30'` → «۹:۳۰».
 */
export function formatJalali(
  value: string | Date | null | undefined,
  format: JalaliFormat = 'date'
): string {
  return formatJalaliAt(parseDisplayDate(value), 'UTC', format);
}
