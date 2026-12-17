import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, vi } from 'vitest';

import { PaymentResultPage } from './payment-result';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PublicBookingApi } from '../public-booking.api';
import { PaymentResult } from '../public-booking.models';

const paid: PaymentResult = {
  publicReference: 'PAY-9',
  paymentStatus: 'Paid',
  bookingStatus: 'Confirmed',
  amount: 50000,
  currency: 'IRT',
  referenceId: 'ZP-12345',
  isPaid: true,
  isPending: false,
  requiresReconciliation: false,
  verifiedAt: '2026-12-11T09:00:00Z',
  expiresAt: '2026-12-11T12:00:00Z'
};

const pending: PaymentResult = {
  ...paid,
  publicReference: 'PAY-PENDING',
  paymentStatus: 'Pending',
  isPaid: false,
  isPending: true,
  verifiedAt: null
};

const result = (overrides: Partial<PaymentResult>): PaymentResult => ({
  ...paid,
  ...overrides
});

const httpFailure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('PaymentResultPage', () => {
  let fixture: ComponentFixture<PaymentResultPage>;
  let api: { getPaymentStatus: ReturnType<typeof vi.fn> };
  let router: Router;

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  async function setup(options: {
    query?: Record<string, string>;
    read?: (reference: string) => Observable<PaymentResult>;
    signedIn?: boolean;
  } = {}): Promise<void> {
    api = {
      getPaymentStatus: vi.fn((reference: string) =>
        (options.read ?? (() => of(paid)))(reference)
      )
    };

    await TestBed.configureTestingModule({
      imports: [PaymentResultPage],
      providers: [
        provideRouter([]),
        { provide: PublicBookingApi, useValue: api },
        { provide: AuthenticateService, useValue: { isLoggedIn: () => options.signedIn ?? true } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              queryParamMap: convertToParamMap(options.query ?? { reference: 'PAY-9' })
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(PaymentResultPage);
    fixture.detectChanges();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  it('shows the invalid-link state for a missing reference and never calls the API', async () => {
    await setup({ query: {} });

    expect(api.getPaymentStatus).not.toHaveBeenCalled();
    expect(text()).toContain('لینک پرداخت معتبر نیست');
  });

  it('reads only ?reference= and ignores other params', async () => {
    await setup({ query: { reference: 'PAY-9', status: 'success', paid: 'true' } });

    expect(api.getPaymentStatus).toHaveBeenCalledWith('PAY-9');
    expect(text()).toContain('پرداخت با موفقیت انجام شد');
  });

  it('turns a 404 into the invalid-link state', async () => {
    await setup({ read: () => httpFailure(404) });

    expect(text()).toContain('لینک پرداخت معتبر نیست');
  });

  it('renders the paid state from the DTO with its own currency and reference', async () => {
    await setup();

    expect(text()).toContain('پرداخت با موفقیت انجام شد');
    expect(text()).toContain('۵۰٬۰۰۰ تومان');
    expect(text()).toContain('به وقت شما');
    expect(text()).toContain('PAY-9');
    expect(text()).toContain('نوبت‌های من');
  });

  it('keeps the record currency for an IRR payment', async () => {
    await setup({ read: () => of(result({ currency: 'IRR' })) });

    expect(text()).toContain('۵۰٬۰۰۰ ریال');
    expect(text()).not.toContain('تومان');
  });

  it('adds the callback hint for error=invalid without changing the state', async () => {
    await setup({ query: { reference: 'PAY-9', error: 'invalid' } });

    expect(text()).toContain('پرداخت با موفقیت انجام شد');
    expect(text()).toContain('نتیجهٔ این پرداخت از درگاه دریافت نشد.');
  });

  it('shows the failed state with the reference', async () => {
    await setup({
      read: () => of(result({ paymentStatus: 'Failed', isPaid: false, verifiedAt: null }))
    });

    expect(text()).toContain('پرداخت انجام نشد');
    expect(text()).toContain('PAY-9');
  });

  it('shows the expired state', async () => {
    await setup({
      read: () => of(result({ paymentStatus: 'Expired', isPaid: false, verifiedAt: null }))
    });

    expect(text()).toContain('مهلت پرداخت به پایان رسید');
  });

  it('shows the cancelled-booking state', async () => {
    await setup({
      read: () =>
        of(
          result({
            paymentStatus: 'Cancelled',
            bookingStatus: 'Cancelled',
            isPaid: false,
            verifiedAt: null
          })
        )
    });

    expect(text()).toContain('این نوبت لغو شده است');
  });

  it('shows under-review without any retry button', async () => {
    await setup({
      read: () =>
        of(
          result({
            paymentStatus: 'RequiresReconciliation',
            requiresReconciliation: true,
            isPaid: false,
            isPending: false,
            verifiedAt: null
          })
        )
    });

    expect(text()).toContain('پرداخت شما در حال بررسی است');
    expect(text()).not.toContain('بررسی دوباره');
    expect(text()).not.toContain('تلاش دوباره');
  });

  it('polls a pending payment and stops at the first terminal state', async () => {
    vi.useFakeTimers();

    let calls = 0;

    await setup({ read: () => of(calls++ === 0 ? pending : paid) });

    expect(text()).toContain('در حال بررسی پرداخت…');
    expect(api.getPaymentStatus).toHaveBeenCalledTimes(1);

    vi.advanceTimersByTime(3000);
    fixture.detectChanges();

    expect(api.getPaymentStatus).toHaveBeenCalledTimes(2);
    expect(text()).toContain('پرداخت با موفقیت انجام شد');

    vi.advanceTimersByTime(30000);

    expect(api.getPaymentStatus).toHaveBeenCalledTimes(2);
  });

  it('pauses polling while the tab is hidden and resumes on visibility', async () => {
    vi.useFakeTimers();

    const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);

    await setup({ read: () => of(pending) });

    vi.advanceTimersByTime(3000);

    expect(api.getPaymentStatus).toHaveBeenCalledTimes(1);

    hidden.mockReturnValue(false);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(3000);

    expect(api.getPaymentStatus).toHaveBeenCalledTimes(2);
  });

  it('stops auto-polling after the bound and offers a manual check', async () => {
    vi.useFakeTimers();

    await setup({ read: () => of(pending) });

    vi.advanceTimersByTime(3000 * 21);
    fixture.detectChanges();

    expect(text()).toContain('پرداخت شما در حال بررسی است');
    expect(text()).toContain('بررسی دوباره');

    const calls = api.getPaymentStatus.mock.calls.length;

    vi.advanceTimersByTime(30000);

    expect(api.getPaymentStatus).toHaveBeenCalledTimes(calls);
  });

  it('checks again manually from the exhausted pending state', async () => {
    vi.useFakeTimers();

    let paidNow = false;

    await setup({ read: () => of(paidNow ? paid : pending) });

    vi.advanceTimersByTime(3000 * 21);
    fixture.detectChanges();

    paidNow = true;

    const again = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('بررسی دوباره'))!;

    again.click();
    fixture.detectChanges();

    expect(text()).toContain('پرداخت با موفقیت انجام شد');
  });

  it('hides the bookings action for an anonymous visitor', async () => {
    await setup({ signedIn: false });

    expect(text()).not.toContain('نوبت‌های من');
    expect(text()).toContain('بازگشت به صفحهٔ اصلی');
  });
});
