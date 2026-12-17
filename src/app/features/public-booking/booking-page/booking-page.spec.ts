import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { BookingPage } from './booking-page';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { BookingFlowState } from '../booking-flow.state';
import { BrowserRedirect } from '../../../core/browser/browser-redirect';
import { PublicBookingApi } from '../public-booking.api';
import {
  AvailableSlot,
  AvailableSlots,
  PaymentRedirect,
  PublicService,
  PublicServiceProvider
} from '../public-booking.models';

const provider: PublicServiceProvider = {
  slug: 'dr-ahmad',
  providerName: 'دکتر احمدی',
  timeZoneId: 'Asia/Tehran',
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: false
  }
};

const service: PublicService = {
  id: 1,
  name: 'مشاوره',
  description: null,
  durationMinutes: 30,
  minPrice: 250000,
  maxPrice: 500000,
  currency: 'IRR'
};

const slot: AvailableSlot = {
  startUtc: '2026-12-11T06:00:00Z',
  endUtc: '2026-12-11T06:30:00Z',
  startTime: '09:30:00',
  endTime: '10:00:00',
  startOffset: '03:30:00',
  endOffset: '03:30:00'
};

const availability = (slots: readonly AvailableSlot[] = [slot]): AvailableSlots => ({
  providerSlug: 'dr-ahmad',
  serviceId: 1,
  date: '2026-12-11',
  timeZoneId: 'Asia/Tehran',
  durationMinutes: 30,
  slotIntervalMinutes: 30,
  slots
});

const redirect: PaymentRedirect = {
  bookingId: 7,
  paymentId: 9,
  publicReference: 'PAY-9',
  amount: 50000,
  currency: 'IRT',
  paymentStatus: 'Initiated',
  bookingStatus: 'AwaitingPayment',
  expiresAt: '2026-12-11T12:00:00Z',
  redirectUrl: 'https://gateway.example/pay/abc'
};

