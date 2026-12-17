/**
 * Area entry paths — plan §25.4a/§25.4b.
 *
 * The URL is the active area; these are the only login/switch destinations.
 * Kept in one place so the service, the guards and the account sheet cannot
 * drift apart.
 */

export const CUSTOMER_HOME_PATH = '/customer/bookings';
/**
 * Provider home: the bookings list, as designed. Slice 7.5 made it reachable,
 * so the area entry, the guard and the account sheet all land here again.
 */
export const PROVIDER_HOME_PATH = '/provider/bookings';
export const PROVIDER_ONBOARDING_PATH = '/provider/onboarding';
