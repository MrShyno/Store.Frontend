import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, Subject, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { Login } from './login';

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

describe('Login (mobile)', () => {
  let fixture: ComponentFixture<Login>;
  let service: {
    generateCaptcha: ReturnType<typeof vi.fn>;
    login: ReturnType<typeof vi.fn>;
  };
  let navigate: ReturnType<typeof vi.spyOn>;

  async function setup(
    options: {
      returnUrl?: string;
      login?: Observable<unknown>;
      generate?: Observable<unknown>;
    } = {}
  ): Promise<void> {
    service = {
      generateCaptcha: vi.fn(() => options.generate ?? of(captcha())),
      login: vi.fn(() => options.login ?? of({ isSuccess: true, data: { id: 1 } }))
    };

    await TestBed.configureTestingModule({
      imports: [Login],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(
                options.returnUrl ? { returnUrl: options.returnUrl } : {}
              )
            }
          }
        },
        { provide: AuthenticateService, useValue: service }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(Login);
    navigate = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function form(): HTMLFormElement {
    return fixture.nativeElement.querySelector('form') as HTMLFormElement;
  }

  function submitButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement;
  }

  function typeInto(): HTMLInputElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('app-text-field input')
    ) as HTMLInputElement[];
  }

  function fill(
    phone = '۰۹۱۲۳۴۵۶۷۸۹',
    password = 'secret123',
    captchaAnswer = '۱۲۳۴'
  ): void {
    const [phoneInput, passwordInput, captchaInput] = typeInto();

    for (const [input, value] of [
      [phoneInput, phone],
      [passwordInput, password],
      [captchaInput, captchaAnswer]
    ] as const) {
      input.value = value;
      input.dispatchEvent(new Event('input'));
    }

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

    const image = fixture.nativeElement.querySelector(
      '.login__captcha-image'
    ) as HTMLImageElement;

    expect(image.getAttribute('src')).toContain('data:image/png;base64');

    const refresh = fixture.nativeElement.querySelector(
      'app-icon-button button'
    ) as HTMLButtonElement;

    expect(refresh.getAttribute('aria-label')).toBe('دریافت کد امنیتی جدید');

    refresh.click();
    fixture.detectChanges();

    expect(service.generateCaptcha).toHaveBeenCalledTimes(2);
  });

  it('posts the exact contract with Persian digits normalized to Latin', async () => {
    await setup();

    fill('۰۹۱۲۳۴۵۶۷۸۹', 'secret123', '۱۲۳۴');
    await submit();

    expect(service.login).toHaveBeenCalledWith(
      '09123456789',
      'secret123',
      true,
      'captcha-1',
      '1234'
    );
  });

  it('keeps rememberMe false when the box is unchecked', async () => {
    await setup();

    const checkbox = fixture.nativeElement.querySelector(
      'app-checkbox input'
    ) as HTMLInputElement;

    checkbox.click();
    fixture.detectChanges();

    fill('09123456789', 'secret123', '1234');
    await submit();

    expect(service.login).toHaveBeenCalledWith(
      '09123456789',
      'secret123',
      false,
      'captcha-1',
      '1234'
    );
  });

  it('shows Persian validation copy and never calls the API for a short password', async () => {
    await setup();

    fill('09123456789', 'short', '1234');
    await submit();

    expect(service.login).not.toHaveBeenCalled();
    expect(text()).toContain('رمز عبور باید حداقل ۸ نویسه باشد.');
  });

  it('stays in a loading state and ignores a second submit', async () => {
    const pending = new Subject<unknown>();

    await setup({ login: pending });

    fill();
    await submit();

    expect(submitButton().disabled).toBe(true);
    expect(submitButton().getAttribute('aria-busy')).toBe('true');

    form().dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    expect(service.login).toHaveBeenCalledTimes(1);
  });

  it('navigates to a validated internal returnUrl', async () => {
    await setup({ returnUrl: '/provider/bookings?page=2' });

    fill();
    await submit();

    expect(navigate).toHaveBeenCalledWith('/provider/bookings?page=2');
  });

  it('lands on the customer area by default after sign-in', async () => {
    await setup();

    fill();
    await submit();

    expect(navigate).toHaveBeenCalledWith('/customer/bookings');
  });

  it('ignores an external returnUrl and falls back to the customer area', async () => {
    await setup({ returnUrl: 'https://evil.example/auth' });

    fill();
    await submit();

    expect(navigate).toHaveBeenCalledWith('/customer/bookings');
  });

  it('shows the mapped Persian message instead of the English backend text', async () => {
    await setup({
      login: throwError(
        () =>
          new HttpErrorResponse({
            status: 400,
            error: { isSuccess: false, message: 'Invalid captcha answer.' }
          })
      )
    });

    fill();
    await submit();

    expect(text()).toContain('اطلاعات ارسال‌شده معتبر نیست.');
    expect(text()).not.toContain('Invalid captcha');
    // A failed attempt is answered with a fresh captcha.
    expect(service.generateCaptcha).toHaveBeenCalledTimes(2);
  });
});
