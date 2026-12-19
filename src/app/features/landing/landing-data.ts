import { toPersianDigits } from '../../shared/i18n/digits';
import {
  formatJalali,
  formatJalaliMonthDay,
  formatJalaliWeekday
} from '../../shared/utils/calendar';
import { formatWholeNumber } from '../../shared/utils/money';

/**
 * Local sample data for the landing page — Slice 8.1, ADR-20.
 *
 * The landing page is a purely presentational, local-only surface: the Hero
 * mockup and the interactive customer-experience mockup never call an HTTP
 * endpoint. The sample services mirror the public demo provider's two real
 * services (durations, Toman ranges) so the preview stays realistic.
 */

export interface LandingService {
  readonly id: string;
  readonly name: string;
  readonly durationMinutes: number;
  readonly minPrice: number;
  readonly maxPrice: number;
}

export interface LandingDateOption {
  /** Calendar date in `YYYY-MM-DD`; passed to the Jalali formatters as-is. */
  readonly id: string;
  readonly weekday: string;
  readonly monthDay: string;
  /** «امروز» / «فردا» for the first two options, otherwise `null`. */
  readonly relative: string | null;
}

export interface LandingTimeSlot {
  readonly value: string;
  readonly label: string;
}

export const LANDING_SERVICES: readonly LandingService[] = [
  {
    id: 'haircut',
    name: 'کوتاهی مو',
    durationMinutes: 45,
    minPrice: 350_000,
    maxPrice: 550_000
  },
  {
    id: 'beard',
    name: 'اصلاح ریش و سبیل',
    durationMinutes: 30,
    minPrice: 200_000,
    maxPrice: 300_000
  }
];

const TIME_SLOT_VALUES = ['09:30', '10:30', '12:00', '14:30', '16:00', '17:30'] as const;

export const LANDING_TIME_SLOTS: readonly LandingTimeSlot[] = TIME_SLOT_VALUES.map(
  (value) => ({ value, label: formatJalali(value, 'time') })
);

/** «۴۵ دقیقه» — Persian digits only; the unit is minutes. */
export function landingDurationLabel(minutes: number): string {
  return `${toPersianDigits(minutes)} دقیقه`;
}

/** «۳۵۰٬۰۰۰ تا ۵۵۰٬۰۰۰ تومان» — whole Toman units, no conversion. */
export function landingPriceRangeLabel(service: LandingService): string {
  return `${formatWholeNumber(service.minPrice)} تا ${formatWholeNumber(service.maxPrice)} تومان`;
}

/** Local calendar date for `now` + offset days, represented as UTC fields of that day. */
function localIsoDate(offsetDays: number, now: Date): string {
  const date = new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays));

  return date.toISOString().slice(0, 10);
}

/**
 * Three dynamic Jalali date options starting from today, computed with the
 * shared calendar utilities. `now` is injectable for deterministic tests.
 */
export function buildLandingDates(
  now: Date = new Date(),
  count = 3
): readonly LandingDateOption[] {
  const relatives = ['امروز', 'فردا'];

  return Array.from({ length: count }, (_, index) => {
    const id = localIsoDate(index, now);

    return {
      id,
      weekday: formatJalaliWeekday(id),
      monthDay: formatJalaliMonthDay(id),
      relative: relatives[index] ?? null
    };
  });
}
