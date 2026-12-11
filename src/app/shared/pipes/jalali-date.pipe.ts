import { Pipe, PipeTransform } from '@angular/core';

import { formatJalali, type JalaliFormat } from '../utils/calendar';

/**
 * Jalali display — design system §16.3.
 *
 * Converts only the calendar for presentation; it performs no zone conversion
 * (that is `timezone.ts`, and it happens before this pipe). Provider-local
 * `DateOnly`/`TimeOnly` values are rendered as written; an invalid or absent
 * value renders `—` and never throws.
 */
@Pipe({ name: 'jalaliDate', standalone: true })
export class JalaliDatePipe implements PipeTransform {
  transform(value: string | Date | null | undefined, format: JalaliFormat = 'date'): string {
    return formatJalali(value, format);
  }
}
