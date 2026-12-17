/**
 * Instants, `DateOnly` and `TimeOnly` — design system §16.6, plan §24.6a.
 *
 * The API mixes three value shapes and they must not be confused:
 *  - UTC instants (`StartAtUtc`, `CreatedAt`, `ExpiresAt`, `VerifiedAt`),
 *  - provider-local `DateOnly` (`date` query params) and `TimeOnly`
 *    (`AvailableSlotDTO.StartTime/EndTime`) values,
 *  - offset-bearing values (`StartLocal`, `StartOffset`), handled in
 *    `timezone.ts`.
 *
 * These helpers never decide a calendar (that is `calendar.ts`) and never
 * shift a wall-clock value.
 */

import { EMPTY_LABEL } from '../i18n/labels';
import { formatJalali, type JalaliFormat } from './calendar';

const DATE_ONLY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_ONLY_RE = /^(\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?$/;

export interface DateOnlyValue {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

export interface TimeOnlyValue {
  readonly hour: number;
  readonly minute: number;
}

/**
 * A UTC instant the API serialized without a designator (`2026-12-12T09:00:00`).
 * `new Date()` would read that as phone-local, so `Z` is added. A value that
 * already carries a zone is untouched.
 */
export function asUtcInstant(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return /(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
}

/** Parses an instant. Anything unparseable is `null`, never `Invalid Date`. */
export function parseInstant(value: string | Date | null | undefined): Date | null {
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

  const date = new Date(text);

  return Number.isNaN(date.getTime()) ? null : date;
}

/** `'2026-12-05'` or the date part of an ISO datetime, unchanged by any zone. */
export function parseDateOnly(
  value: string | DateOnlyValue | null | undefined
): DateOnlyValue | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'object') {
    return { year: value.year, month: value.month, day: value.day };
  }

  const text = value.trim();

  if (!text) {
    return null;
  }

  const match = DATE_ONLY_RE.exec(text) ?? /^(\d{4})-(\d{2})-(\d{2})[T ]/.exec(text);

  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return { year, month, day };
}

/** `'09:30'` / `'09:30:00'` as a wall-clock time, with no date attached. */
export function parseTimeOnly(
  value: string | TimeOnlyValue | null | undefined
): TimeOnlyValue | null {
  if (value === null || value === undefined) {
    return null;
  }

  if (typeof value === 'object') {
    return { hour: value.hour, minute: value.minute };
  }

  const match = TIME_ONLY_RE.exec(value.trim());

  if (!match) {
    return null;
  }

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour > 23 || minute > 59) {
    return null;
  }

  return { hour, minute };
}

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** `{year, month, day}` → `'2026-12-05'` (the API's `DateOnly` shape). */
export function toDateOnlyString(value: DateOnlyValue | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return `${value.year}-${pad(value.month)}-${pad(value.day)}`;
}

/** `{hour, minute}` → `'09:30'` (the API's `TimeOnly` shape). */
export function toTimeOnlyString(value: TimeOnlyValue | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return `${pad(value.hour)}:${pad(value.minute)}`;
}

/** Jalali rendering of a `DateOnly` value; `—` when it is not a valid date. */
export function formatDateOnly(
  value: string | DateOnlyValue | null | undefined,
  format: JalaliFormat = 'date'
): string {
  const date = parseDateOnly(value);

  return date ? formatJalali(toDateOnlyString(date), format) : EMPTY_LABEL;
}

/** Persian `HH:mm` of a `TimeOnly` value, verbatim (no date, no zone). */
export function formatTimeOnly(value: string | TimeOnlyValue | null | undefined): string {
  const time = parseTimeOnly(value);

  if (!time) {
    return EMPTY_LABEL;
  }

  return formatJalali(`${pad(time.hour)}:${pad(time.minute)}`, 'time');
}

/** «۹:۳۰ تا ۱۰:۰۰» — the slot range form (§14.3). */
export function formatTimeRange(
  start: string | TimeOnlyValue | null | undefined,
  end: string | TimeOnlyValue | null | undefined
): string {
  const from = formatTimeOnly(start);
  const to = formatTimeOnly(end);

  if (from === EMPTY_LABEL && to === EMPTY_LABEL) {
    return EMPTY_LABEL;
  }

  return `${from} تا ${to}`;
}

/** Minutes since midnight; useful for overlap checks, never for display. */
export function timeOnlyToMinutes(value: string | TimeOnlyValue | null | undefined): number | null {
  const time = parseTimeOnly(value);

  return time ? time.hour * 60 + time.minute : null;
}
