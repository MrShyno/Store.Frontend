/**
 * Provider-owned DTOs — Slice 7.4, plan §28.1, guide §11.3.
 *
 * Verified read-only against `D:/work/Projects/Store` on 2026-12-11:
 *  - `ServiceProviderProfileDTO`, `BookingPolicyDTO`
 *  - `CreateServiceProviderProfileRequest`, `UpdateServiceProviderProfileRequest`,
 *    `ChangeServiceProviderSlugRequest`
 *  - the FluentValidation rules in `Validations/Providers`
 *  - `ServiceDTO` and the service command/query requests
 *
 * The profile has no business name, bio or address: the backend's owned view is
 * `Id, UserId, Slug, TimeZoneId, IsActive, BookingPolicy, CreatedAt, UpdatedAt`.
 * Nothing is invented here.
 */

/** `BookingPolicyDTO` — the provider's own booking rules. */
export interface ProviderBookingPolicy {
  readonly slotIntervalMinutes: number;
  readonly minimumNoticeMinutes: number;
  readonly maximumAdvanceBookingDays: number;
  readonly cancellationCutoffMinutes: number;
  readonly reschedulingCutoffMinutes: number;
  readonly requiresProviderConfirmation: boolean;
}

/** `ServiceProviderProfileDTO` — the provider's own management projection. */
export interface ProviderProfile {
  readonly id: number;
  readonly userId: number;
  readonly slug: string;
  readonly timeZoneId: string;
  readonly isActive: boolean;
  readonly bookingPolicy: ProviderBookingPolicy;
  readonly createdAt: string;
  readonly updatedAt: string | null;
}

/** `CreateServiceProviderProfileRequest` as the controller binds it. */
export interface CreateProviderProfileRequest {
  readonly slug: string;
  readonly timeZoneId: string;
  readonly bookingPolicy?: ProviderBookingPolicy;
}

/** `UpdateServiceProviderProfileRequest` — time zone and policy only. */
export interface UpdateProviderProfileRequest {
  readonly timeZoneId: string;
  readonly bookingPolicy: ProviderBookingPolicy;
}

/** `ServiceDTO` — provider-owned service. `currency` may be null. */
export interface ProviderService {
  readonly id: number;
  readonly name: string;
  readonly description: string | null;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
  readonly isActive: boolean;
  readonly createdAt: string;
}

/** `CreateServiceRequest` as the controller binds it. */
export interface CreateServiceRequest {
  readonly name: string;
  readonly description: string | null;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
}

/** `UpdateServiceBody` — the id is the route value, not a body field. */
export interface UpdateServiceRequest {
  readonly name: string;
  readonly description: string | null;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
}

/* ------------------------------------------------------------------------- *
 * Slice 7.5 — working schedule, exceptions and provider bookings.
 * Verified read-only against `D:/work/Projects/Store` on 2026-12-12:
 *  - `WorkingScheduleDTO`, `WorkingTimeRangeDTO`, `ScheduleExceptionDTO`,
 *    `ScheduleExceptionRangeDTO`
 *  - `AddWorkingTimeRangeRequest`, `UpdateWorkingTimeRangeBody`,
 *    `Enable/DisableWorkingTimeRangeRequest` (`{ rangeId }`),
 *    `SetScheduleExceptionRequest`, `RemoveScheduleExceptionRequest`
 *  - `ProviderBookingDTO`, `GetProviderBookingsRequest`
 *  - `ConfirmBookingBody` / `CompleteBookingBody` / `MarkBookingAsNoShowBody`
 *
 * The Web API registers `JsonStringEnumConverter`, so `DayOfWeek` and
 * `BookingStatus` travel as names and `TimeOnly` as `HH:mm:ss`.
 * ------------------------------------------------------------------------- */

/** raw .NET `DayOfWeek` wire value. */
export type ProviderWeekDay =
  | 'Saturday'
  | 'Sunday'
  | 'Monday'
  | 'Tuesday'
  | 'Wednesday'
  | 'Thursday'
  | 'Friday';

/** `WorkingTimeRangeDTO`. `startTime`/`endTime` are provider-local `TimeOnly`. */
export interface ProviderWorkingRange {
  readonly id: number;
  readonly dayOfWeek: ProviderWeekDay;
  readonly startTime: string;
  readonly endTime: string;
  readonly isActive: boolean;
}

/** `WorkingScheduleDTO` — one schedule per provider, all of its ranges. */
export interface ProviderWorkingSchedule {
  readonly id: number;
  readonly serviceProviderProfileId: number;
  readonly ranges: readonly ProviderWorkingRange[];
}

/** `ScheduleExceptionRangeDTO` — a provider-local custom range. */
export interface ProviderExceptionRange {
  readonly id: number;
  readonly startTime: string;
  readonly endTime: string;
}

/** `ScheduleExceptionDTO` — one date, closed or with custom hours. */
export interface ProviderScheduleException {
  readonly id: number;
  /** `DateOnly`, `YYYY-MM-DD`. */
  readonly date: string;
  readonly isClosed: boolean;
  readonly ranges: readonly ProviderExceptionRange[];
}

/** Body of `POST AddWorkingTimeRange` and `PUT UpdateWorkingTimeRange/{id}`. */
export interface WorkingRangeRequest {
  readonly dayOfWeek: ProviderWeekDay;
  /** `TimeOnly` — `HH:mm:ss`. */
  readonly startTime: string;
  readonly endTime: string;
}

/** Body of `POST SetException`; `customHours` is required when open. */
export interface SetScheduleExceptionRequest {
  /** `DateOnly`, `YYYY-MM-DD`. */
  readonly date: string;
  readonly isClosed: boolean;
  readonly customHours: readonly { readonly startTime: string; readonly endTime: string }[] | null;
}

/** `BookingStatus` — the same wire values the customer area uses. */
export type ProviderBookingStatus =
  | 'Pending'
  | 'Confirmed'
  | 'Cancelled'
  | 'Completed'
  | 'NoShow'
  | 'AwaitingPayment';

/**
 * `ProviderBookingDTO` — the provider's appointment projection. It carries no
 * local-time fields, no payment status and no platform fee; the times are UTC
 * instants and are rendered in the provider's own zone by `provider-time.ts`.
 */
export interface ProviderBooking {
  readonly bookingId: number;
  readonly customerId: number;
  readonly customerFirstName: string;
  readonly customerLastName: string;
  readonly customerPhone: string;
  readonly serviceId: number;
  readonly serviceName: string;
  readonly startAtUtc: string;
  readonly endAtUtc: string;
  readonly status: ProviderBookingStatus;
  readonly minPrice: number;
  readonly maxPrice: number;
  readonly currency: string | null;
  readonly createdAt: string;
}

/** Query shape of `GET GetProviderBookings`; absent values are not sent. */
export interface ProviderBookingQuery {
  readonly status?: ProviderBookingStatus;
  /** `DateOnly` — provider-local days. */
  readonly fromDate?: string;
  readonly toDate?: string;
  readonly upcoming?: boolean;
  readonly page?: number;
  readonly pageSize?: number;
  readonly sortDirection?: 'asc' | 'desc';
}

/** The provider's own public path; the SPA route is `/p/:slug`. */
export function publicProviderUrl(slug: string): string {
  return `/p/${encodeURIComponent(slug)}`;
}
