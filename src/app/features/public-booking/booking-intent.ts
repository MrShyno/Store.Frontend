import { sanitizeReturnUrl } from '../../core/auth/area-entry';

/**
 * Booking intent from the URL — Slice 7.2, plan §28.5, design system §13.
 *
 * `/p/:slug/book?serviceId=&date=&startTime=` is a **prefill**, never a
 * reservation. This module only proves the four values are well-formed; the
 * booking page still fetches fresh availability and never submits on its own.
 * Nothing is persisted: no `localStorage`, no `sessionStorage`.
 */

export interface BookingIntent {
  readonly slug: string;
  readonly serviceId: number;
  /** Provider-local ISO date, `YYYY-MM-DD`. */
  readonly date: string;
  /** Provider-local wall clock, `HH:mm`. */
  readonly startTime: string;
}

/** Backend slug rule (`CreateServiceProviderProfileValidation`). */
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isRealDate(value: string): boolean {
  const match = DATE_RE.exec(value);

  if (!match) {
    return false;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(Date.UTC(year, month - 1, day));

  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/** Reads a query value from a `ParamMap` or a plain record. */
function readParam(
  params: { get(name: string): string | null } | Record<string, string | null | undefined>,
  name: string
): string | null {
  if (params && typeof (params as { get?: unknown }).get === 'function') {
    return (params as { get(name: string): string | null }).get(name);
  }

  const value = (params as Record<string, string | null | undefined>)[name];

  return typeof value === 'string' ? value : null;
}

/**
 * Strict parse of the booking URL. Returns `null` for a malformed slug,
 * service id, date or time, so a hostile or stale link can never reach a
 * submit.
 */
export function parseBookingIntent(
  slug: string | null | undefined,
  query: { get(name: string): string | null } | Record<string, string | null | undefined>
): BookingIntent | null {
  const cleanSlug = typeof slug === 'string' ? slug.trim() : '';

  if (!SLUG_RE.test(cleanSlug)) {
    return null;
  }

  const serviceIdText = readParam(query, 'serviceId')?.trim() ?? '';
  const date = readParam(query, 'date')?.trim() ?? '';
  const startTime = readParam(query, 'startTime')?.trim() ?? '';

  if (!/^\d+$/.test(serviceIdText)) {
    return null;
  }

  const serviceId = Number(serviceIdText);

  if (!Number.isSafeInteger(serviceId) || serviceId <= 0) {
    return null;
  }

  if (!isRealDate(date) || !TIME_RE.test(startTime)) {
    return null;
  }

  return { slug: cleanSlug, serviceId, date, startTime };
}

/** `/p/:slug/book?serviceId=&date=&startTime=` — the canonical intent path. */
export function buildBookingPath(intent: BookingIntent): string {
  const params = new URLSearchParams({
    serviceId: String(intent.serviceId),
    date: intent.date,
    startTime: intent.startTime
  });

  return `/p/${intent.slug}/book?${params.toString()}`;
}

/**
 * The login detour for an anonymous submit. The return URL is the validated
 * intent path run through `sanitizeReturnUrl`, so a caller cannot smuggle an
 * external URL into the sign-in screen.
 */
export function buildBookingLoginUrl(intent: BookingIntent): string {
  const target = sanitizeReturnUrl(buildBookingPath(intent));

  return target
    ? `/auth/login?returnUrl=${encodeURIComponent(target)}`
    : '/auth/login';
}

/** The register detour keeps the same validated return URL. */
export function buildBookingRegisterUrl(intent: BookingIntent): string {
  const target = sanitizeReturnUrl(buildBookingPath(intent));

  return target
    ? `/auth/register?returnUrl=${encodeURIComponent(target)}`
    : '/auth/register';
}

/** `'09:30:00'` (wire `TimeOnly`) → `'09:30'`; `null` when it is not one. */
export function toHourMinute(value: string | null | undefined): string | null {
  const match = /^(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?$/.exec(value?.trim() ?? '');

  return match ? `${match[1]}:${match[2]}` : null;
}
