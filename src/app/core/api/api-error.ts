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
    'فقط مبلغ به ریال یا تومان قابل پرداخت است.',
  'the payment gateway did not accept the payment request. please try again.':
    'درگاه پرداخت درخواست را نپذیرفت؛ دوباره تلاش کنید.',
  'this booking can no longer be cancelled.': 'این نوبت دیگر قابل لغو نیست.',
  'the cancellation window for this booking has passed.': 'مهلت لغو این نوبت گذشته است.',
  'this booking can no longer be rescheduled.': 'این نوبت دیگر قابل تغییر زمان نیست.',
  'the rescheduling window for this booking has passed.':
    'مهلت تغییر زمان این نوبت گذشته است.',
  'the new appointment time must differ from the current one.':
    'زمان جدید باید با زمان فعلی متفاوت باشد.',
  'the requested date is in the past.': 'تاریخ انتخاب‌شده گذشته است.',
  'the requested date is beyond the maximum advance booking period.':
    'تاریخ انتخاب‌شده بیش از حد دور است.',
  'the selected time is not available for this booking.':
    'این زمان برای این نوبت در دسترس نیست.',
  'the selected time was just taken by another booking. refresh availability and try again.':
    'این زمان همین حالا رزرو شد؛ زمان دیگری انتخاب کنید.',
  'this booking is no longer waiting for payment. please create a new booking.':
    'این نوبت دیگر در انتظار پرداخت نیست.',
  'this booking already has a completed payment.': 'پرداخت این نوبت قبلاً انجام شده است.',
  "the selected start time does not exist in the provider's time zone on that date.":
    'این ساعت در منطقهٔ زمانی ارائه‌دهنده در آن تاریخ وجود ندارد.',
  'this booking slug is already taken.': 'این نشانی عمومی قبلاً استفاده شده است.',
  'this user already owns a service provider profile.':
    'برای این حساب قبلاً پروفایل ارائه‌دهنده ساخته شده است.',
  'time zone must be a valid iana or system time zone identifier.':
    'شناسهٔ منطقهٔ زمانی معتبر نیست.',
  'slug must contain lowercase letters, numbers and single hyphens only.':
    'نشانی عمومی فقط می‌تواند شامل حروف کوچک انگلیسی، عدد و خط تیرهٔ تنها باشد.',
  'slot interval must be between 5 and 480 minutes.':
    'فاصلهٔ زمانی نوبت‌ها باید بین ۵ تا ۴۸۰ دقیقه باشد.',
  'minimum booking notice must be between 0 and 10080 minutes.':
    'حداقل زمان اطلاع قبلی باید بین ۰ تا ۱۰۰۸۰ دقیقه باشد.',
  'maximum advance booking period must be between 1 and 365 days.':
    'حداکثر بازهٔ رزرو از پیش باید بین ۱ تا ۳۶۵ روز باشد.',
  'cancellation cutoff must be between 0 and 10080 minutes.':
    'مهلت لغو باید بین ۰ تا ۱۰۰۸۰ دقیقه باشد.',
  'rescheduling cutoff must be between 0 and 10080 minutes.':
    'مهلت تغییر زمان باید بین ۰ تا ۱۰۰۸۰ دقیقه باشد.',
  'service not found.': 'سرویس پیدا نشد.',
  'duration must be between 1 and 1440 minutes.':
    'مدت سرویس باید بین ۱ تا ۱۴۴۰ دقیقه باشد.',
  'maximum price must be greater than or equal to minimum price.':
    'حداکثر قیمت باید بزرگ‌تر یا مساوی حداقل قیمت باشد.',
  'you cannot start a conversation with yourself.':
    'نمی‌توانید با خودتان گفت‌وگو شروع کنید.',
  'provider not found.': 'ارائه‌دهنده پیدا نشد.',
  'conversation not found.': 'این گفت‌وگو یافت نشد.',
  'a message cannot be empty.': 'پیام نمی‌تواند خالی باشد.',
  'a message cannot be longer than 2000 characters.':
    'متن پیام نباید بیشتر از ۲۰۰۰ نویسه باشد.',
  'a message must contain text or an attachment.':
    'پیام باید متن یا تصویر داشته باشد.',
  'a message can contain at most 4 attachments.':
    'حداکثر ۴ تصویر در هر پیام می‌توانید بفرستید.',
  'an attachment cannot be empty.': 'تصویر انتخاب‌شده خالی است.',
  'an attachment cannot be larger than 5242880 bytes.':
    'حجم هر تصویر نباید بیشتر از ۵ مگابایت باشد.',
  'only jpeg, png and webp images are supported.':
    'فقط تصویر JPEG، PNG یا WebP پشتیبانی می‌شود.',
  'the message could not be sent.': 'ارسال پیام ناموفق بود؛ دوباره تلاش کنید.',
  'the attachment content is unavailable.': 'محتوای تصویر در دسترس نیست.'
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
