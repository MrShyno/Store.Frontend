/**
 * Provider-local time helpers — Slice 7.5, design system §14, plan §24.6a.
 *
 * `ProviderBookingDTO` carries only UTC instants (`StartAtUtc`, `EndAtUtc`,
 * `CreatedAt`): there is no `startLocal`/`endLocal` and no offset. The provider's
 * own zone comes from `GetMyProfile().timeZoneId`, so the conversion is done
 * with that verified id. When the id is not a browser-supported IANA zone
 * (e.g. the Windows `"Iran Standard Time"`), no conversion is attempted and the
 * caller shows the viewer's zone with its own label instead (§14.2).
 */

import { formatJalali, formatJalaliAt, parseDisplayDate } from '../../shared/utils/calendar';
import { parseInstant } from '../../shared/utils/datetime';
import { formatInstantInZone, isSupportedTimeZone } from '../../shared/utils/timezone';

export interface ZonedText {
  readonly text: string;
  /** True only when the value was rendered in the provider's verified zone. */
  readonly providerZone: boolean;
}

const DATE_ONLY_RE = /^\d{4}-\d{2}-\d{2}$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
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

/** The provider's own calendar day (`YYYY-MM-DD`), or the device's when unverified. */
export function zoneTodayIso(timeZone: string | null | undefined, now: Date = new Date()): string {
  if (isSupportedTimeZone(timeZone)) {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timeZone as string,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
      }).formatToParts(now);
      const year = parts.find((part) => part.type === 'year')?.value;
      const month = parts.find((part) => part.type === 'month')?.value;
      const day = parts.find((part) => part.type === 'day')?.value;

      if (year && month && day) {
        return `${year}-${month}-${day}`;
      }
    } catch {
      // Fall through to the device's calendar day.
    }
  }

  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Adds whole days to a `YYYY-MM-DD` day without any zone shift. */
export function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** True when the value is already a plain calendar day. */
export function isCalendarDay(value: string | null | undefined): boolean {
  return !!value && DATE_ONLY_RE.test(value);
}

/** Jalali date of an instant: provider zone when verified, viewer zone otherwise. */
export function dateIn(
  value: string | null | undefined,
  timeZone: string | null | undefined
): ZonedText {
  const instant = asUtcInstant(value);
  const inProviderZone = formatInstantInZone(instant, timeZone, 'date');

  if (inProviderZone) {
    return { text: inProviderZone, providerZone: true };
  }

  const viewer = parseInstant(instant);

  return { text: formatJalali(viewer, 'date'), providerZone: false };
}

/** `HH:mm` of an instant, in the same zone choice as `dateIn`. */
export function timeIn(
  value: string | null | undefined,
  timeZone: string | null | undefined
): ZonedText {
  const instant = asUtcInstant(value);
  const inProviderZone = formatInstantInZone(instant, timeZone, 'time');

  if (inProviderZone) {
    return { text: inProviderZone, providerZone: true };
  }

  return { text: formatJalali(parseInstant(instant), 'time'), providerZone: false };
}

/** Jalali day and time of an instant, for a technical timestamp row. */
export function dateTimeIn(
  value: string | null | undefined,
  timeZone: string | null | undefined
): ZonedText {
  const instant = asUtcInstant(value);
  const inProviderZone = formatInstantInZone(instant, timeZone, 'dateTime');

  if (inProviderZone) {
    return { text: inProviderZone, providerZone: true };
  }

  return { text: formatJalali(parseInstant(instant), 'dateTime'), providerZone: false };
}

/** Jalali date of a plain calendar day (`DateOnly`), never converted. */
export function dayLabel(value: string | null | undefined): string {
  return isCalendarDay(value) ? formatJalali(parseDisplayDate(value), 'date') : '—';
}

/** One label for a list of instants: «به وقت ارائه‌دهنده» only when it is true. */
export function zoneNote(providerZone: boolean): string {
  return providerZone ? 'به وقت ارائه‌دهنده' : 'به وقت دستگاه شما';
}

/** Kept for symmetry with the page formatters; formats one wall-clock time. */
export function wallClockTime(timeZone: string | null, time: string): string {
  if (!timeZone) {
    return time;
  }

  return formatJalaliAt(parseDisplayDate(time), timeZone, 'time');
}
