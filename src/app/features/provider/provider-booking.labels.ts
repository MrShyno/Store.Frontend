/**
 * Persian labels for provider booking wire values — plan §24.6d, design system §16.5.
 *
 * The status labels come from the one shared map, so «تأیید‌شده» has a single
 * spelling in both areas. Only provider-specific copy lives here.
 */

import { BOOKING_STATUS_LABELS } from '../../shared/i18n/labels';
import { BadgeTone } from '../../shared/ui/badge/badge';
import { ProviderBookingStatus } from './provider.models';

export const PROVIDER_BOOKING_STATUS_TONES: Readonly<Record<ProviderBookingStatus, BadgeTone>> = {
  AwaitingPayment: 'warning',
  Pending: 'info',
  Confirmed: 'success',
  Completed: 'neutral',
  Cancelled: 'neutral',
  NoShow: 'danger'
};

export function providerBookingStatusLabel(status: ProviderBookingStatus): string {
  return BOOKING_STATUS_LABELS[status] ?? status;
}

export function providerBookingStatusTone(status: ProviderBookingStatus): BadgeTone {
  return PROVIDER_BOOKING_STATUS_TONES[status] ?? 'neutral';
}

/** The provider's next step, or `null` when the booking is closed. */
export function nextActionLabel(status: ProviderBookingStatus): string | null {
  switch (status) {
    case 'Pending':
      return 'تأیید نوبت';
    case 'Confirmed':
      return 'ثبت انجام نوبت';
    default:
      return null;
  }
}

/** Filter options; `''` means "no status filter" and is never sent. */
export const PROVIDER_STATUS_OPTIONS: readonly { value: string; label: string }[] = [
  { value: '', label: 'همهٔ وضعیت‌ها' },
  ...Object.entries(BOOKING_STATUS_LABELS).map(([value, label]) => ({ value, label }))
];