const httpFailure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('BookingPage', () => {
  let fixture: ComponentFixture<BookingPage>;
  let api: {
    getProviderBySlug: ReturnType<typeof vi.fn>;
    getProviderServices: ReturnType<typeof vi.fn>;
    getAvailability: ReturnType<typeof vi.fn>;
    createBooking: ReturnType<typeof vi.fn>;
  };
  let router: Router;
  let redirectHelper: { go: ReturnType<typeof vi.fn> };

  async function setup(options: {
    signedIn?: boolean;
    query?: Record<string, string>;
    slots?: Observable<AvailableSlots>;
    create?: Observable<PaymentRedirect>;
    providerRead?: Observable<PublicServiceProvider>;
    servicesRead?: Observable<readonly PublicService[]>;
  } = {}): Promise<void> {
    api = {
      getProviderBySlug: vi.fn(() => options.providerRead ?? of(provider)),
      getProviderServices: vi.fn(() => options.servicesRead ?? of([service])),
      getAvailability: vi.fn(() => options.slots ?? of(availability())),
      createBooking: vi.fn(() => options.create ?? of(redirect))
    };
    redirectHelper = { go: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [BookingPage],
      providers: [
        provideRouter([]),
        BookingFlowState,
        { provide: PublicBookingApi, useValue: api },
        { provide: BrowserRedirect, useValue: redirectHelper },
        { provide: AuthenticateService, useValue: { isLoggedIn: () => options.signedIn ?? true } },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ slug: 'dr-ahmad' }),
              queryParamMap: convertToParamMap(
                options.query ?? {
                  serviceId: '1',
                  date: '2026-12-11',
                  startTime: '09:30'
                }
              )
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BookingPage);
    fixture.detectChanges();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  it('restores the selection and shows the full summary after re-checking the backend', async () => {
    await setup();

    expect(api.getAvailability).toHaveBeenCalledWith('dr-ahmad', 1, '2026-12-11');
    expect(text()).toContain('انتخاب قبلی شما بازیابی شد.');
    expect(text()).toContain('دکتر احمدی');
    expect(text()).toContain('مشاوره');
    expect(text()).toContain('۳۰ دقیقه');
    expect(text()).toContain('۹:۳۰ تا ۱۰:۰۰');
    expect(text()).toContain('به وقت ارائه‌دهنده');
    expect(text()).toContain('۲۵۰٬۰۰۰ ریال');
    expect(text()).toContain('۵۰۰٬۰۰۰ ریال');
    expect(text()).toContain('تأیید و پرداخت');
    expect(text()).toContain('هزینهٔ رزرو پلتفرم');
  });

  it('never submits on entry', async () => {
    await setup();

    expect(api.createBooking).not.toHaveBeenCalled();
  });

  it('sends the exact four-field payload and follows the gateway URL', async () => {
    await setup();

    const cta = fixture.nativeElement.querySelector('.pb-cta app-button button') as HTMLButtonElement;

    cta.click();
    fixture.detectChanges();

    expect(api.createBooking).toHaveBeenCalledWith({
      providerSlug: 'dr-ahmad',
      serviceId: 1,
      date: '2026-12-11',
      startTime: '09:30'
    });
    expect(redirectHelper.go).toHaveBeenCalledWith('https://gateway.example/pay/abc');
  });

  it('shows the login detour for an anonymous visitor and keeps only the intent', async () => {
    await setup({ signedIn: false });

    expect(text()).toContain('برای ثبت نوبت باید وارد حساب خود شوید.');
    expect(text()).toContain('ورود و ادامهٔ رزرو');

    const cta = fixture.nativeElement.querySelector('.pb-cta app-button button') as HTMLButtonElement;

    cta.click();
    fixture.detectChanges();

    expect(api.createBooking).not.toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledTimes(1);

    const url = (router.navigateByUrl as unknown as { mock: { calls: string[][] } }).mock
      .calls[0][0];

    expect(url.startsWith('/auth/login?returnUrl=')).toBe(true);

    const returnUrl = decodeURIComponent(url.split('returnUrl=')[1]);

    expect(returnUrl).toBe(
      '/p/dr-ahmad/book?serviceId=1&date=2026-12-11&startTime=09%3A30'
    );
    expect(returnUrl).not.toContain('//');
  });

  it('shows the slot-gone state when fresh availability no longer offers the time', async () => {
    await setup({
      slots: of(
        availability([
          { ...slot, startUtc: '2026-12-11T07:00:00Z', startTime: '10:30:00', endTime: '11:00:00' }
        ])
      )
    });

    expect(text()).toContain('این نوبت دیگر در دسترس نیست.');
    expect(text()).toContain('انتخاب زمان دیگر');
    expect(text()).not.toContain('تأیید و پرداخت');

    const action = fixture.nativeElement.querySelector('.pb-cta app-button button') as HTMLButtonElement;

    action.click();
    fixture.detectChanges();

    expect(router.navigate).toHaveBeenCalledWith(['/p', 'dr-ahmad', 'availability'], {
      queryParams: { serviceId: 1, date: '2026-12-11' }
    });
  });

  it('turns a 409 create conflict into the slot-gone state without a retry', async () => {
    await setup({ create: httpFailure(409) });

    const cta = fixture.nativeElement.querySelector('.pb-cta app-button button') as HTMLButtonElement;

    cta.click();
    fixture.detectChanges();

    expect(text()).toContain('این نوبت دیگر در دسترس نیست.');
    expect(api.createBooking).toHaveBeenCalledTimes(1);
    expect(redirectHelper.go).not.toHaveBeenCalled();
  });

  it('sends an expired session back to login with the intent preserved', async () => {
    await setup({ create: httpFailure(401) });

    const cta = fixture.nativeElement.querySelector('.pb-cta app-button button') as HTMLButtonElement;

    cta.click();
    fixture.detectChanges();

    expect(router.navigateByUrl).toHaveBeenCalledTimes(1);
  });

  it('discards a malformed intent without calling the API', async () => {
    await setup({ query: { serviceId: '1', date: '2026-02-30', startTime: '09:30' } });

    expect(api.getProviderBySlug).not.toHaveBeenCalled();
    expect(text()).toContain('این صفحه در دسترس نیست.');
  });

  it('discards the intent when the provider is 404', async () => {
    await setup({ providerRead: httpFailure(404) });

    expect(text()).toContain('این صفحه در دسترس نیست.');
  });

  it('shows a retryable error for a transient failure', async () => {
    await setup({ providerRead: httpFailure(500) });

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();
  });
});
