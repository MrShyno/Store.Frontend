/**
 * Money display — design system §16.4, plan §24.6c/§24.6e.
 *
 * An amount is a whole number of units **in its own currency**. Nothing here
 * converts, rescales or switches a unit: `1000` + `IRR` is «۱٬۰۰۰ ریال», never
 * «۱۰۰ تومان». The label comes from the record, never from a global default.
 */

import { toPersianDigits, toLatinDigits } from '../i18n/digits';
import { EMPTY_LABEL, currencyLabelOrCode } from '../i18n/labels';

/** Arabic thousands separator (U+066C), as required by §16.2. */
export const GROUPING_SEPARATOR = '٬';

const groupingFormatter = new Intl.NumberFormat('en-US', {
  useGrouping: true,
  maximumFractionDigits: 0
});

/** `1234567` → «۱٬۲۳۴٬۵۶۷». Negative values keep their sign. */
export function formatWholeNumber(value: number): string {
  if (!Number.isFinite(value)) {
    return EMPTY_LABEL;
  }

  return toPersianDigits(groupingFormatter.format(value)).replace(/,/g, GROUPING_SEPARATOR);
}

function toNumber(amount: number | string | null | undefined): number | null {
  if (amount === null || amount === undefined || amount === '') {
    return null;
  }

  const numeric = typeof amount === 'number' ? amount : Number(toLatinDigits(amount.trim()));

  return Number.isFinite(numeric) ? numeric : null;
}

/**
 * `formatAmount(1000, 'IRR')` → «۱٬۰۰۰ ریال»; unknown code → the code verbatim;
 * `null` currency → the grouped number with no unit; `null` amount → `—`.
 *
 * Fractions are rounded to whole units because money in this contract is whole
 * (§24.6e rule 1); the value is never divided or multiplied.
 */
export function formatAmount(
  amount: number | string | null | undefined,
  currency: string | null | undefined
): string {
  const numeric = toNumber(amount);

  if (numeric === null) {
    return EMPTY_LABEL;
  }

  const formatted = formatWholeNumber(Math.round(numeric));
  const unit = currencyLabelOrCode(currency);

  return unit ? `${formatted} ${unit}` : formatted;
}
