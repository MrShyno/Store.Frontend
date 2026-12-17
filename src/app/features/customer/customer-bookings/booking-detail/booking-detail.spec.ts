import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { BookingDetailPage } from './booking-detail';
import { BrowserRedirect } from '../../../../core/browser/browser-redirect';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../../core/permissions/permission-names';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { BookingLookupService } from '../booking-lookup.service';
import { CustomerBookingsApi } from '../customer-bookings.api';
import {
  BookingHistoryEntry,
  BookingPayment,
  CustomerBooking
} from '../customer-bookings.models';

const booking: CustomerBooking = {
  bookingId: 7,
  startAtUtc: '2026-12-14T05:30:00',
  endAtUtc: '2026-12-14T06:15:00',
  bookingStatus: 'AwaitingPayment',
  createdAt: '2026-12-11T12:07:21',
  providerName: 'آقای رضایی',
  providerBusinessName: null,
  providerTimeZoneId: 'Asia/Tehran',
  startLocal: '2026-12-14T09:00:00+03:30',
  endLocal: '2026-12-14T09:45:00+03:30',
  serviceId: 1,
  serviceName: 'کوتاهی مو',
  durationMinutes: 45,
  platformFeeAmount: 1000,
  platformFeeCurrency: 'IRR',
  paymentStatus: 'Failed',
  paymentReference: 'ref-1'
};

const payment: BookingPayment = {
  bookingId: 7,
  bookingStatus: 'AwaitingPayment',
  paymentId: 9,
  publicReference: 'ref-1',
  amount: 1000,
  currency: 'IRR',
  paymentStatus: 'Failed',
  authority: null,
  referenceId: null,
  redirectUrl: null,
  requestedAt: null,
  verifiedAt: null,
  expiresAt: '2099-12-11T12:22:21',
  failureCode: null,
  failureMessage: 'The payment gateway did not accept the payment request.',
  reconciliationReason: null,
  isPaid: false,
  requiresReconciliation: false
};

const historyEntry: BookingHistoryEntry = {
  id: 1,
  action: 'Created',
  previousStatus: null,
  newStatus: 'AwaitingPayment',
  previousStartAtUtc: null,
  previousEndAtUtc: null,
  newStartAtUtc: '2026-12-14T05:30:00',
  newEndAtUtc: '2026-12-14T06:15:00',
  changedByUserId: 1,
  changedByName: 'آقای رضایی',
  reason: null,
  createdAt: '2026-12-11T12:07:21'
};

