/**
 * Persian notification presentation — Slice 7.6.
 *
 * The backend writes `title` and `message` in English (`BookingNotificationFactory`,
 * `MessageNotificationFactory`), so its strings are never rendered. Each known
 * `NotificationType` gets a Persian title, a Persian summary, an icon and a
 * non-colour signal (the label itself). The English text gap is recorded in the
 * plan's Backend Improvement Opportunities.
 */

import { BadgeTone } from '../../../shared/ui/badge/badge';
import { IconName } from '../../../shared/ui/icon/icon';
import { AppNotification, NotificationType } from './notifications.models';

export interface NotificationPresentation {
  readonly title: string;
  readonly description: string;
  readonly icon: IconName;
  readonly tone: BadgeTone;
}

const PRESENTATIONS: Readonly<Record<NotificationType, NotificationPresentation>> = {
  BookingPaidAwaitingConfirmation: {
    title: 'رزرو پرداخت‌شدهٔ در انتظار تأیید',
    description: 'یک رزرو پرداخت‌شده برای تأیید شما آماده است.',
    icon: 'calendar',
    tone: 'warning'
  },
  BookingPaidConfirmed: {
    title: 'رزرو پرداخت‌شدهٔ تأییدشده',
    description: 'رزرو پرداخت‌شده به‌صورت خودکار تأیید شد.',
    icon: 'check',
    tone: 'success'
  },
  BookingConfirmed: {
    title: 'نوبت تأیید شد',
    description: 'نوبت شما تأیید شد.',
    icon: 'calendar',
    tone: 'success'
  },
  BookingCancelled: {
    title: 'نوبت لغو شد',
    description: 'نوبت شما لغو شد.',
    icon: 'close',
    tone: 'danger'
  },
  BookingRescheduled: {
    title: 'زمان نوبت تغییر کرد',
    description: 'زمان نوبت شما جابه‌جا شد.',
    icon: 'clock',
    tone: 'info'
  },
  BookingCompleted: {
    title: 'نوبت انجام شد',
    description: 'نوبت شما انجام‌شده ثبت شد.',
    icon: 'check',
    tone: 'neutral'
  },
  NewMessageReceived: {
    title: 'پیام تازه',
    description: 'پیام تازه‌ای برای شما آمده است.',
    icon: 'message',
    tone: 'info'
  }
};

const FALLBACK: NotificationPresentation = {
  title: 'اعلان تازه',
  description: 'اعلان تازه‌ای برای شما ثبت شده است.',
  icon: 'bell',
  tone: 'neutral'
};

export function notificationPresentation(
  type: NotificationType | string
): NotificationPresentation {
  return PRESENTATIONS[type as NotificationType] ?? FALLBACK;
}

/**
 * The destination a notification points at, or `null` when none is safe.
 *
 * Booking references resolve to the owning area: a provider-facing paid-booking
 * type opens `/provider/bookings/:id`, every other booking type opens
 * `/customer/bookings/:id`. A `NewMessageReceived` notification opens the
 * conversation thread in the customer mount, because the notifications screen
 * itself lives in `/customer/notifications` (Slice 7.7).
 */
export function notificationDeepLink(notification: AppNotification): string | null {
  if (
    notification.referenceType === 'Booking' &&
    notification.referenceId !== null &&
    notification.referenceId > 0
  ) {
    const providerFacing =
      notification.type === 'BookingPaidAwaitingConfirmation' ||
      notification.type === 'BookingPaidConfirmed';

    return providerFacing
      ? `/provider/bookings/${notification.referenceId}`
      : `/customer/bookings/${notification.referenceId}`;
  }

  if (
    notification.type === 'NewMessageReceived' &&
    notification.referenceId !== null &&
    notification.referenceId > 0
  ) {
    return `/customer/messages/${notification.referenceId}`;
  }

  return null;
}
