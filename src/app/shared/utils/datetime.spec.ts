import {
  formatDateOnly,
  formatTimeOnly,
  formatTimeRange,
  parseDateOnly,
  parseInstant,
  parseTimeOnly,
  timeOnlyToMinutes,
  toDateOnlyString,
  toTimeOnlyString
} from './datetime';

describe('datetime helpers', () => {
  it('parses a UTC instant and rejects garbage', () => {
    expect(parseInstant('2026-12-05T06:00:00Z')?.toISOString()).toBe('2026-12-05T06:00:00.000Z');
    expect(parseInstant('not-an-instant')).toBeNull();
    expect(parseInstant(null)).toBeNull();
    expect(parseInstant(new Date('invalid'))).toBeNull();
  });

  it('reads DateOnly without shifting the wall clock', () => {
    expect(parseDateOnly('2026-12-05')).toEqual({ year: 2026, month: 12, day: 5 });
    expect(parseDateOnly('2026-12-05T23:30:00Z')).toEqual({ year: 2026, month: 12, day: 5 });
    expect(parseDateOnly('2026-02-30')).toBeNull();
    expect(toDateOnlyString({ year: 2026, month: 9, day: 14 })).toBe('2026-09-14');
  });

  it('formats DateOnly as a Jalali date', () => {
    expect(formatDateOnly('2026-12-05')).toBe('۱۴ آذر ۱۴۰۵');
    expect(formatDateOnly(null)).toBe('—');
  });

  it('reads and formats TimeOnly verbatim', () => {
    expect(parseTimeOnly('09:30')).toEqual({ hour: 9, minute: 30 });
    expect(parseTimeOnly('24:00')).toBeNull();
    expect(toTimeOnlyString({ hour: 9, minute: 5 })).toBe('09:05');
    expect(formatTimeOnly('09:30')).toBe('۹:۳۰');
    expect(formatTimeOnly('23:05:59')).toBe('۲۳:۰۵');
    expect(formatTimeOnly(null)).toBe('—');
  });

  it('builds a Persian time range', () => {
    expect(formatTimeRange('09:30', '10:00')).toBe('۹:۳۰ تا ۱۰:۰۰');
    expect(formatTimeRange(null, '10:00')).toBe('— تا ۱۰:۰۰');
  });

  it('converts TimeOnly to minutes for overlap checks only', () => {
    expect(timeOnlyToMinutes('09:30')).toBe(570);
    expect(timeOnlyToMinutes('bad')).toBeNull();
  });
});
