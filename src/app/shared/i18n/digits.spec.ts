import { hasNoDigits, normalizeDigits, toLatinDigits, toPersianDigits } from './digits';

describe('digits', () => {
  it('converts Latin, Persian and Arabic-Indic digits to Persian', () => {
    expect(toPersianDigits('0123456789')).toBe('۰۱۲۳۴۵۶۷۸۹');
    expect(toPersianDigits('٠١٢٣٤٥٦٧٨٩')).toBe('۰۱۲۳۴۵۶۷۸۹');
    expect(toPersianDigits('۰۱۲۳۴۵۶۷۸۹')).toBe('۰۱۲۳۴۵۶۷۸۹');
  });

  it('converts all three forms to Latin', () => {
    expect(toLatinDigits('۰۱۲۳۴۵۶۷۸۹')).toBe('0123456789');
    expect(toLatinDigits('٠١٢٣٤٥٦٧٨٩')).toBe('0123456789');
    expect(toLatinDigits('0123456789')).toBe('0123456789');
  });

  it('handles mixed forms in one string', () => {
    expect(toPersianDigits('۰۹ 12 ٣٤')).toBe('۰۹ ۱۲ ۳۴');
    expect(toLatinDigits('۰۹ 12 ٣٤')).toBe('09 12 34');
  });

  it('is idempotent', () => {
    const persian = toPersianDigits('۱۴۰۵/۰۹/۱۴');
    const latin = toLatinDigits('۱۴۰۵/۰۹/۱۴');

    expect(toPersianDigits(persian)).toBe(persian);
    expect(toLatinDigits(latin)).toBe(latin);
  });

  it('preserves separators, signs, letters and whitespace', () => {
    expect(toLatinDigits('۱٬۲۳۴/۵۶-۷:۸.۹+۱۰')).toBe('1٬234/56-7:8.9+10');
    expect(toLatinDigits('-۱۲')).toBe('-12');
    expect(toPersianDigits('کد ۱۲۳')).toBe('کد ۱۲۳');
    expect(toLatinDigits('۰۹۱۲ ۳۴۵')).toBe('0912 345');
  });

  it('returns a string with no digits unchanged', () => {
    expect(toPersianDigits('کاربن')).toBe('کاربن');
    expect(toLatinDigits('کاربن')).toBe('کاربن');
    expect(hasNoDigits('کاربن')).toBe(true);
    expect(hasNoDigits('کاربن ۲')).toBe(false);
  });

  it('accepts numbers and renders digits', () => {
    expect(toPersianDigits(1405)).toBe('۱۴۰۵');
    expect(toLatinDigits(1405)).toBe('1405');
  });

  it('normalizes a form value for validation and submission', () => {
    expect(normalizeDigits(' ۰۹۱۲۳۴۵۶۷۸۹ ')).toBe(' 09123456789 ');
    expect(normalizeDigits('٠٩١٢٣٤٥٦٧٨٩')).toBe('09123456789');
  });
});
