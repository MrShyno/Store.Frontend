import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { ProviderProfile } from '../../provider.models';
import { zoneTodayIso } from '../../provider-time';
import { ProviderBookingDetailPage } from './booking-detail';

const profile: ProviderProfile = {
  id: 1,
  userId: 1,
  slug: 'karbon-demo',
  timeZoneId: 'Asia/Tehran',
  isActive: true,
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: true
  },
  createdAt: '2026-12-01T09:00:00',
  updatedAt: null
};

const booking = {
  bookingId: 7,
  customerId: 40,
  customerFirstName: 'سارا',
  customerLastName: 'محمدی',
  customerPhone: '09120000000',
  serviceId: 3,
  serviceName: 'کوتاهی مو',
  startAtUtc: '2026-12-14T05:30:00',
  endAtUtc: '2026-12-14T06:15:00',
  status: 'Pending',
  minPrice: 350000,
  maxPrice: 550000,
  currency: 'IRT',
  createdAt: '2026-12-10T09:00:00'
};

const history = [
  {
    id: 1,
    action: 'Created',
    previousStatus: null,
    newStatus: 'Pending',
    previousStartAtUtc: null,
    previousEndAtUtc: null,
    newStartAtUtc: '2026-12-14T05:30:00',
    newEndAtUtc: '2026-12-14T06:15:00',
    changedByUserId: 40,
    changedByName: 'سارا محمدی',
    reason: null,
    createdAt: '2026-12-10T09:00:00'
  }
];

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

const page = {
  items: [booking],
  page: 1,
  pageSize: 100,
  rowCount: 1,
  totalPages: 1
};

describe('ProviderBookingDetailPage', () => {
  let fixture: ComponentFixture<ProviderBookingDetailPage>;
  let http: HttpTestingController;
  let snackbar: { show: ReturnType<typeof vi.fn> };

  async function setup(status = 'Pending'): Promise<void> {
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ProviderBookingDetailPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap({ id: '7' }) } }
        },
        {
          provide: AuthenticateService,
          useValue: {
            hasPermission: (permission: string) =>
              [
                'bookingsGetProviderBookings',
                'bookingsConfirmBooking',
                'bookingsCompleteBooking',
                'bookingsMarkBookingAsNoShow',
                'bookingsCancelBooking',
                'bookingsRescheduleBooking',
                'bookingsGetBookingHistory'
              ].includes(permission)
          }
        },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProviderBookingDetailPage);
    fixture.detectChanges();

    http
      .expectOne((request) => request.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((request) => request.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success({ ...page, items: [{ ...booking, status }] }));
    http
      .expectOne((request) => request.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const button = (label: string): HTMLButtonElement =>
    buttons().find((candidate) => candidate.textContent?.trim() === label)!;

  afterEach(() => http.verify());

  it('renders the booking, its provider-local time and the customer contact', async () => {
    await setup();

    expect(text()).toContain('سارا محمدی');
    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('در انتظار تأیید');
    expect(text()).toContain('به وقت ارائه‌دهنده');
    expect(text()).toContain('تاریخچهٔ نوبت');
  });

  it('confirms with an empty body and refetches booking and history', async () => {
    await setup();

    button('تأیید نوبت').click();
    fixture.detectChanges();

    buttons()
      .filter((candidate) => candidate.textContent?.trim() === 'تأیید نوبت')
      .at(-1)!
      .click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/confirm')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success({}));
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success({ ...page, items: [{ ...booking, status: 'Confirmed' }] }));
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('نوبت تأیید شد.', { tone: 'success' });
  });

  it('offers no-show for a confirmed booking and posts it', async () => {
    await setup('Confirmed');

    button('ثبت عدم حضور').click();
    fixture.detectChanges();

    buttons()
      .filter((candidate) => candidate.textContent?.trim() === 'ثبت عدم حضور')
      .at(-1)!
      .click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/mark-no-show')
    );

    expect(request.request.body).toEqual({});
    request.flush(success({}));
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success({ ...page, items: [{ ...booking, status: 'NoShow' }] }));
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('عدم حضور خریدار ثبت شد.', { tone: 'success' });
  });

  it('cancels with an optional reason and refetches booking and history', async () => {
    await setup();

    button('لغو نوبت').click();
    fixture.detectChanges();

    const reason = fixture.nativeElement.querySelector('app-sheet textarea') as HTMLTextAreaElement;
    reason.value = 'بیمار شدم';
    reason.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    buttons()
      .filter((candidate) => candidate.textContent?.trim() === 'لغو نوبت')
      .at(-1)!
      .click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/cancel')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reason: 'بیمار شدم' });
    request.flush(success({ id: 7, status: 'Cancelled' }));
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success({ ...page, items: [{ ...booking, status: 'Cancelled' }] }));
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('نوبت لغو شد.', { tone: 'success' });
  });

  it('reschedules with a real availability slot and refetches', async () => {
    await setup();

    button('تغییر زمان نوبت').click();
    fixture.detectChanges();

    const date = zoneTodayIso(profile.timeZoneId);

    http
      .expectOne(
        (candidate) =>
          candidate.url.endsWith('/public/service-providers/karbon-demo/availability') &&
          candidate.params.get('serviceId') === '3' &&
          candidate.params.get('date') === date
      )
      .flush(
        success({
          providerSlug: 'karbon-demo',
          serviceId: 3,
          date,
          timeZoneId: 'Asia/Tehran',
          durationMinutes: 45,
          slotIntervalMinutes: 30,
          slots: [
            {
              startUtc: '2026-12-20T06:00:00',
              endUtc: '2026-12-20T06:45:00',
              startTime: '09:30:00',
              endTime: '10:15:00',
              startOffset: '+03:30',
              endOffset: '+03:30'
            }
          ]
        })
      );
    fixture.detectChanges();

    (fixture.nativeElement.querySelector('.pr-slot') as HTMLButtonElement).click();
    fixture.detectChanges();

    buttons()
      .find((candidate) => candidate.textContent?.trim() === 'ثبت زمان جدید')!
      .click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/reschedule')
    );

    expect(request.request.body).toEqual({
      date,
      startTime: '09:30',
      reason: null
    });
    request.flush(success({ id: 7, status: 'Confirmed' }));
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success({ ...page, items: [{ ...booking, status: 'Confirmed' }] }));
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('زمان نوبت تغییر کرد.', { tone: 'success' });
  });

  it('renders a changed-state conflict in Persian and reloads', async () => {
    await setup();

    button('تأیید نوبت').click();
    fixture.detectChanges();

    buttons()
      .filter((candidate) => candidate.textContent?.trim() === 'تأیید نوبت')
      .at(-1)!
      .click();
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/confirm'))
      .flush(
        { isSuccess: false, status: 'Conflict', message: 'This booking can no longer be confirmed.', errors: [] },
        { status: 409, statusText: 'Conflict' }
      );
    fixture.detectChanges();

    expect(text()).toContain('وضعیت این نوبت تغییر کرده است');

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ProviderBooking/GetProviderBookings'))
      .flush(success(page));
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/bookings/7/history'))
      .flush(success(history));
    fixture.detectChanges();
  });
});
