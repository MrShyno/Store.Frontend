import { HttpErrorResponse } from '@angular/common/http';

import {
  API_ERROR_FALLBACK,
  errorStatus,
  mapBackendMessage,
  statusErrorMessage,
  toApiErrorMessage
} from './api-error';

describe('backend error mapping', () => {
  it('maps the messages the API actually returns today', () => {
    expect(toApiErrorMessage({ status: 200, error: { message: 'Login successful' } })).toBe(
      'ورود با موفقیت انجام شد.'
    );
    expect(
      toApiErrorMessage({ status: 401, error: { message: 'Tokens Expired login again' } })
    ).toBe('نشست شما منقضی شده است؛ دوباره وارد شوید.');
  });

  it('maps the provider profile and platform fee messages', () => {
    expect(
      toApiErrorMessage({
        status: 404,
        error: { message: 'Service provider profile not found.' }
      })
    ).toBe('پروفایل ارائه‌دهنده برای این حساب ثبت نشده است.');

    expect(
      toApiErrorMessage({
        status: 400,
        error: { message: 'The platform booking fee must be greater than zero.' }
      })
    ).toBe('مبلغ هزینهٔ رزرو باید بیشتر از صفر باشد.');

    expect(
      toApiErrorMessage({
        status: 400,
        error: {
          message:
            'Only IRR (Rial) and IRT (Toman) platform fees can be paid through ZarinPal.'
        }
      })
    ).toBe('فقط مبلغ به ریال یا تومان قابل پرداخت است.');
  });

  it('tolerates case and whitespace in the backend message', () => {
    expect(mapBackendMessage('  login   SUCCESSFUL ')).toBe('ورود با موفقیت انجام شد.');
  });

  it('never renders an unmapped English message', () => {
    const message = toApiErrorMessage({
      status: 500,
      error: { message: 'Something went wrong on the server' }
    });

    expect(message).toBe(API_ERROR_FALLBACK);
    expect(message).not.toMatch(/[A-Za-z]/);
  });

  it('falls back to a Persian status message', () => {
    expect(toApiErrorMessage({ status: 403, error: { message: 'Forbidden' } })).toBe(
      'دسترسی به این بخش برای شما مجاز نیست.'
    );
    expect(toApiErrorMessage({ status: 409, error: {} })).toBe('این مورد تغییر کرده است.');
    expect(toApiErrorMessage({ status: 0 })).toBe('اتصال اینترنت برقرار نیست.');
  });

  it('reads the first envelope error when message is absent', () => {
    expect(
      toApiErrorMessage({ status: 400, error: { errors: ['Login successful'] } })
    ).toBe('ورود با موفقیت انجام شد.');
  });

  it('handles an HttpErrorResponse instance', () => {
    const error = new HttpErrorResponse({
      status: 400,
      error: { message: 'The platform booking fee must be greater than zero.' }
    });

    expect(errorStatus(error)).toBe(400);
    expect(toApiErrorMessage(error)).toBe('مبلغ هزینهٔ رزرو باید بیشتر از صفر باشد.');
  });

  it('always returns Persian for any input shape', () => {
    const inputs: unknown[] = [null, undefined, 'boom', 42, {}, new Error('network down')];

    for (const input of inputs) {
      const message = toApiErrorMessage(input);

      expect(typeof message).toBe('string');
      expect(message.length).toBeGreaterThan(0);
      expect(message).not.toMatch(/[A-Za-z]/);
    }
  });

  it('has a status fallback for every common failure', () => {
    for (const status of [400, 401, 403, 404, 409, 429, 500]) {
      expect(statusErrorMessage(status)).not.toMatch(/[A-Za-z]/);
    }
  });
});
