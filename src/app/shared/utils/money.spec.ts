import { formatAmount, formatWholeNumber } from './money';

describe('formatWholeNumber', () => {
  it('groups with the Arabic thousands separator and Persian digits', () => {
    expect(formatWholeNumber(1000)).toBe('۱٬۰۰۰');
    expect(formatWholeNumber(1234567)).toBe('۱٬۲۳۴٬۵۶۷');
    expect(formatWholeNumber(0)).toBe('۰');
    expect(formatWholeNumber(-2500)).toBe('-۲٬۵۰۰');
  });

  it('never returns Latin digits', () => {
    expect(formatWholeNumber(987654321)).not.toMatch(/[0-9]/);
  });
});

describe('formatAmount', () => {
  it("labels the record's own currency", () => {
    expect(formatAmount(1000, 'IRR')).toBe('۱٬۰۰۰ ریال');
    expect(formatAmount(1000, 'IRT')).toBe('۱٬۰۰۰ تومان');
  });

  it('matches the currency code case-insensitively', () => {
    expect(formatAmount(1000, 'irr')).toBe('۱٬۰۰۰ ریال');
    expect(formatAmount('1000', 'Irt')).toBe('۱٬۰۰۰ تومان');
  });

  it('never converts between Rial and Toman', () => {
    // 1000 IRR is 1000 Rial in this UI; the ÷10 temptation is a bug (§24.6e).
    expect(formatAmount(1000, 'IRR')).not.toContain('تومان');
    expect(formatAmount(1000, 'IRT')).not.toContain('ریال');
    expect(formatAmount(1000, 'IRR')).toContain('۱٬۰۰۰');
  });

  it('shows an unknown currency code verbatim, Latin', () => {
    expect(formatAmount(1000, 'USD')).toBe('۱٬۰۰۰ USD');
  });

  it('shows a number with no unit when the currency is null', () => {
    expect(formatAmount(1000, null)).toBe('۱٬۰۰۰');
    expect(formatAmount(1000, '')).toBe('۱٬۰۰۰');
    expect(formatAmount(1000, undefined)).toBe('۱٬۰۰۰');
  });

  it('renders an em dash for a missing amount, never «۰ ریال»', () => {
    expect(formatAmount(null, 'IRR')).toBe('—');
    expect(formatAmount(undefined, 'IRR')).toBe('—');
    expect(formatAmount('', 'IRR')).toBe('—');
    expect(formatAmount('abc', 'IRR')).toBe('—');
  });

  it('accepts a decimal amount from the API and keeps whole units', () => {
    expect(formatAmount('1000.00', 'IRR')).toBe('۱٬۰۰۰ ریال');
    expect(formatAmount(1000.0, 'IRR')).toBe('۱٬۰۰۰ ریال');
  });

  it('accepts Persian digits in a string amount', () => {
    expect(formatAmount('۱۰۰۰', 'IRR')).toBe('۱٬۰۰۰ ریال');
  });
});
