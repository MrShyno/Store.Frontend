/**
 * Customer booking DTOs — Slice 7.3, plan §28.1, guide §7.7.
 *
 * Verified read-only against the backend source and against live responses on
 * 2026-12-11 before these types were written:
 *  - `Store.Application.DTOs.Bookings.CustomerBookingDTO`
 *  - `Store.Application.DTOs.Bookings.BookingHistoryDTO`
 *  - `Store.Application.DTOs.Bookings.BookingDTO` (cancel/reschedule answer)
 *  - `Store.Application.DTOs.Payments.PaymentStatusDTO`
 *  - `Store.Application.DTOs.Payments.PaymentRedirectDTO` (retry answer)
 *
 * `CustomerBookingDTO` deliberately has **no** `providerSlug`, no advertised
 * service price range and no payment-hold instant. Those gaps are recorded in
 * the plan rather than guessed here.
 */

/** `BookingStatus` — only the wire values this UI branches on. */
export type CustomerBookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Cancelled'
  | 'Completed'
  | 'NoShow'
  | 'AwaitingPayment';

/** `PaymentStatus` — only the wire values this UI branches on. */
export type CustomerPaymentStatus =
  | 'Pending'
  | 'Initiated'
  | 'Paid'
  | 'Failed'
  | 'Cancelled'
  | 'Expired'
  | 'RequiresReconciliation';

/** `BookingHistoryAction` — the append-only history enum, verbatim. */
export type BookingHistoryAction =
  | 'Created'
  | 'Confirmed'
  | 'Cancelled'
  | 'Rescheduled'
  | 'Completed'
  | 'NoShow'
  | 'PaymentPending'
  | 'PaymentReceived'
  | 'PaymentFailed'
  | 'PaymentExpired';

/** `PagedResult<T>` from `Store.Application.Commons.Pagination`. */
export interface PagedResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly rowCount: number;
  readonly totalPages: number;
}

/**
 * `CustomerBookingDTO` — the customer's own appointment. Amounts are the
 * platform booking fee only; the final service price is settled with the
 * provider and is not represented.
 *
 * `startLocal`/`endLocal` carry the provider's offset for that instant and are
 * the authoritative wall clock. `providerTimeZoneId` is a .NET zone id and is
 * never passed to `Intl`.
 */
export interface CustomerBooking {
  readonly bookingId: number;
  readonly startAtUtc: string;
  readonly endAtUtc: string;
  readonly bookingStatus: CustomerBookingStatus;
  readonly createdAt: string;
  readonly providerName: string;
  readonly providerBusinessName: string | null;
  readonly providerTimeZoneId: string;
  readonly startLocal: string | null;
  readonly endLocal: string | null;
  readonly serviceId: number;
  readonly serviceName: string;
  readonly durationMinutes: number;
  readonly platformFeeAmount: number;
  readonly platformFeeCurrency: string | null;
  readonly paymentStatus: CustomerPaymentStatus | null;
  readonly paymentReference: string | null;
}

/** Query shape of `GET /customer/bookings`; absent values are not sent. */
export interface CustomerBookingQuery {
  readonly status?: CustomerBookingStatus;
  readonly paymentStatus?: CustomerPaymentStatus;
  readonly from?: string;
  readonly to?: string;
  readonly upcoming?: boolean;
  readonly page?: number;
  readonly pageSize?: number;
  readonly sortDirection?: 'asc' | 'desc';
}

/** `BookingHistoryDTO` — one append-only change. */
export interface BookingHistoryEntry {
  readonly id: number;
  readonly action: BookingHistoryAction;
  readonly previousStatus: CustomerBookingStatus | null;
  readonly newStatus: CustomerBookingStatus | null;
  readonly previousStartAtUtc: string | null;
  readonly previousEndAtUtc: string | null;
  readonly newStartAtUtc: string | null;
  readonly newEndAtUtc: string | null;
  readonly changedByUserId: number | null;
  readonly changedByName: string | null;
  readonly reason: string | null;
  readonly createdAt: string;
}

/** `PaymentStatusDTO` — the latest attempt of one owned booking. */
export interface BookingPayment {
  readonly bookingId: number;
  readonly bookingStatus: CustomerBookingStatus;
  readonly paymentId: number | null;
  readonly publicReference: string | null;
  readonly amount: number | null;
  readonly currency: string | null;
  readonly paymentStatus: CustomerPaymentStatus | null;
  readonly authority: string | null;
  readonly referenceId: string | null;
  readonly redirectUrl: string | null;
  readonly requestedAt: string | null;
  readonly verifiedAt: string | null;
  readonly expiresAt: string | null;
  readonly failureCode: number | null;
  readonly failureMessage: string | null;
  readonly reconciliationReason: string | null;
  readonly isPaid: boolean;
  readonly requiresReconciliation: boolean;
}

/** `BookingDTO` — the answer to cancel/reschedule, with the provider slug. */
export interface BookingActionResult {
  readonly id: number;
  readonly serviceProviderProfileId: number;
  readonly providerSlug: string;
  readonly serviceId: number;
  readonly serviceName: string;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
  readonly startAtUtc: string;
  readonly endAtUtc: string;
  readonly status: CustomerBookingStatus;
  readonly createdAt: string;
}

/** `PaymentRedirectDTO` — the answer to a payment retry. */
export interface RetryPaymentRedirect {
  readonly bookingId: number;
  readonly paymentId: number;
  readonly publicReference: string | null;
  readonly amount: number;
  readonly currency: string;
  readonly paymentStatus: CustomerPaymentStatus;
  readonly bookingStatus: CustomerBookingStatus;
  readonly expiresAt: string;
  readonly redirectUrl: string;
}

/** Body of `POST /customer/bookings/{id}/cancel` (`CancelBookingBody`). */
export interface CancelBookingBody {
  readonly reason: string | null;
}

/** Body of `POST /customer/bookings/{id}/reschedule` (`RescheduleBookingBody`). */
export interface RescheduleBookingBody {
  /** Provider-local `DateOnly`, `YYYY-MM-DD`. */
  readonly date: string;
  /** Provider-local `TimeOnly`, `HH:mm`. */
  readonly startTime: string;
  readonly reason: string | null;
}
