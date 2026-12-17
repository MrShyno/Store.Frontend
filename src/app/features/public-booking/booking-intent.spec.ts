import { describe, expect, it } from 'vitest';

import {
  buildBookingLoginUrl,
  buildBookingPath,
  buildBookingRegisterUrl,
  parseBookingIntent,
  toHourMinute
} from './booking-intent';

const params = (values: Record<string, string>) => ({
  get: (name: string) => values[name] ?? null
});

describe('booking-intent', () => {
  it('parses a well-formed booking URL', () => {
    expect(
      parseBookingIntent(
        'dr-ahmad',
        params({ serviceId: '12', date: '2026-12-11', startTime: '09:30' })
      )
    ).toEqual({ slug: 'dr-ahmad', serviceId: 12, date: '2026-12-11', startTime: '09:30' });
  });

  it('rejects malformed service ids, dates and times', () => {
    const base = { date: '2026-12-11', startTime: '09:30' };

    expect(parseBookingIntent('dr-ahmad', params({ ...base, serviceId: '0' }))).toBeNull();
    expect(parseBookingIntent('dr-ahmad', params({ ...base, serviceId: '-1' }))).toBeNull();
    expect(parseBookingIntent('dr-ahmad', params({ ...base, serviceId: '1.5' }))).toBeNull();
    expect(parseBookingIntent('dr-ahmad', params({ ...base, serviceId: 'abc' }))).toBeNull();
    expect(parseBookingIntent('dr-ahmad', params({ ...base, serviceId: '1' }))).not.toBeNull();

    for (const date of ['2026-02-30', '2026-13-01', '11-12-2026', '', '2026-1-1']) {
      expect(
        parseBookingIntent('dr-ahmad', params({ serviceId: '1', date, startTime: '09:30' }))
      ).toBeNull();
    }

    for (const startTime of ['24:00', '9:30', '09:60', '09:30:00', '']) {
      expect(
        parseBookingIntent('dr-ahmad', params({ serviceId: '1', date: '2026-12-11', startTime }))
      ).toBeNull();
    }
  });

  it('rejects a malformed slug', () => {
    for (const slug of ['', 'Dr-Ahmad', '../admin', 'a--b', 'a_b', null]) {
      expect(
        parseBookingIntent(slug, params({ serviceId: '1', date: '2026-12-11', startTime: '09:30' }))
      ).toBeNull();
    }
  });

  it('builds a canonical path with only the three intent fields', () => {
    const path = buildBookingPath({
      slug: 'dr-ahmad',
      serviceId: 3,
      date: '2026-12-11',
      startTime: '16:30'
    });

    expect(path).toBe('/p/dr-ahmad/book?serviceId=3&date=2026-12-11&startTime=16%3A30');
    expect(parseBookingIntent('dr-ahmad', new URL(path, 'http://x').searchParams)).toEqual({
      slug: 'dr-ahmad',
      serviceId: 3,
      date: '2026-12-11',
      startTime: '16:30'
    });
  });

  it('composes the login and register detours with a sanitized return URL', () => {
    const intent = {
      slug: 'dr-ahmad',
      serviceId: 3,
      date: '2026-12-11',
      startTime: '16:30'
    };
    const expected = encodeURIComponent(buildBookingPath(intent));

    expect(buildBookingLoginUrl(intent)).toBe(`/auth/login?returnUrl=${expected}`);
    expect(buildBookingRegisterUrl(intent)).toBe(`/auth/register?returnUrl=${expected}`);
    expect(buildBookingLoginUrl(intent)).not.toContain('//evil');
    expect(buildBookingLoginUrl(intent)).not.toContain('javascript:');
  });

  it('normalizes a wire TimeOnly to HH:mm and rejects other shapes', () => {
    expect(toHourMinute('09:30:00')).toBe('09:30');
    expect(toHourMinute('16:30:00.0000000')).toBe('16:30');
    expect(toHourMinute('09:30')).toBe('09:30');
    expect(toHourMinute('9:30')).toBeNull();
    expect(toHourMinute(null)).toBeNull();
  });
});
