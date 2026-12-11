import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { PlatformFee } from './platform-fee';
import { PlatformBookingFeeService } from './platform-fee.service';
import { AuthenticateService } from '../../../core/auth/auth-session.service';

interface FeePayload {
  readonly amount: number;
  readonly currency: string;
  readonly updatedAt: string | null;
}

interface FeeResponse {
  readonly isSuccess: boolean;
  readonly data: FeePayload;
}

const fee = (amount: number, currency: string): Observable<FeeResponse> =>
  of({
    isSuccess: true,
    data: { amount, currency, updatedAt: '2025-01-05T10:00:00Z' }
  });

const failure = (status: number, message?: string) =>
  throwError(
    () => new HttpErrorResponse({ status, error: { isSuccess: false, message: message ?? '' } })
  );

describe('PlatformFee (mobile)', () => {
  let fixture: ComponentFixture<PlatformFee>;
  let service: {
    get: ReturnType<typeof vi.fn>;
    update: ReturnType<typeof vi.fn>;
  };
  let allowed: Set<string>;

  async function setup(
    read: Observable<FeeResponse> = fee(1000, 'IRR'),
    write: Observable<unknown> = of({
      isSuccess: true,
      data: { amount: 0, currency: 'IRR', updatedAt: null }
    }),
    reread?: Observable<FeeResponse>,
    permissions: readonly string[] = ['platformBookingFeeGet', 'platformBookingFeeUpdate']
  ): Promise<void> {
    allowed = new Set(permissions);

    let reads = 0;

    service = {
      // The first GET boots the screen; later GETs answer the post-save re-read.
      get: vi.fn(() => (reads++ === 0 ? read : (reread ?? read))),
      update: vi.fn(() => write)
    };

    await TestBed.configureTestingModule({
      imports: [PlatformFee],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: PlatformBookingFeeService, useValue: service },
        { provide: AuthenticateService, useValue: { hasPermission: (p: string) => allowed.has(p) } }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PlatformFee);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function form(): HTMLFormElement | null {
    return fixture.nativeElement.querySelector('form');
  }

  function currentValue(): string {
    return (
      fixture.nativeElement.querySelector('.platform-fee__current')?.textContent ?? ''
    ) as string;
  }

  function amountInput(): HTMLInputElement {
    return fixture.nativeElement.querySelector('app-text-field input') as HTMLInputElement;
  }

  async function submit(value = '۱۲۰۰'): Promise<void> {
    const input = amountInput();

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    form()!.dispatchEvent(new Event('submit'));
    fixture.detectChanges();
    await fixture.whenStable();
  }

  it('renders the stored amount in the record currency with no ÷10 conversion', async () => {
    await setup();

    expect(service.get).toHaveBeenCalledTimes(1);
    expect(text()).toContain('هزینهٔ رزرو پلتفرم');
    expect(currentValue()).toContain('۱٬۰۰۰ ریال');
    expect(currentValue()).not.toContain('۱۰۰ ریال');
    expect(text()).toMatch(/[۰-۹]{4}/);
  });

  it('uses the record currency, so a toman record renders toman', async () => {
    await setup(fee(2500, 'IRT'));

    expect(currentValue()).toContain('۲٬۵۰۰ تومان');
    expect(currentValue()).not.toContain('ریال');
  });

  it('shows the edit form with the update permission', async () => {
    await setup();

    expect(form()).toBeTruthy();
  });

  it('shows a read-only screen without the update permission', async () => {
    await setup(
      fee(1000, 'IRR'),
      of({ isSuccess: true, data: { amount: 0, currency: 'IRR', updatedAt: null } }),
      undefined,
      ['platformBookingFeeGet']
    );

    expect(form()).toBeNull();
    expect(fixture.nativeElement.querySelector('app-amount')).toBeTruthy();
    expect(text()).toContain('ویرایش هزینهٔ رزرو فقط برای حسابی است');
  });

  it('submits Latin digits from a Persian-digit amount and re-reads with GET', async () => {
    await setup(fee(1000, 'IRR'), fee(1200, 'IRR'), fee(1200, 'IRR'));

    await submit('۱۲۰۰');

    expect(service.update).toHaveBeenCalledWith({ amount: 1200, currency: 'IRR' });
    // Once on init, once after the save: the value shown is the server's.
    expect(service.get).toHaveBeenCalledTimes(2);
    expect(currentValue()).toContain('۱٬۲۰۰ ریال');
  });

  it('keeps the selected currency code on the wire', async () => {
    await setup(fee(1000, 'IRT'), fee(1000, 'IRT'));

    const select = fixture.nativeElement.querySelector('app-select select') as HTMLSelectElement;
    select.value = 'IRT';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    await submit('۲۰۰۰');

    expect(service.update).toHaveBeenCalledWith({ amount: 2000, currency: 'IRT' });
  });

  it('shows the conflict banner on 409 and reloads on demand', async () => {
    await setup(fee(1000, 'IRR'), failure(409));

    await submit();

    expect(text()).toContain('هم‌زمان توسط درخواست دیگری تغییر کرده است');

    const reload = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('بارگذاری مجدد'))!;

    reload.click();
    fixture.detectChanges();

    expect(service.get).toHaveBeenCalledTimes(2);
  });

  it('renders the forbidden state on 403', async () => {
    await setup(failure(403));

    expect(fixture.nativeElement.querySelector('app-forbidden-state')).toBeTruthy();
    expect(form()).toBeNull();
  });

  it('maps a 400 validation message to Persian inline copy', async () => {
    await setup(
      fee(1000, 'IRR'),
      failure(400, 'The platform booking fee must be greater than zero.')
    );

    await submit('آب');

    expect(text()).toContain('مبلغ باید عدد صحیح باشد.');

    await submit('0');

    expect(text()).toContain('مبلغ باید بیشتر از صفر باشد.');

    expect(service.update).not.toHaveBeenCalled();
  });
});
