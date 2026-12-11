import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { Register } from './register';

interface CaptchaPayload {
  readonly isSuccess: boolean;
  readonly data?: {
    readonly captchaId: string;
    readonly image: string;
    readonly expiresInSeconds: number;
  };
}

const captcha = (): CaptchaPayload => ({
  isSuccess: true,
  data: {
    captchaId: 'captcha-1',
    image: 'data:image/png;base64,iVBORw0KGgo=',
    expiresInSeconds: 120
  }
});

describe('Register (mobile)', () => {
  let fixture: ComponentFixture<Register>;
  let service: {
    generateCaptcha: ReturnType<typeof vi.fn>;
    register: ReturnType<typeof vi.fn>;
  };
  let navigate: ReturnType<typeof vi.spyOn>;

  async function setup(
    options: { register?: Observable<unknown>; generate?: Observable<unknown> } = {}
  ): Promise<void> {
    service = {
      generateCaptcha: vi.fn(() => options.generate ?? of(captcha())),
      register: vi.fn(() => options.register ?? of({ isSuccess: true }))
    };

    await TestBed.configureTestingModule({
      imports: [Register],
      providers: [
        provideRouter([]),
        { provide: AuthenticateService, useValue: service }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Register);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function form(): HTMLFormElement {
    return fixture.nativeElement.querySelector('form') as HTMLFormElement;
  }

  function inputs(): HTMLInputElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('app-text-field input')
    ) as HTMLInputElement[];
  }

  function fill(
    values: readonly [string, string, string, string, string, string] = [
      'علی',
      'رضایی',
      '۰۹۱۲۳۴۵۶۷۸۹',
      'secret123',
      'secret123',
      '۱۲۳۴'
    ]
  ): void {
    inputs().forEach((input, index) => {
      input.value = values[index];
      input.dispatchEvent(new Event('input'));
    });

    fixture.detectChanges();
  }

  async function submit(): Promise<void> {
    form().dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('loads a captcha on init and refreshes it from a Persian-labelled control', async () => {
    await setup();

    expect(service.generateCaptcha).toHaveBeenCalledTimes(1);

    const refresh = fixture.nativeElement.querySelector(
      'app-icon-button button'
    ) as HTMLButtonElement;

    expect(refresh.getAttribute('aria-label')).toBe('دریافت کد امنیتی جدید');

    refresh.click();
    fixture.detectChanges();

    expect(service.generateCaptcha).toHaveBeenCalledTimes(2);
  });

  it('posts the exact register contract with Persian digits normalized to Latin', async () => {
    await setup();

    fill();
    await submit();

    expect(service.register).toHaveBeenCalledWith(
      'علی',
      'رضایی',
      '09123456789',
      'secret123',
      'captcha-1',
      '1234'
    );
  });

  it('flags a password confirmation mismatch inline and sends nothing', async () => {
    await setup();

    expect(fixture.componentInstance.registerForm.hasError('passwordMismatch')).toBe(false);

    fill(['علی', 'رضایی', '09123456789', 'secret123', 'different123', '1234']);

    expect(fixture.componentInstance.registerForm.hasError('passwordMismatch')).toBe(true);

    await submit();

    expect(service.register).not.toHaveBeenCalled();
    expect(text()).toContain('رمز عبور و تکرار رمز عبور یکسان نیستند.');
  });

  it('rejects passwords shorter than eight characters', async () => {
    await setup();

    fill(['علی', 'رضایی', '09123456789', 'short', 'short', '1234']);
    await submit();

    expect(service.register).not.toHaveBeenCalled();
    expect(text()).toContain('رمز عبور باید حداقل ۸ نویسه باشد.');
  });

  it('returns to the sign-in screen after a successful registration', async () => {
    await setup();

    fill();
    await submit();

    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
  });

  it('shows the mapped Persian message instead of the English backend text', async () => {
    await setup({
      register: throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { isSuccess: false, message: 'The phone number is already registered.' }
          })
      )
    });

    fill();
    await submit();

    expect(text()).toContain('اطلاعات ارسال‌شده معتبر نیست.');
    expect(text()).not.toContain('already registered');
    expect(service.generateCaptcha).toHaveBeenCalledTimes(2);
  });
});
