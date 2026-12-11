/**
 * Form error copy — design system §17.3. One place turns a control's error
 * object into a natural Persian sentence, so no template invents its own
 * wording and no backend English reaches a field.
 */

import { Pipe, PipeTransform } from '@angular/core';
import { ValidationErrors } from '@angular/forms';

export const FORM_ERROR_COPY = {
  required: 'این فیلد الزامی است.',
  invalidPhone: 'شمارهٔ موبایل معتبر نیست.',
  invalidNationalCode: 'کد ملی معتبر نیست.',
  invalidEmail: 'نشانی ایمیل معتبر نیست.',
  passwordLength: 'رمز عبور باید حداقل ۸ کاراکتر باشد.',
  passwordMismatch: 'رمز عبور و تکرار آن یکسان نیستند.',
  invalidAmount: 'مبلغ باید بزرگتر از صفر باشد.',
  invalidNumber: 'عدد وارد‌شده معتبر نیست.',
  invalidDate: 'تاریخ وارد‌شده معتبر نیست.',
  invalidSlug: 'نشانی باید فقط شامل حروف لاتین، رقم و خط تیره باشد.',
  serverField: 'مقدار وارد‌شده قابل ذخیره نیست.'
} as const;

/** Order matters: the first present key wins, `required` always first. */
const ERROR_PRIORITY = [
  'required',
  'invalidPhone',
  'invalidNationalCode',
  'invalidEmail',
  'email',
  'passwordLength',
  'minlength',
  'passwordMismatch',
  'invalidAmount',
  'invalidNumber',
  'invalidDate',
  'invalidSlug',
  'pattern',
  'serverField'
] as const;

export type FormErrorKey = keyof typeof FORM_ERROR_COPY;

/**
 * First control error → Persian sentence, or `null` when there is no error.
 * Unmapped keys degrade to the generic "value cannot be saved" line rather
 * than rendering an English key name.
 */
export function formErrorMessage(errors: ValidationErrors | null | undefined): string | null {
  if (!errors) {
    return null;
  }

  const present = Object.keys(errors);

  if (!present.length) {
    return null;
  }

  for (const key of ERROR_PRIORITY) {
    if (present.includes(key)) {
      if (key === 'serverField') {
        const serverMessage = errors['serverField'];

        return typeof serverMessage === 'string' && /[\u0600-\u06ff]/.test(serverMessage)
          ? serverMessage
          : FORM_ERROR_COPY.serverField;
      }

      return FORM_ERROR_COPY[key as FormErrorKey] ?? FORM_ERROR_COPY.serverField;
    }
  }

  return FORM_ERROR_COPY.serverField;
}

@Pipe({ name: 'formError' })
export class FormErrorPipe implements PipeTransform {
  transform(errors: ValidationErrors | null | undefined): string {
    return formErrorMessage(errors) ?? '';
  }
}
