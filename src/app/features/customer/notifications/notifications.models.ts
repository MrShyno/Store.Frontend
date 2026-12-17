/**
 * In-app notification DTOs — Slice 7.6, plan §28.1, guide §9.
 *
 * Verified read-only against `D:/work/Projects/Store` on 2026-12-12:
 *  - `Controllers/Customer/NotificationController` (four routes)
 *  - `DTOs/Notifications/NotificationDTO`
 *  - `Requests/Notifications/NotificationRequests`
 *  - `Domain/Enums/NotificationType`
 *
 * The wire `type` is a string because the Web API registers
 * `JsonStringEnumConverter`. `readAt` is the only read marker; `isRead` is a
 * derived convenience field the API also sends.
 */

/** `NotificationType` — every value the backend produces. */
export type NotificationType =
  | 'BookingPaidAwaitingConfirmation'
  | 'BookingPaidConfirmed'
  | 'BookingConfirmed'
  | 'BookingCancelled'
  | 'BookingRescheduled'
  | 'BookingCompleted'
  | 'NewMessageReceived';

/** `NotificationDTO` — one recipient's notification. */
export interface AppNotification {
  readonly id: number;
  readonly type: NotificationType;
  readonly title: string;
  readonly message: string;
  readonly referenceType: string | null;
  readonly referenceId: number | null;
  readonly isRead: boolean;
  readonly readAt: string | null;
  readonly createdAt: string;
}

/** Query shape of `GET /customer/notifications`; an absent `isRead` means all. */
export interface NotificationQuery {
  readonly isRead?: boolean;
  readonly page?: number;
  readonly pageSize?: number;
}
