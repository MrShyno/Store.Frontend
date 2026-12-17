/**
 * Persian labels for the customer booking wire values — plan §24.6d.
 *
 * Booking and payment labels reuse the shared maps in `shared/i18n/labels.ts`
 * so a status never has two spellings. Keys are the raw enum values on the
 * wire; a form or a request never sends a label back.
 */

import {
  BOOKING_STATUS_LABELS,
  LabelMap,
  PAYMENT_STATUS_LABELS
} from '../../../shared/i18n/labels';
import { BadgeTone } from '../../../shared/ui/badge/badge';
import {
  BookingHistoryAction,
  CustomerBookingStatus,
  CustomerPaymentStatus
} from './customer-bookings.models';

/** The shared map lacks only the customer-side `Cancelled` payment value. */
export const CUSTOMER_PAYMENT_STATUS_LABELS: LabelMap<CustomerPaymentStatus> = {
  ...PAYMENT_STATUS_LABELS,
  Cancelled: 'لغو‌شده'
};

export const BOOKING_ACTION_LABELS: LabelMap<BookingHistoryAction> = {
  Created: 'ایجاد نوبت',
  Confirmed: 'تأیید نوبت',
  Cancelled: 'لغو نوبت',
  Rescheduled: 'تغییر زمان',
  Completed: 'تکمیل نوبت',
  NoShow: 'عدم حضور',
  PaymentPending: 'شروع پرداخت',
  PaymentReceived: 'دریافت پرداخت',
  PaymentFailed: 'پرداخت ناموفق',
  PaymentExpired: 'انقضای پرداخت'
};

/** Status tone is never the only signal: the label always renders with it. */
export const BOOKING_STATUS_TONES: Readonly<Record<CustomerBookingStatus, BadgeTone>> = {
  AwaitingPayment: 'warning',
  Pending: 'info',
  Confirmed: 'success',
  Completed: 'neutral',
  Cancelled: 'neutral',
  NoShow: 'danger'
};

export const PAYMENT_STATUS_TONES: Readonly<Record<CustomerPaymentStatus, BadgeTone>> = {
  Pending: 'warning',
  Initiated: 'info',
  Paid: 'success',
  Failed: 'danger',
  Cancelled: 'neutral',
  Expired: 'neutral',
  RequiresReconciliation: 'warning'
};

export function bookingStatusLabel(status: CustomerBookingStatus): string {
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function paymentStatusLabel(status: CustomerPaymentStatus | null): string | null {
  return status ? CUSTOMER_PAYMENT_STATUS_LABELS[status] ?? status : null;
}

export function bookingActionLabel(action: BookingHistoryAction): string {
  return BOOKING_ACTION_LABELS[action] ?? action;
}

export function bookingStatusTone(status: CustomerBookingStatus): BadgeTone {
  return BOOKING_STATUS_TONES[status] ?? 'neutral';
}

export function paymentStatusTone(status: CustomerPaymentStatus): BadgeTone {
  return PAYMENT_STATUS_TONES[status] ?? 'neutral';
}

/** A terminal booking never offers cancel or reschedule. */
export function isTerminalStatus(status: CustomerBookingStatus): boolean {
  return status === 'Cancelled' || status === 'Completed' || status === 'NoShow';
}

/** Options for the filter sheet; `''` means "no filter" and is never sent. */
export const BOOKING_STATUS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'همهٔ وضعیت‌ها' },
  ...Object.entries(BOOKING_STATUS_LABELS).map(([value, label]) => ({ value, label }))
];

export const PAYMENT_STATUS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'همهٔ وضعیت‌های پرداخت' },
  ...Object.entries(CUSTOMER_PAYMENT_STATUS_LABELS).map(([value, label]) => ({
    value,
    label
  }))
];

export const SORT_OPTIONS: readonly { value: string; label: string }[] = [
  { value: 'desc', label: 'جدیدترین' },
  { value: 'asc', label: 'قدیمی‌ترین' }
];
