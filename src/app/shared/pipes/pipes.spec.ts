import { FaNumberPipe, formatFaNumber } from './fa-number.pipe';
import { formatRelativeTime } from './relative-time.pipe';

describe('faNumber pipe', () => {
  const pipe = new FaNumberPipe();

  it('groups thousands with ٬ and renders Persian digits', () => {
    expect(pipe.transform(1234567)).toBe('۱٬۲۳۴٬۵۶۷');
    expect(pipe.transform(1000)).toBe('۱٬۰۰۰');
    expect(pipe.transform(0)).toBe('۰');
  });

  it('renders an em dash for null, undefined and non-finite values', () => {
    expect(pipe.transform(null)).toBe('—');
    expect(pipe.transform(undefined)).toBe('—');
    expect(pipe.transform(Number.NaN)).toBe('—');
    expect(pipe.transform(Number.POSITIVE_INFINITY)).toBe('—');
  });

  it('supports explicit fraction digits with a Persian decimal separator', () => {
    expect(formatFaNumber(12.3, { maxFractionDigits: 2 })).toBe('۱۲٫۳');
    expect(formatFaNumber(0.125, { maxFractionDigits: 3 })).toBe('۰٫۱۲۵');
  });

  it('never returns Latin digits', () => {
    expect(pipe.transform(9876543)).not.toMatch(/[0-9]/);
  });
});

describe('relativeTime pipe', () => {
  const now = new Date('2026-12-05T12:00:00Z');

  it('describes the last hour and the coming hour', () => {
    expect(formatRelativeTime('2026-12-05T11:58:00Z', now)).toBe('۲ دقیقه پیش');
    expect(formatRelativeTime('2026-12-05T10:00:00Z', now)).toBe('۲ ساعت پیش');
    expect(formatRelativeTime('2026-12-05T14:00:00Z', now)).toBe('۲ ساعت دیگر');
  });

  it('uses امروز/دیروز/فردا at the day boundary', () => {
    expect(formatRelativeTime('2026-12-04T12:00:00Z', now)).toBe('دیروز');
    expect(formatRelativeTime('2026-12-06T12:00:00Z', now)).toBe('فردا');
  });

  it('describes days and weeks', () => {
    expect(formatRelativeTime('2026-12-02T12:00:00Z', now)).toBe('۳ روز پیش');
    expect(formatRelativeTime('2026-11-21T12:00:00Z', now)).toBe('۲ هفته پیش');
  });

  it('falls back to a Jalali date beyond a month', () => {
    const formatted = formatRelativeTime('2026-09-05T12:00:00Z', now);

    expect(formatted).toMatch(/[۰-۹]{4}/);
    expect(formatted).not.toMatch(/[0-9]/);
  });

  it('renders an em dash for a missing or invalid value', () => {
    expect(formatRelativeTime(null, now)).toBe('—');
    expect(formatRelativeTime('nope', now)).toBe('—');
  });
});
