/**
 * Public booking DTOs — Slice 7.1, plan §28.1, guide §11.2.
 *
 * Verified read-only against the backend source before writing these types:
 *  - `Store.Application.DTOs.Providers.PublicServiceProviderDTO`
 *  - `Store.Application.DTOs.Services.PublicServiceDTO`
 *  - `Store.Application.DTOs.Availability.AvailableSlotsDTO` / `AvailableSlotDTO`
 *  - `Store.WebApi.Controllers.Public.ServiceProvidersController`
 *
 * JSON is camelCase (`ResultDTO<T>.Data` → `data`) and a `TimeOnly` / `TimeSpan`
 * is a string on the wire. No field is invented, and no optional field is given
 * a guessed default.
 */

/** `BookingPolicyDTO` — the provider's own booking rules. */
export interface BookingPolicy {
  readonly slotIntervalMinutes: number;
  readonly minimumNoticeMinutes: number;
  readonly maximumAdvanceBookingDays: number;
  readonly cancellationCutoffMinutes: number;
  readonly reschedulingCutoffMinutes: number;
  readonly requiresProviderConfirmation: boolean;
}

/**
 * `PublicServiceProviderDTO` — the guest-readable projection. It excludes the
 * user id, phone, email and account state by design.
 *
 * `timeZoneId` is a .NET `TimeZoneInfo` identifier (possibly a Windows id such
 * as `"Iran Standard Time"`), so it is never passed to `Intl` (§24.6a).
 */
export interface PublicServiceProvider {
  readonly slug: string;
  readonly providerName: string;
  readonly timeZoneId: string;
  readonly bookingPolicy: BookingPolicy;
}

/**
 * `PublicServiceDTO` — only active services are returned. `minPrice`/`maxPrice`
 * are an **advertised range** in the service's own `currency`; they are not a
 * checkout charge and carry no platform fee.
 */
export interface PublicService {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
}

/**
 * `AvailableSlotDTO` — `startUtc`/`endUtc` are instants, `startTime`/`endTime`
 * are provider-local `TimeOnly` wall clocks, and `startOffset`/`endOffset` are
 * the authoritative offset for that instant.
 */
export interface AvailableSlot {
  readonly startUtc: string;
  readonly endUtc: string;
  readonly startTime: string;
  readonly endTime: string;
  readonly startOffset: string;
  readonly endOffset: string;
}

/** `AvailableSlotsDTO` — the backend's own slot calculation for one date. */
export interface AvailableSlots {
  readonly providerSlug: string;
  readonly serviceId: number;
  readonly date: string;
  readonly timeZoneId: string;
  readonly durationMinutes: number;
  readonly slotIntervalMinutes: number;
  readonly slots: readonly AvailableSlot[];
}

/**
 * `CreateBookingRequest` — Slice 7.2, guide §4/§11.5.
 *
 * Verified read-only against `Store.Application.Requests.Bookings.Commands`.
 * The client sends only these four fields: duration, end time, price, platform
 * fee and status are derived on the server.
 */
export interface CreateBookingRequest {
  readonly providerSlug: string;
  readonly serviceId: number;
  /** Provider-local `DateOnly`, `YYYY-MM-DD`. */
  readonly date: string;
  /** Provider-local `TimeOnly`, `HH:mm`. */
  readonly startTime: string;
}

/** `PaymentStatus` — only the wire values this UI branches on. */
export type PaymentStatus =
  | 'Pending'
  | 'Initiated'
  | 'Paid'
  | 'Failed'
  | 'Cancelled'
  | 'Expired'
  | 'RequiresReconciliation';

/** `BookingStatus` — only the wire values this UI branches on. */
export type BookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Cancelled'
  | 'Completed'
  | 'NoShow'
  | 'AwaitingPayment';

/**
 * `PaymentRedirectDTO` — the answer to a created booking: the fee snapshot and
 * the gateway URL to hand the browser. `publicReference` is null only before
 * the payment attempt has one.
 */
export interface PaymentRedirect {
  readonly bookingId: number;
  readonly paymentId: number;
  readonly publicReference: string | null;
  readonly amount: number;
  readonly currency: string;
  readonly paymentStatus: PaymentStatus;
  readonly bookingStatus: BookingStatus;
  readonly expiresAt: string;
  readonly redirectUrl: string;
}

/**
 * `PaymentResultDTO` — the public result-page projection. It has no booking id
 * and no gateway authority; the opaque reference identifies the attempt only.
 */
export interface PaymentResult {
  readonly publicReference: string;
  readonly paymentStatus: PaymentStatus;
  readonly bookingStatus: BookingStatus;
  readonly amount: number;
  readonly currency: string;
  readonly referenceId: string | null;
  readonly isPaid: boolean;
  readonly isPending: boolean;
  readonly requiresReconciliation: boolean;
  readonly verifiedAt: string | null;
  readonly expiresAt: string | null;
}

/**
 * `ConversationDetailsDTO` read by the provider page's «گفت‌وگو با
 * ارائه‌دهنده» CTA. The provider page only needs the conversation id; the
 * canonical conversation client lives in `features/communication`.
 */
export interface StartedConversation {
  readonly id: number;
}
