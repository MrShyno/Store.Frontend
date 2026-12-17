import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { ProviderBookingsApi } from './provider-bookings.api';

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('ProviderBookingsApi', () => {
  let service: ProviderBookingsApi;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProviderBookingsApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(ProviderBookingsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('cancels an owned booking with the optional reason', () => {
    service.cancel(7, 'بیمار شدم').subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/cancel')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ reason: 'بیمار شدم' });
    request.flush(success({ id: 7, status: 'Cancelled' }));
  });

  it('sends a null cancel reason when none is given', () => {
    service.cancel(7, null).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/cancel')
    );

    expect(request.request.body).toEqual({ reason: null });
    request.flush(success({ id: 7, status: 'Cancelled' }));
  });

  it('reschedules with exactly date, startTime and reason', () => {
    service
      .reschedule(7, { date: '2026-12-20', startTime: '09:30', reason: null })
      .subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/bookings/7/reschedule')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      date: '2026-12-20',
      startTime: '09:30',
      reason: null
    });
    request.flush(success({ id: 7, status: 'Confirmed' }));
  });
});
