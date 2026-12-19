import { JalaliDatePipe } from '../pipes/jalali-date.pipe';
import { formatJalali, formatJalaliYear, parseDisplayDate } from './calendar';

describe('formatJalali', () => {
  const pipe = new JalaliDatePipe();

  it('renders a known Gregorian date as the expected Jalali date', () => {
    expect(formatJalali('2026-12-05')).toBe('۱۴ آذر ۱۴۰۵');
    expect(pipe.transform('2026-12-05')).toBe('۱۴ آذر ۱۴۰۵');
  });

  it('renders the Jalali year alone with Persian digits', () => {
    expect(formatJalaliYear('2026-12-05')).toBe('۱۴۰۵');
    expect(formatJalaliYear(null)).toBe('—');
    expect(formatJalaliYear('not-a-date')).toBe('—');
  });

  it('renders the short form as yyyy/MM/dd Jalali', () => {
    expect(formatJalali('2026-12-05', 'dateShort')).toBe('۱۴۰۵/۰۹/۱۴');
  });

  it('renders a date-time with a Persian comma and Persian digits', () => {
    expect(formatJalali('2026-12-05T09:30:00', 'dateTime')).toBe('۱۴ آذر ۱۴۰۵، ۹:۳۰');
  });

  it('renders a provider-local time verbatim', () => {
    expect(formatJalali('09:30', 'time')).toBe('۹:۳۰');
    expect(formatJalali('09:30:00', 'time')).toBe('۹:۳۰');
  });

  it('never converts a zone: an offset-bearing value keeps its stated wall clock', () => {
    expect(formatJalali('2026-12-05T09:30:00+03:30', 'time')).toBe('۹:۳۰');
    expect(formatJalali('2026-12-05T09:30:00-05:00', 'time')).toBe('۹:۳۰');
  });

  it('renders a PST-midnight instant as its own UTC fields, without shifting the day', () => {
    expect(formatJalali('2026-12-05T00:00:00Z', 'dateShort')).toBe('۱۴۰۵/۰۹/۱۴');
  });

  it('renders an em dash for null, blank and invalid input and never throws', () => {
    expect(formatJalali(null)).toBe('—');
    expect(formatJalali(undefined)).toBe('—');
    expect(formatJalali('')).toBe('—');
    expect(formatJalali('not-a-date')).toBe('—');
    expect(formatJalali('2026-02-30')).toBe('—');
    expect(pipe.transform(new Date('invalid'))).toBe('—');
  });

  it('parses a Date without changing its own fields', () => {
    const date = new Date(Date.UTC(2026, 11, 5, 9, 30));

    expect(parseDisplayDate(date)).toBe(date);
    expect(formatJalali(date, 'dateTime')).toBe('۱۴ آذر ۱۴۰۵، ۹:۳۰');
  });

  it('never returns Latin digits', () => {
    expect(formatJalali('2026-12-05', 'dateShort')).not.toMatch(/[0-9]/);
    expect(formatJalali('2026-12-05T09:30:00', 'dateTime')).not.toMatch(/[0-9]/);
  });
});
