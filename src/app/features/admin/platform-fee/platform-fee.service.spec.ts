import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { PlatformBookingFeeService } from './platform-fee.service';

describe('PlatformBookingFeeService', () => {
  let service: PlatformBookingFeeService;
  let http: HttpTestingController;

  const URL = '/api/v1/admin/platform-booking-fee';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PlatformBookingFeeService, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(PlatformBookingFeeService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the fee from the controller route', () => {
    let body: unknown;

    service.get().subscribe((response) => (body = response));

    const request = http.expectOne((candidate) => candidate.url.endsWith(URL));

    expect(request.request.method).toBe('GET');

    request.flush({ isSuccess: true, data: { amount: 1000, currency: 'IRR', updatedAt: null } });

    expect(body).toEqual({
      isSuccess: true,
      data: { amount: 1000, currency: 'IRR', updatedAt: null }
    });
  });

  it('writes exactly { amount, currency } to the same route', () => {
    service.update({ amount: 120000, currency: 'IRT' }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(URL));

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ amount: 120000, currency: 'IRT' });

    request.flush({ isSuccess: true, data: { amount: 120000, currency: 'IRT', updatedAt: null } });
  });
});
