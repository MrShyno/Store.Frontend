/**
 * Platform booking fee — plan §26.7 step 15, design system §12.4.
 *
 * Verified against the backend (`Store.Application.DTOs.Settings.PlatformBookingFeeDTO`
 * and `PlatformBookingFeeController`): the read model is `amount`, `currency`,
 * `updatedAt`, and the update body is `{ amount, currency }` — no other field and
 * no default currency. `amount` is a whole number of units **in its own
 * currency**: `1000 IRR` is «۱٬۰۰۰ ریال» and is never divided by ten.
 */
export interface PlatformBookingFee {
  readonly amount: number;
  readonly currency: string;
  /** UTC instant of the last change, or `null` when never updated. */
  readonly updatedAt: string | null;
}

/** `PUT admin/platform-booking-fee` body — exactly the controller's model. */
export interface UpdatePlatformBookingFeeRequest {
  readonly amount: number;
  readonly currency: string;
}
