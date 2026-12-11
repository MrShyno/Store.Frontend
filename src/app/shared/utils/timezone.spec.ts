import {
  formatInstantForViewer,
  formatInstantInZone,
  formatOffsetValue,
  getViewerTimeZone,
  isSupportedTimeZone
} from './timezone';

describe('timezone helpers', () => {
  // A literal zone id is allowed here and only here (§24.6a rule 5).
  const TEHRAN = 'Asia/Tehran';
  const WINDOWS_ID = 'Iran Standard Time';

  it('accepts IANA ids and rejects Windows ids', () => {
    expect(isSupportedTimeZone(TEHRAN)).toBe(true);
    expect(isSupportedTimeZone(WINDOWS_ID)).toBe(false);
    expect(isSupportedTimeZone(null)).toBe(false);
    expect(isSupportedTimeZone('')).toBe(false);
  });

  it('formats an instant in an explicit zone', () => {
    expect(formatInstantInZone('2026-12-05T06:00:00Z', TEHRAN, 'dateTime')).toBe(
      '۱۴ آذر ۱۴۰۵، ۹:۳۰'
    );
  });

  it('returns null instead of throwing for an unsupported zone id', () => {
    expect(formatInstantInZone('2026-12-05T06:00:00Z', WINDOWS_ID, 'dateTime')).toBeNull();
    expect(formatInstantInZone('2026-12-05T06:00:00Z', 'Not/AZone', 'date')).toBeNull();
  });

  it('returns null for a value that is not an instant', () => {
    expect(formatInstantInZone('not-an-instant', TEHRAN, 'date')).toBeNull();
    expect(formatInstantInZone(null, TEHRAN, 'date')).toBeNull();
  });

  it('formats an offset-bearing value from its own offset, with no zone id', () => {
    expect(formatOffsetValue('2026-12-05T09:30:00+03:30', 'time')).toBe('۹:۳۰');
    expect(formatOffsetValue('2026-12-05T09:30:00-05:00', 'time')).toBe('۹:۳۰');
  });

  it('reports the viewer zone when a surface explicitly asks for it', () => {
    const viewerZone = getViewerTimeZone();

    expect(typeof viewerZone).toBe('string');
    expect(viewerZone.length).toBeGreaterThan(0);
    expect(isSupportedTimeZone(viewerZone)).toBe(true);
  });

  it('formats viewer time through the same explicit-zone path', () => {
    const formatted = formatInstantForViewer('2026-12-05T06:00:00Z', 'dateShort');

    expect(formatted).toMatch(/^[۰-۹]{4}\/[۰-۹]{2}\/[۰-۹]{2}$/);
  });
});
