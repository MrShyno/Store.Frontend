/**
 * Explicit-zone formatting — design system §14/§16.6, plan §24.6a.
 *
 * Rules enforced here:
 *  1. No implicit zone. Every `Intl` call receives a `timeZone`; there is no
 *     default zone constant anywhere in this module.
 *  2. An unverified id (e.g. the Windows `"Iran Standard Time"`) is never used
 *     for conversion — `Intl` throws `RangeError`, so it is caught and the
 *     caller degrades to the API's own local/offset value (§14.2).
 *  3. Offset-bearing values are formatted from their own offset, with no zone
 *     id at all.
 *  4. Viewer time is opt-in and label-able; it is never a stand-in for the
 *     provider's zone.
 */

import { formatJalali, formatJalaliAt, parseDisplayDate, type JalaliFormat } from './calendar';
import { parseInstant } from './datetime';

/** True only when the browser accepts the id as an IANA zone. */
export function isSupportedTimeZone(timeZone: string | null | undefined): boolean {
  if (!timeZone || !timeZone.trim()) {
    return false;
  }

  try {
    new Intl.DateTimeFormat('en-US', { timeZone }).format(0);

    return true;
  } catch {
    return false;
  }
}

/**
 * The viewer's own zone, read from the environment. Explicit output only: a
 * surface that uses it must say «به وقت شما» (§14.1). It is never used when a
 * provider-local value exists.
 */
export function getViewerTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

/**
 * Formats an instant in a verified zone. Returns `null` when the zone is not
 * supported or the value is not an instant, so the caller can show the
 * API-supplied local value instead.
 */
export function formatInstantInZone(
  instant: string | Date | null | undefined,
  timeZone: string | null | undefined,
  format: JalaliFormat = 'date'
): string | null {
  const date = parseInstant(instant);

  if (!date || !isSupportedTimeZone(timeZone)) {
    return null;
  }

  try {
    return formatJalaliAt(date, timeZone as string, format);
  } catch {
    return null;
  }
}

/** Viewer-time rendering, for surfaces labelled «به وقت شما». */
export function formatInstantForViewer(
  instant: string | Date | null | undefined,
  format: JalaliFormat = 'date'
): string | null {
  return formatInstantInZone(instant, getViewerTimeZone(), format);
}

/**
 * Formats an offset-bearing value (`DateTimeOffset`, `StartOffset` +
 * `StartTime`) from its own offset — the authoritative display value
 * (§24.6a, preference order). No zone id is involved.
 */
export function formatOffsetValue(
  value: string | Date | null | undefined,
  format: JalaliFormat = 'date'
): string {
  return formatJalali(parseDisplayDate(value), format);
}