const httpFailure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('BookingDetailPage', () => {
  let fixture: ComponentFixture<BookingDetailPage>;
  let api: {
    getPayment: ReturnType<typeof vi.fn>;
    getHistory: ReturnType<typeof vi.fn>;
    cancel: ReturnType<typeof vi.fn>;
    reschedule: ReturnType<typeof vi.fn>;
    retryPayment: ReturnType<typeof vi.fn>;
  };
  let lookup: { find: ReturnType<typeof vi.fn> };
  let redirect: { go: ReturnType<typeof vi.fn> };
  let snackbar: { show: ReturnType<typeof vi.fn> };

  async function setup(options: {
    booking?: Observable<CustomerBooking>;
    payment?: Observable<BookingPayment | null>;
    history?: Observable<readonly BookingHistoryEntry[]>;
    cancel?: Observable<unknown>;
    reschedule?: Observable<unknown>;
    retry?: Observable<unknown>;
    permissions?: readonly string[];
    record?: CustomerBooking;
  } = {}): Promise<void> {
    const record = options.record ?? booking;

    api = {
      getPayment: vi.fn(() => options.payment ?? of(payment)),
      getHistory: vi.fn(() => options.history ?? of([historyEntry])),
      cancel: vi.fn(() => options.cancel ?? of({ id: 7 })),
      reschedule: vi.fn(() => options.reschedule ?? of({ id: 7 })),
      retryPayment: vi.fn(
        () =>
          options.retry ??
          of({
            bookingId: 7,
            paymentId: 10,
            publicReference: 'ref-2',
            amount: 1000,
            currency: 'IRR',
            paymentStatus: 'Initiated',
            bookingStatus: 'AwaitingPayment',
            expiresAt: '2099-12-11T12:22:21',
            redirectUrl: 'https://gateway.example/pay/new'
          })
      )
    };
    lookup = { find: vi.fn(() => options.booking ?? of(record)) };
    redirect = { go: vi.fn() };
    snackbar = { show: vi.fn() };

    const permissions = options.permissions ?? [
      PERMISSIONS.bookingsCancelBooking,
      PERMISSIONS.bookingsRescheduleBooking,
      PERMISSIONS.paymentsRetryBookingPayment
    ];

    await TestBed.configureTestingModule({
      imports: [BookingDetailPage],
      providers: [
        provideRouter([]),
        { provide: CustomerBookingsApi, useValue: api },
        { provide: BookingLookupService, useValue: lookup },
        { provide: BrowserRedirect, useValue: redirect },
        { provide: SnackbarService, useValue: snackbar },
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } }
        }
      ]
    }).compileComponents();

    // `hasPermission` comes from the real session service; replace it per test.
    const auth = TestBed.inject(AuthenticateService);
    vi.spyOn(auth, 'hasPermission').mockImplementation((name: string) =>
      permissions.includes(name)
    );

    fixture = TestBed.createComponent(BookingDetailPage);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button'));

  it('renders the appointment summary with provider-local time and the fee currency', async () => {
    await setup();

    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('آقای رضایی');
    expect(text()).toContain('۹:۰۰ تا ۹:۴۵');
    expect(text()).toContain('به وقت ارائه‌دهنده');
    expect(text()).toContain('۴۵ دقیقه');
    expect(text()).toContain('۱٬۰۰۰ ریال');
    expect(text()).toContain('در انتظار پرداخت');
  });

  it('shows the latest payment attempt and offers a retry while the hold is open', async () => {
    await setup();

    expect(text()).toContain('آخرین تلاش پرداخت');
    expect(text()).toContain('ناموفق');
    expect(text()).toContain('ref-1');

    const retry = buttons().find((button) =>
      button.textContent?.includes('ادامه یا تلاش مجدد پرداخت')
    )!;

    retry.click();
    fixture.detectChanges();

    expect(api.retryPayment).toHaveBeenCalledWith(7);
    expect(redirect.go).toHaveBeenCalledWith('https://gateway.example/pay/new');
  });

  it('never offers a retry for a payment under reconciliation', async () => {
    await setup({
      payment: of({
        ...payment,
        paymentStatus: 'RequiresReconciliation',
        requiresReconciliation: true
      })
    });

    expect(text()).toContain('در حال بررسی');
    expect(text()).toContain('نیازی به تلاش دوباره ندارد.');
    expect(text()).not.toContain('ادامه یا تلاش مجدد پرداخت');
  });

  it('cancels with an optional reason and refetches booking, history and payment', async () => {
    await setup();

    const open = buttons().find((button) => button.textContent?.trim() === 'لغو نوبت')!;

    open.click();
    fixture.detectChanges();

    const sheetButtons = buttons().filter((button) =>
      button.textContent?.includes('لغو نوبت')
    );
    const confirm = sheetButtons[sheetButtons.length - 1];

    confirm.click();
    fixture.detectChanges();

    expect(api.cancel).toHaveBeenCalledWith(7, { reason: null });
    expect(snackbar.show).toHaveBeenCalledWith('نوبت لغو شد.', { tone: 'success' });
    expect(lookup.find).toHaveBeenCalledTimes(2);
    expect(api.getHistory).toHaveBeenCalledTimes(2);
    expect(api.getPayment).toHaveBeenCalledTimes(2);
  });

  it('maps a passed cancellation window to Persian and keeps the page', async () => {
    await setup({
      cancel: throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              isSuccess: false,
              message: 'The cancellation window for this booking has passed.'
            }
          })
      )
    });

    buttons().find((button) => button.textContent?.trim() === 'لغو نوبت')!.click();
    fixture.detectChanges();

    const sheetButtons = buttons().filter((button) =>
      button.textContent?.includes('لغو نوبت')
    );

    sheetButtons[sheetButtons.length - 1].click();
    fixture.detectChanges();

    expect(text()).toContain('مهلت لغو این نوبت گذشته است.');
  });

  it('reschedules with a provider-local date and time', async () => {
    await setup();

    buttons().find((button) => button.textContent?.includes('تغییر زمان نوبت'))!.click();
    fixture.detectChanges();

    const time = fixture.nativeElement.querySelector(
      '.cb-form input'
    ) as HTMLInputElement;

    time.value = '۱۰:۳۰';
    time.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    buttons().find((button) => button.textContent?.includes('ثبت زمان جدید'))!.click();
    fixture.detectChanges();

    expect(api.reschedule).toHaveBeenCalledWith(7, {
      date: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      startTime: '10:30',
      reason: null
    });
    expect(snackbar.show).toHaveBeenCalledWith('زمان نوبت تغییر کرد.', { tone: 'success' });
    expect(lookup.find).toHaveBeenCalledTimes(2);
  });

  it('states in the reschedule sheet that free slots are not previewed', async () => {
    await setup();

    buttons().find((button) => button.textContent?.includes('تغییر زمان نوبت'))!.click();
    fixture.detectChanges();

    expect(text()).toContain('فهرست زمان‌های آزاد در این صفحه نمایش داده نمی‌شود');
    expect(text()).toContain('برنامهٔ ارائه‌دهنده بررسی می‌شود');
  });

  it('keeps the reschedule sheet open with a Persian conflict message', async () => {
    await setup({
      reschedule: throwError(
        () =>
          new HttpErrorResponse({
            status: 409,
            error: {
              isSuccess: false,
              message: 'The selected time is not available for this booking.'
            }
          })
      )
    });

    buttons().find((button) => button.textContent?.includes('تغییر زمان نوبت'))!.click();
    fixture.detectChanges();

    buttons().find((button) => button.textContent?.includes('ثبت زمان جدید'))!.click();
    fixture.detectChanges();

    expect(text()).toContain('این زمان برای این نوبت در دسترس نیست.');
    expect(api.reschedule).toHaveBeenCalledTimes(1);
  });

  it('renders the history timeline with Persian action labels', async () => {
    await setup();

    expect(text()).toContain('تاریخچه');
    expect(text()).toContain('ایجاد نوبت');
    expect(text()).toContain('در انتظار پرداخت');
    expect(text()).toContain('به وقت شما');
  });

  it('offers no cancel or reschedule for a terminal booking', async () => {
    await setup({ record: { ...booking, bookingStatus: 'Cancelled' } });

    expect(text()).not.toContain('لغو نوبت');
    expect(text()).not.toContain('تغییر زمان نوبت');
  });

  it('renders not-found when the list lookup has no such booking', async () => {
    await setup({ booking: httpFailure(404) });

    expect(text()).toContain('این نوبت پیدا نشد.');
    expect(text()).toContain('بازگشت به نوبت‌ها');
  });

  it('renders the forbidden state for a 403', async () => {
    await setup({ booking: httpFailure(403) });

    expect(fixture.nativeElement.querySelector('app-forbidden-state')).toBeTruthy();
  });

  it('navigates back to the list from a not-found booking', async () => {
    await setup({ booking: httpFailure(404) });

    const router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);

    buttons().find((button) => button.textContent?.includes('بازگشت به نوبت‌ها'))!.click();

    expect(router.navigate).toHaveBeenCalledWith(['/customer/bookings']);
  });
});
