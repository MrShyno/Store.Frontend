import {
  BOOKING_STATUS_LABELS,
  CURRENCY_LABELS,
  EMPTY_LABEL,
  PAYMENT_STATUS_LABELS,
  ROLE_LABELS,
  WEEK_DAY_LABELS,
  currencyLabel,
  currencyLabelOrCode,
  labelOf
} from './labels';

describe('label maps', () => {
  it('maps a known raw value to its Persian label', () => {
    expect(labelOf(PAYMENT_STATUS_LABELS, 'Paid')).toBe('پرداخت‌شده');
    expect(labelOf(CURRENCY_LABELS, 'IRR')).toBe('ریال');
    expect(labelOf(ROLE_LABELS, 'SuperAdmin')).toBe('مدیر کل');
  });

  it('shows an unknown raw value as-is instead of guessing', () => {
    expect(labelOf(PAYMENT_STATUS_LABELS, 'Refunded')).toBe('Refunded');
  });

  it('renders an em dash for null, undefined and empty', () => {
    expect(labelOf(PAYMENT_STATUS_LABELS, null)).toBe(EMPTY_LABEL);
    expect(labelOf(PAYMENT_STATUS_LABELS, undefined)).toBe(EMPTY_LABEL);
    expect(labelOf(PAYMENT_STATUS_LABELS, '')).toBe(EMPTY_LABEL);
  });

  it('keeps every required domain map complete', () => {
    expect(Object.keys(PAYMENT_STATUS_LABELS)).toEqual([
      'Pending',
      'Initiated',
      'Paid',
      'Failed',
      'Expired',
      'RequiresReconciliation'
    ]);
    expect(Object.keys(BOOKING_STATUS_LABELS)).toEqual([
      'Pending',
      'AwaitingPayment',
      'Confirmed',
      'Completed',
      'Cancelled',
      'NoShow'
    ]);
    expect(Object.keys(WEEK_DAY_LABELS)).toHaveLength(7);
    expect(WEEK_DAY_LABELS.Friday).toBe('جمعه');
  });

  it('labels currencies case-insensitively and never assumes one', () => {
    expect(currencyLabel('IRR')).toBe('ریال');
    expect(currencyLabel('irt')).toBe('تومان');
    expect(currencyLabel('  IRR  ')).toBe('ریال');
    expect(currencyLabel(null)).toBeNull();
    expect(currencyLabel('')).toBeNull();
    expect(currencyLabel('USD')).toBeNull();
  });

  it('keeps an unknown currency code verbatim', () => {
    expect(currencyLabelOrCode('USD')).toBe('USD');
    expect(currencyLabelOrCode('irr')).toBe('ریال');
    expect(currencyLabelOrCode(undefined)).toBeNull();
  });
});
