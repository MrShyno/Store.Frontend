import { FormControl } from '@angular/forms';

import {
  amountValidator,
  doPasswordsMatch,
  iranMobileValidator,
  isValidAmount,
  isValidIranMobile,
  isValidNationalCode,
  isValidPassword,
  isValidSlug,
  matchValueValidator,
  nationalCodeValidator,
  passwordLengthValidator,
  slugValidator
} from './validators';

describe('validators', () => {
  it('accepts Persian, Arabic-Indic and Latin mobile numbers', () => {
    expect(isValidIranMobile('09123456789')).toBe(true);
    expect(isValidIranMobile('۰۹۱۲۳۴۵۶۷۸۹')).toBe(true);
    expect(isValidIranMobile('٠٩١٢٣٤٥٦٧٨٩')).toBe(true);
  });

  it('rejects a wrong-length or wrong-prefix mobile number', () => {
    expect(isValidIranMobile('0912345678')).toBe(false);
    expect(isValidIranMobile('08123456789')).toBe(false);
    expect(isValidIranMobile('+989123456789')).toBe(false);
    expect(isValidIranMobile(null)).toBe(false);
  });

  it('validates the national code checksum and rejects repeated digits', () => {
    expect(isValidNationalCode('0012345679')).toBe(true);
    expect(isValidNationalCode('۰۰۱۲۳۴۵۶۷۹')).toBe(true);
    expect(isValidNationalCode('0012345678')).toBe(false);
    expect(isValidNationalCode('1111111111')).toBe(false);
    expect(isValidNationalCode('12345')).toBe(false);
  });

  it('validates password length and match', () => {
    expect(isValidPassword('12345678')).toBe(true);
    expect(isValidPassword('1234567')).toBe(false);
    expect(isValidPassword(null)).toBe(false);
    expect(doPasswordsMatch('secret12', 'secret12')).toBe(true);
    expect(doPasswordsMatch('secret12', 'secret13')).toBe(false);
  });

  it('validates a positive amount with any digit form', () => {
    expect(isValidAmount('1000')).toBe(true);
    expect(isValidAmount('۱۰۰۰')).toBe(true);
    expect(isValidAmount(1000)).toBe(true);
    expect(isValidAmount('0')).toBe(false);
    expect(isValidAmount('-5')).toBe(false);
    expect(isValidAmount('')).toBe(false);
    expect(isValidAmount('abc')).toBe(false);
  });

  it('validates a slug', () => {
    expect(isValidSlug('dr-ahmadi')).toBe(true);
    expect(isValidSlug('Dr-Ahmadi')).toBe(false);
    expect(isValidSlug('-leading')).toBe(false);
    expect(isValidSlug('trailing-')).toBe(false);
    expect(isValidSlug('a')).toBe(true);
  });

  it('returns control errors and leaves empty values to Validators.required', () => {
    expect(iranMobileValidator(new FormControl(''))).toBeNull();
    expect(iranMobileValidator(new FormControl('۰۹۱۲۳۴۵۶۷۸۹'))).toBeNull();
    expect(iranMobileValidator(new FormControl('0912'))).toEqual({ invalidPhone: true });

    expect(nationalCodeValidator(new FormControl('0012345679'))).toBeNull();
    expect(nationalCodeValidator(new FormControl('0012345678'))).toEqual({
      invalidNationalCode: true
    });

    expect(passwordLengthValidator(new FormControl('short'))).toEqual({ passwordLength: true });
    expect(amountValidator(new FormControl('۰'))).toEqual({ invalidAmount: true });
    expect(amountValidator(new FormControl('۱۰۰'))).toBeNull();
    expect(slugValidator(new FormControl('Bad Slug'))).toEqual({ invalidSlug: true });
  });

  it('flags a confirmation field that differs from its source', () => {
    const password = new FormControl('secret12');
    const confirmation = new FormControl('secret13', matchValueValidator(() => password.value));

    expect(confirmation.errors).toEqual({ passwordMismatch: true });

    confirmation.setValue('secret12');
    expect(confirmation.errors).toBeNull();
  });
});
