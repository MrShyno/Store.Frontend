/**
 * Label maps — design system §16.5, plan §24.6c/§24.6d.
 *
 * A map is keyed by the **raw wire value** and yields the Persian label. The
 * wire value never changes, a form submits the raw value, and an unknown value
 * is shown as-is instead of being guessed or replaced by a default.
 */

export type LabelMap<T extends string> = Readonly<Record<T, string>>;

/** The single em-dash placeholder for "no value" (§16.2, §14). */
export const EMPTY_LABEL = '—';

/**
 * Known value → Persian label; `null`/`undefined` → `—`; an unknown raw value
 * is returned verbatim so it stays honest (§24.6c rule 6).
 */
export function labelOf<T extends string>(
  map: LabelMap<T>,
  value: T | string | null | undefined
): string {
  if (value === null || value === undefined || value === '') {
    return EMPTY_LABEL;
  }

  const label = (map as Readonly<Record<string, string>>)[value];

  return label ?? value;
}

export type CurrencyCode = 'IRT' | 'IRR';

export const CURRENCY_LABELS: LabelMap<CurrencyCode> = {
  IRT: 'تومان',
  IRR: 'ریال'
} as const;

/**
 * Persian label for a currency code, or `null` when the record carries no
 * code. Comparison is case-insensitive; an unknown code is **not** guessed
 * (the caller renders it verbatim, Latin and isolated).
 */
export function currencyLabel(currency: string | null | undefined): string | null {
  if (!currency) {
    return null;
  }

  return CURRENCY_LABELS[currency.trim().toUpperCase() as CurrencyCode] ?? null;
}

/** Currency shown raw when the code is not one of the known labels. */
export function currencyLabelOrCode(currency: string | null | undefined): string | null {
  if (!currency || !currency.trim()) {
    return null;
  }

  return currencyLabel(currency) ?? currency.trim();
}

export type PaymentStatusValue =
  | 'Pending'
  | 'Initiated'
  | 'Paid'
  | 'Failed'
  | 'Expired'
  | 'RequiresReconciliation';

export const PAYMENT_STATUS_LABELS: LabelMap<PaymentStatusValue> = {
  Pending: 'در انتظار تأیید',
  Initiated: 'در حال پرداخت',
  Paid: 'پرداخت‌شده',
  Failed: 'ناموفق',
  Expired: 'منقضی',
  RequiresReconciliation: 'در حال بررسی'
} as const;

export type BookingStatusValue =
  | 'Pending'
  | 'AwaitingPayment'
  | 'Confirmed'
  | 'Completed'
  | 'Cancelled'
  | 'NoShow';

export const BOOKING_STATUS_LABELS: LabelMap<BookingStatusValue> = {
  Pending: 'در انتظار تأیید',
  AwaitingPayment: 'در انتظار پرداخت',
  Confirmed: 'تأییدشده',
  Completed: 'انجام‌شده',
  Cancelled: 'لغو‌شده',
  NoShow: 'عدم حضور'
} as const;

export type RoleValue = 'SuperAdmin' | 'User';

/** Display only — the identifier `SuperAdmin` stays unchanged on the wire. */
export const ROLE_LABELS: LabelMap<RoleValue> = {
  SuperAdmin: 'مدیر کل',
  User: 'کاربر'
} as const;

export type WeekDayValue =
  | 'Saturday'
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday';

/** .NET `DayOfWeek` names, mapped by the raw value the API returns. */
export const WEEK_DAY_LABELS: LabelMap<WeekDayValue> = {
  Saturday: 'شنبه',
  Sunday: 'یکشنبه',
  Monday: 'دوشنبه',
  Tuesday: 'سه‌شنبه',
  Wednesday: 'چهارشنبه',
  Thursday: 'پنجشنبه',
  Friday: 'جمعه'
} as const;
