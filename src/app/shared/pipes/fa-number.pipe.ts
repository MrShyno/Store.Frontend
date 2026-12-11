import { Pipe, PipeTransform } from '@angular/core';

import { toPersianDigits } from '../i18n/digits';
import { EMPTY_LABEL } from '../i18n/labels';
import { GROUPING_SEPARATOR } from '../utils/money';

export interface FaNumberOptions {
  /** Defaults to `0`: counts, ids and money are whole in this app. */
  readonly maxFractionDigits?: number;
}

const formatters = new Map<number, Intl.NumberFormat>();

function getFormatter(maxFractionDigits: number): Intl.NumberFormat {
  const cached = formatters.get(maxFractionDigits);

  if (cached) {
    return cached;
  }

  const formatter = new Intl.NumberFormat('en-US', {
    useGrouping: true,
    maximumFractionDigits: maxFractionDigits
  });

  formatters.set(maxFractionDigits, formatter);

  return formatter;
}

/**
 * Persian number rendering — design system §16.2.
 *
 * Groups with `٬` (U+066C), uses `٫` (U+066B) for decimals and always ends in
 * Persian digits. `null`/`undefined`/non-finite → `—`, never `0`. It never
 * parses a localized string; components convert `"12"` with `Number()` first.
 */
export function formatFaNumber(
  value: number | null | undefined,
  options?: FaNumberOptions
): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return EMPTY_LABEL;
  }

  const maxFractionDigits = Math.max(0, options?.maxFractionDigits ?? 0);
  const formatted = getFormatter(maxFractionDigits).format(value);

  return toPersianDigits(formatted)
    .replace(/,/g, GROUPING_SEPARATOR)
    .replace(/\./g, '٫');
}

@Pipe({ name: 'faNumber', standalone: true })
export class FaNumberPipe implements PipeTransform {
  transform(value: number | null | undefined, options?: FaNumberOptions): string {
    return formatFaNumber(value, options);
  }
}
