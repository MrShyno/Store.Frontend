/**
 * Backend error → Persian — design system §16.7, plan §24.6b rule 8.
 *
 * The API answers in English (`"Login successful"`, `"Tokens Expired login
 * again"`, …). That text is never rendered: a known message is mapped, an
 * unknown one is replaced by a Persian fallback chosen from the HTTP status.
 */

import { HttpErrorResponse } from '@angular/common/http';

/** Used whenever nothing better can be said. Never an English string. */
export const API_ERROR_FALLBACK = 'خطایی رخ داد؛ دوباره تلاش کنید.';

const KNOWN_MESSAGES: Readonly<Record<string, string>> = {
  'login successful': 'ورود با موفقیت انجام شد.',
  'tokens expired login again': 'نشست شما منقضی شده است؛ دوباره وارد شوید.',
  'service provider profile not found.': 'پروفایل ارائه‌دهنده برای این حساب ثبت نشده است.',
  'the platform booking fee must be greater than zero.': 'مبلغ هزینهٔ رزرو باید بیشتر از صفر باشد.',
  'the platform fee must be a whole number in its currency unit.':
    'مبلغ هزینهٔ رزرو باید عددی صحیح در واحد پول باشد.',
  'the platform booking fee has not been configured.': 'هزینهٔ رزرو پلتفرم هنوز تنظیم نشده است.',
  'unsupported currency.': 'واحد پول پشتیبانی نمی‌شود.',
  'the platform settings were changed by another request. reload and try again.':
    'تنظیمات پلتفرم توسط درخواست دیگری تغییر کرده است؛ دوباره بارگذاری کنید.',
  'only irr (rial) and irt (toman) platform fees can be paid through zarinpal.':
    'فقط مبلغ به ریال یا تومان قابل پرداخت است.'
};

/** Status-based fallback, used when the message is unmapped. */
export function statusErrorMessage(status: number | null | undefined): string {
  switch (status) {
    case 400:
      return 'اطلاعات ارسال‌شده معتبر نیست.';
    case 401:
      return 'نشست شما منقضی شده است؛ دوباره وارد شوید.';
    case 403:
      return 'دسترسی به این بخش برای شما مجاز نیست.';
    case 404:
      return 'موردی با این مشخصات پیدا نشد.';
    case 409:
      return 'این مورد تغییر کرده است.';
    case 429:
      return 'درخواست‌های شما زیاد بوده است؛ کمی بعد دوباره تلاش کنید.';
    case 0:
      return 'اتصال اینترنت برقرار نیست.';
    default:
      return API_ERROR_FALLBACK;
  }
}

/**
 * Maps one backend `message` to Persian. Returns `null` for an unmapped or
 * empty message so the caller can fall back on the status.
 */
export function mapBackendMessage(message: string | null | undefined): string | null {
  if (typeof message !== 'string') {
    return null;
  }

  const key = message.trim().toLowerCase().replace(/\s+/g, ' ');

  if (!key) {
    return null;
  }

  return KNOWN_MESSAGES[key] ?? null;
}

interface ErrorBody {
  readonly message?: unknown;
  readonly errors?: unknown;
}

function readBody(error: unknown): ErrorBody | null {
  if (error instanceof HttpErrorResponse) {
    const body: unknown = error.error;

    return body && typeof body === 'object' ? (body as ErrorBody) : null;
  }

  if (error && typeof error === 'object' && 'error' in error) {
    const body: unknown = (error as { error?: unknown }).error;

    if (body && typeof body === 'object') {
      return body as ErrorBody;
    }
  }

  return null;
}

export function errorStatus(error: unknown): number | null {
  if (error instanceof HttpErrorResponse) {
    return error.status;
  }

  if (error && typeof error === 'object' && 'status' in error) {
    const status = (error as { status?: unknown }).status;

    return typeof status === 'number' ? status : null;
  }

  return null;
}

/** The first string in `errors[]`, if the envelope carries a list. */
function firstEnvelopeError(body: ErrorBody | null): string | null {
  const errors = body?.errors;

  if (!Array.isArray(errors)) {
    return null;
  }

  for (const entry of errors) {
    if (typeof entry === 'string' && entry.trim()) {
      return entry;
    }
  }

  return null;
}

/**
 * The one function the UI calls: always returns Persian, never the raw English
 * `message` (§16.7 rule, §24.6b rule 8).
 */
export function toApiErrorMessage(error: unknown): string {
  const body = readBody(error);
  const message = typeof body?.message === 'string' ? body.message : null;
  const mapped = mapBackendMessage(message) ?? mapBackendMessage(firstEnvelopeError(body));

  if (mapped) {
    return mapped;
  }

  const status = errorStatus(error);

  return status !== null ? statusErrorMessage(status) : API_ERROR_FALLBACK;
}
