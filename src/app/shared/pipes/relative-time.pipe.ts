import { Pipe, PipeTransform } from '@angular/core';

import { toPersianDigits } from '../i18n/digits';
import { EMPTY_LABEL } from '../i18n/labels';
import { formatJalali } from '../utils/calendar';
import { parseInstant } from '../utils/datetime';
import { formatInstantForViewer } from '../utils/timezone';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function persianCount(count: number, unit: string, direction: 'past' | 'future'): string {
  const number = toPersianDigits(count);

  return direction === 'past' ? `${number} ${unit} پیش` : `${number} ${unit} دیگر`;
}

/**
 * Natural Persian relative time — design system §14.3/§17.5 rule 6.
 *
 * Within ±24 h it says «۲ ساعت پیش» / «۲ ساعت دیگر»; the day boundaries use
 * «دیروز» / «امروز» / «فردا»; beyond 30 days it falls back to a Jalali date.
 * An instant is read as an instant; the date fallback is viewer time, because
 * the surface that shows it is labelled «به وقت شما».
 */
export function formatRelativeTime(
  value: string | Date | null | undefined,
  now: Date = new Date()
): string {
  const date = parseInstant(value);

  if (!date) {
    return EMPTY_LABEL;
  }

  const difference = date.getTime() - now.getTime();
  const elapsed = Math.abs(difference);
  const direction: 'past' | 'future' = difference < 0 ? 'past' : 'future';

  if (elapsed < 45_000) {
    return 'همین حالا';
  }

  if (elapsed < HOUR) {
    return persianCount(Math.max(1, Math.round(elapsed / MINUTE)), 'دقیقه', direction);
  }

  if (elapsed < DAY) {
    return persianCount(Math.max(1, Math.round(elapsed / HOUR)), 'ساعت', direction);
  }

  const days = Math.round(elapsed / DAY);

  if (days === 1) {
    return direction === 'past' ? 'دیروز' : 'فردا';
  }

  if (days < 7) {
    return persianCount(days, 'روز', direction);
  }

  if (days < 30) {
    return persianCount(Math.floor(days / 7), 'هفته', direction);
  }

  return formatInstantForViewer(date, 'date') ?? formatJalali(date, 'date');
}

@Pipe({ name: 'relativeTime', standalone: true })
export class RelativeTimePipe implements PipeTransform {
  transform(value: string | Date | null | undefined): string {
    return formatRelativeTime(value);
  }
}
