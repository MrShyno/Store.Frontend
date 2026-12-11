/**
 * Form validation — design system §17.3, plan §24.6c.
 *
 * Every validator normalises digits first (`normalizeDigits`), so a form filled
 * with Persian or Arabic-Indic digits validates exactly like Latin input while
 * the value sent to the API stays Latin.
 */

import { AbstractControl, ValidationErrors, ValidatorFn } from '@angular/forms';

import { normalizeDigits } from '../i18n/digits';

/** `09` + 9 digits — the only mobile shape the API accepts. */
export const IRAN_MOBILE_PATTERN = /^09\d{9}$/;

/** Latin letters, digits and single hyphens; no leading/trailing hyphen. */
export const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Minimum password length (§17.3 copy deck). */
export const MIN_PASSWORD_LENGTH = 8;

function asText(value: unknown): string | null {
  if (typeof value === 'number') {
    return normalizeDigits(String(value));
  }

  if (typeof value !== 'string') {
    return null;
  }

  return normalizeDigits(value).trim();
}

export function isValidIranMobile(value: string | null | undefined): boolean {
  const text = value === null || value === undefined ? null : asText(value);

  return text !== null && IRAN_MOBILE_PATTERN.test(text);
}

/**
 * Iranian national code: 10 digits with the official check digit. A code of
 * ten identical digits is invalid even though it satisfies the checksum.
 */
export function isValidNationalCode(value: string | null | undefined): boolean {
  const text = value === null || value === undefined ? null : asText(value);

  if (!text || !/^\d{10}$/.test(text)) {
    return false;
  }

  if (/^(\d)\1{9}$/.test(text)) {
    return false;
  }

  let sum = 0;

  for (let index = 0; index < 9; index += 1) {
    sum += Number(text[index]) * (10 - index);
  }

  const remainder = sum % 11;
  const check = Number(text[9]);
  const expected = remainder < 2 ? remainder : 11 - remainder;

  return expected === check;
}

export function isValidPassword(value: string | null | undefined): boolean {
  return typeof value === 'string' && value.length >= MIN_PASSWORD_LENGTH;
}

export function doPasswordsMatch(password: string | null | undefined, confirmation: string | null | undefined): boolean {
  return typeof password === 'string' && typeof confirmation === 'string' && password === confirmation;
}

/** A positive amount of whole units, accepting Persian/Arabic-Indic digits. */
export function isValidAmount(value: string | number | null | undefined): boolean {
  const text = value === null || value === undefined ? null : asText(value);

  if (!text) {
    return false;
  }

  const numeric = Number(text);

  return Number.isFinite(numeric) && numeric > 0;
}

export function isValidSlug(value: string | null | undefined): boolean {
  const text = typeof value === 'string' ? value.trim() : null;

  return text !== null && SLUG_PATTERN.test(text);
}

/**
 * `inputmode="numeric"` + this validator: an empty control is left to
 * `Validators.required`, so the two errors never collide.
 */
export const iranMobileValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  return isValidIranMobile(typeof value === 'string' ? value : String(value))
    ? null
    : { invalidPhone: true };
};

export const nationalCodeValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  return isValidNationalCode(typeof value === 'string' ? value : String(value))
    ? null
    : { invalidNationalCode: true };
};

export const passwordLengthValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  return isValidPassword(String(value)) ? null : { passwordLength: true };
};

export const amountValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  return isValidAmount(typeof value === 'number' ? value : String(value))
    ? null
    : { invalidAmount: true };
};

export const slugValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const value = control.value;

  if (value === null || value === undefined || value === '') {
    return null;
  }

  return isValidSlug(String(value)) ? null : { invalidSlug: true };
};

/**
 * Confirmation-field validator: `{ passwordMismatch: true }` on the confirmation
 * control when the two values differ.
 */
export function matchValueValidator(getSourceValue: () => unknown): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const source = getSourceValue();
    const confirmation = control.value;

    if ((confirmation === null || confirmation === undefined || confirmation === '') && !source) {
      return null;
    }

    return doPasswordsMatch(
      typeof source === 'string' ? source : source === null || source === undefined ? '' : String(source),
      typeof confirmation === 'string' ? confirmation : ''
    )
      ? null
      : { passwordMismatch: true };
  };
}
