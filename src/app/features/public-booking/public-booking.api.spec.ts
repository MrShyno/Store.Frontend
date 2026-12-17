import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { ApiEnvelopeError, PublicBookingApi } from './public-booking.api';

describe('PublicBookingApi', () => {
  let service: PublicBookingApi;
  let http: HttpTestingController;

  const PROVIDER_PATH = '/public/service-providers/dr-ahmad';
  const AVAILABILITY_PATH = '/public/service-providers/dr-ahmad/availability';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [PublicBookingApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(PublicBookingApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the provider projection from the public route', () => {
    let data: unknown;

    service.getProviderBySlug('dr-ahmad').subscribe((value) => (data = value));

    const request = http.expectOne((candidate) => candidate.url.endsWith(PROVIDER_PATH));

    expect(request.request.method).toBe('GET');
    // The page renders its own states; the global toast must stay silent.
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush({
      isSuccess: true,
      status: 'Success',
      message: 'Provider retrieved.',
      errors: [],
      data: {
        slug: 'dr-ahmad',
        providerName: 'دکتر احمدی',
        timeZoneId: 'Iran Standard Time',
        bookingPolicy: {
          slotIntervalMinutes: 30,
          minimumNoticeMinutes: 60,
          maximumAdvanceBookingDays: 30,
          cancellationCutoffMinutes: 120,
          reschedulingCutoffMinutes: 120,
          requiresProviderConfirmation: true
        }
      }
    });

    expect(data).toMatchObject({ slug: 'dr-ahmad', providerName: 'دکتر احمدی' });
  });

  it('reads the public service list and unwraps the envelope once', () => {
    let data: unknown;

    service.getProviderServices('dr-ahmad').subscribe((value) => (data = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${PROVIDER_PATH}/services`)
    );

    request.flush({
      isSuccess: true,
      status: 'Success',
      message: 'Services retrieved.',
      errors: [],
      data: [
        {
          id: 1,
          name: 'مشاوره',
          description: null,
          durationMinutes: 30,
          minPrice: 250000,
          maxPrice: 500000,
          currency: 'IRR'
        }
      ]
    });

    expect(data).toEqual([
      {
        id: 1,
        name: 'مشاوره',
        description: null,
        durationMinutes: 30,
        minPrice: 250000,
        maxPrice: 500000,
        currency: 'IRR'
      }
    ]);
  });

  it('sends serviceId and the exact DateOnly value as query params', () => {
    let data: unknown;

    service.getAvailability('dr-ahmad', 42, '2026-12-11').subscribe((value) => (data = value));

    const request = http.expectOne((candidate) => candidate.url.endsWith(AVAILABILITY_PATH));

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('serviceId')).toBe('42');
    expect(request.request.params.get('date')).toBe('2026-12-11');

    request.flush({
      isSuccess: true,
      status: 'Success',
      message: 'Availability retrieved.',
      errors: [],
      data: {
        providerSlug: 'dr-ahmad',
        serviceId: 42,
        date: '2026-12-11',
        timeZoneId: 'Iran Standard Time',
        durationMinutes: 30,
        slotIntervalMinutes: 30,
        slots: [
          {
            startUtc: '2026-12-11T06:00:00Z',
            endUtc: '2026-12-11T06:30:00Z',
            startTime: '09:30:00',
            endTime: '10:00:00',
            startOffset: '03:30:00',
            endOffset: '03:30:00'
          }
        ]
      }
    });

    expect(data).toMatchObject({ date: '2026-12-11', serviceId: 42 });
  });

  it('passes an HTTP 404 through so the screen can show its not-found state', () => {
    let status: number | null = null;

    service.getProviderBySlug('missing').subscribe({
      error: (error: unknown) => {
        status = (error as { status?: number }).status ?? null;
      }
    });

    const request = http.expectOne((candidate) => candidate.url.endsWith('/missing'));

    request.flush(
      { isSuccess: false, status: 'NotFound', message: 'Provider not found.', errors: [] },
      { status: 404, statusText: 'Not Found' }
    );

    expect(status).toBe(404);
  });

  it('turns a 200 envelope failure into an ApiEnvelopeError with its status', () => {
    let failure: ApiEnvelopeError | null = null;

    service.getProviderBySlug('dr-ahmad').subscribe({
      error: (error: unknown) => {
        failure = error as ApiEnvelopeError;
      }
    });

    http
      .expectOne((candidate) => candidate.url.endsWith(PROVIDER_PATH))
      .flush({
        isSuccess: false,
        status: 'NotFound',
        message: 'Provider not found.',
        errors: [],
        data: null
      });

    expect(failure).toBeInstanceOf(ApiEnvelopeError);
    expect(failure!.status).toBe(404);
  });

  it('rejects a success envelope that carries no data', () => {
    let failure: ApiEnvelopeError | null = null;

    service.getProviderServices('dr-ahmad').subscribe({
      error: (error: unknown) => {
        failure = error as ApiEnvelopeError;
      }
    });

    http
      .expectOne((candidate) => candidate.url.endsWith(`${PROVIDER_PATH}/services`))
      .flush({ isSuccess: true, status: 'Success', message: '', errors: [], data: null });

    expect(failure).toBeInstanceOf(ApiEnvelopeError);
  });
});
