/**
 * Provider/customer profile probe — design system §10, plan §25.4a.
 *
 * `GET admin/ServiceProvider/GetMyProfile` is side-effect-free and scoped
 * server-side to the caller. Its outcomes decide whether the provider area is
 * offered, and a `404` is the documented "no profile yet" answer — never an
 * error.
 */

/** Mirrors `ServiceProviderProfileDTO.bookingPolicy`. */
export interface ServiceProviderBookingPolicyDTO {
  readonly slotIntervalMinutes: number;
  readonly minimumNoticeMinutes: number;
  readonly maximumAdvanceBookingDays: number;
  readonly cancellationCutoffMinutes: number;
  readonly reschedulingCutoffMinutes: number;
  readonly requiresProviderConfirmation: boolean;
}

/** Mirrors `ServiceProviderProfileDTO` (plan §25.4a). */
export interface ServiceProviderProfileDTO {
  readonly id: number;
  readonly userId: number;
  readonly slug: string;
  readonly timeZoneId: string;
  readonly isActive: boolean;
  readonly bookingPolicy: ServiceProviderBookingPolicyDTO;
  readonly createdAt: string;
  readonly updatedAt: string | null;
}

/**
 * `unknown` — not probed yet (or in flight);
 * `provider` — owns a profile (active or not);
 * `customer-only` — authenticated without a profile (the API's 404);
 * `forbidden` — the caller may not read the profile at all (403);
 * `error` — network/unknown failure: retryable, never a permanent denial.
 */
export type AreaAccessState = 'unknown' | 'provider' | 'customer-only' | 'forbidden' | 'error';

export type AppArea = 'customer' | 'provider';

export function isProviderProfile(value: unknown): value is ServiceProviderProfileDTO {
  if (!value || typeof value !== 'object') {
    return false;
  }

  const candidate = value as Partial<ServiceProviderProfileDTO>;

  return (
    typeof candidate.id === 'number' &&
    typeof candidate.slug === 'string' &&
    candidate.slug.trim().length > 0
  );
}
