import { FormErrorPipe, formErrorMessage } from './form-error.pipe';

describe('form error copy', () => {
  const pipe = new FormErrorPipe();

  it('maps the shared validation errors to Persian copy', () => {
    expect(formErrorMessage({ required: true })).toBe('این فیلد الزامی است.');
    expect(formErrorMessage({ invalidPhone: true })).toBe('شمارهٔ موبایل معتبر نیست.');
    expect(formErrorMessage({ passwordLength: true })).toBe('رمز عبور باید حداقل ۸ کاراکتر باشد.');
    expect(formErrorMessage({ passwordMismatch: true })).toBe('رمز عبور و تکرار آن یکسان نیستند.');
    expect(formErrorMessage({ invalidAmount: true })).toBe('مبلغ باید بزرگتر از صفر باشد.');
    expect(formErrorMessage({ invalidSlug: true })).toBe(
      'نشانی باید فقط شامل حروف لاتین، رقم و خط تیره باشد.'
    );
  });

  it('prefers required over every other error', () => {
    expect(formErrorMessage({ invalidPhone: true, required: true })).toBe('این فیلد الزامی است.');
  });

  it('returns null when there is no error', () => {
    expect(formErrorMessage(null)).toBeNull();
    expect(formErrorMessage(undefined)).toBeNull();
    expect(formErrorMessage({})).toBeNull();
    expect(pipe.transform(null)).toBe('');
  });

  it('renders a Persian server message and hides an English one', () => {
    expect(formErrorMessage({ serverField: 'این شماره قبلاً ثبت شده است.' })).toBe(
      'این شماره قبلاً ثبت شده است.'
    );
    expect(formErrorMessage({ serverField: 'Phone already exists' })).toBe(
      'مقدار وارد‌شده قابل ذخیره نیست.'
    );
  });

  it('never renders an Angular error key or English text', () => {
    const message = formErrorMessage({ someUnmappedKey: true });

    expect(message).toBe('مقدار وارد‌شده قابل ذخیره نیست.');
    expect(message).not.toMatch(/[A-Za-z]/);
  });

  it('uses Persian copy with half-spaces intact', () => {
    const serverCopy = formErrorMessage({ serverField: 'unmapped' });

    expect(serverCopy).toContain('\u200c');
    expect(serverCopy).not.toContain('وارد شده');
  });
});
