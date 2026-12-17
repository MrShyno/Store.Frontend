import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../../core/api/http-context';
import { CustomerBookingsApi } from './customer-bookings.api';
import { CustomerBooking } from './customer-bookings.models';

const booking: CustomerBooking = {
  bookingId: 1,
  startAtUtc: '2026-12-14T05:30:00',
  endAtUtc: '2026-12-14T06:15:00',
  bookingStatus: 'AwaitingPayment',
  createdAt: '2026-12-11T12:07:21.7038694',
  providerName: 'Admin User',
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

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('CustomerBookingsApi', () => {
  let service: CustomerBookingsApi;
  let http: HttpTestingController;

  const BASE = '/customer/bookings';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CustomerBookingsApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(CustomerBookingsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only the query parameters it was given and unwraps the page', () => {
    let items: readonly CustomerBooking[] = [];

    service
      .getBookings({ upcoming: true, page: 2, pageSize: 20, sortDirection: 'desc' })
      .subscribe((page) => (items = page.items));

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('upcoming')).toBe('true');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.params.get('sortDirection')).toBe('desc');
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('paymentStatus')).toBe(false);
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(
      success({ items: [booking], page: 2, pageSize: 20, rowCount: 21, totalPages: 2 })
    );

    expect(items.length).toBe(1);
    expect(items[0].serviceName).toBe('کوتاهی مو');
  });

  it('passes status and paymentStatus verbatim when they are set', () => {
    service
      .getBookings({ status: 'Confirmed', paymentStatus: 'RequiresReconciliation' })
      .subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.params.get('status')).toBe('Confirmed');
    expect(request.request.params.get('paymentStatus')).toBe('RequiresReconciliation');

    request.flush(success({ items: [], page: 1, pageSize: 20, rowCount: 0, totalPages: 0 }));
  });

  it('reads one booking history', () => {
    service.getHistory(7).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/7/history`));

    expect(request.request.method).toBe('GET');
    request.flush(success([]));
  });

  it('posts the cancel reason as the only body field', () => {
    service.cancel(7, { reason: 'تغییر برنامه' }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/7/cancel`));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reason: 'تغییر برنامه' });
    request.flush(success({ id: 7, status: 'Cancelled' }));
  });

  it('posts a null reason when the customer leaves it empty', () => {
    service.cancel(7, { reason: null }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/7/cancel`));

    expect(request.request.body).toEqual({ reason: null });
    request.flush(success({ id: 7, status: 'Cancelled' }));
  });

  it('posts exactly date, startTime and reason for a reschedule', () => {
    service
      .reschedule(7, { date: '2026-12-20', startTime: '10:30', reason: null })
      .subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/7/reschedule`));

    expect(request.request.body).toEqual({
      date: '2026-12-20',
      startTime: '10:30',
      reason: null
    });
    request.flush(success({ id: 7, status: 'Confirmed', providerSlug: 'karbon-demo' }));
  });

  it('reads the latest payment attempt of a booking', () => {
    service.getPayment(7).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/7/payment`));

    expect(request.request.method).toBe('GET');
    request.flush(success({ bookingId: 7, isPaid: false, requiresReconciliation: false }));
  });

  it('retries a payment with an empty body and reads the redirect', () => {
    let redirectUrl = '';

    service
      .retryPayment(7)
      .subscribe((redirect) => (redirectUrl = redirect.redirectUrl));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/7/payment/retry`)
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeNull();
    request.flush(
      success({
        bookingId: 7,
        paymentId: 9,
        publicReference: 'ref-2',
        amount: 1000,
        currency: 'IRR',
        paymentStatus: 'Initiated',
        bookingStatus: 'AwaitingPayment',
        expiresAt: '2026-12-11T12:30:00',
        redirectUrl: 'https://gateway.example/pay/new'
      })
    );

    expect(redirectUrl).toBe('https://gateway.example/pay/new');
  });
});
