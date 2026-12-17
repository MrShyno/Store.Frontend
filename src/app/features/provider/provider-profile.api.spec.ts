import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { ProviderProfileApi } from './provider-profile.api';
import { ProviderBookingPolicy, ProviderProfile } from './provider.models';

const policy: ProviderBookingPolicy = {
  slotIntervalMinutes: 30,
  minimumNoticeMinutes: 60,
  maximumAdvanceBookingDays: 30,
  cancellationCutoffMinutes: 120,
  reschedulingCutoffMinutes: 120,
  requiresProviderConfirmation: false
};

const profile: ProviderProfile = {
  id: 1,
  userId: 1,
  slug: 'karbon-demo',
  timeZoneId: 'Asia/Tehran',
  isActive: true,
  bookingPolicy: policy,
  createdAt: '2026-12-11T10:00:00',
  updatedAt: null
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('ProviderProfileApi', () => {
  let service: ProviderProfileApi;
  let http: HttpTestingController;

  const BASE = '/admin/ServiceProvider';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProviderProfileApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(ProviderProfileApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the owned profile and unwraps the envelope', () => {
    let result: ProviderProfile | null = null;

    service.getMyProfile().subscribe((value) => (result = value));

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/GetMyProfile`));

    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);
    request.flush(success(profile));

    expect(result!.slug).toBe('karbon-demo');
    expect(result!.bookingPolicy.slotIntervalMinutes).toBe(30);
  });

  it('posts only slug, time zone and an optional policy on create', () => {
    service.createProfile({ slug: 'new-shop', timeZoneId: 'Asia/Tehran' }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/CreateProfile`));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ slug: 'new-shop', timeZoneId: 'Asia/Tehran' });
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);
    request.flush(success({ ...profile, slug: 'new-shop', isActive: false }));
  });

  it('sends slug, time zone and the whole policy on create when given', () => {
    service
      .createProfile({ slug: 'new-shop', timeZoneId: 'Asia/Tehran', bookingPolicy: policy })
      .subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/CreateProfile`));

    expect(request.request.body.bookingPolicy).toEqual(policy);
    request.flush(success(profile));
  });

  it('puts time zone and policy on update', () => {
    service.updateProfile({ timeZoneId: 'Europe/Berlin', bookingPolicy: policy }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/UpdateProfile`));

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ timeZoneId: 'Europe/Berlin', bookingPolicy: policy });
    request.flush(success({ ...profile, timeZoneId: 'Europe/Berlin' }));
  });

  it('activates and deactivates with a silent null body', () => {
    service.activate().subscribe();
    service.deactivate().subscribe();

    const activate = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/ActivateProfile`));
    const deactivate = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/DeactivateProfile`)
    );

    expect(activate.request.method).toBe('POST');
    expect(activate.request.body).toBeNull();
    expect(deactivate.request.method).toBe('POST');
    expect(deactivate.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    activate.flush(success(profile));
    deactivate.flush(success({ ...profile, isActive: false }));
  });

  it('puts the new slug as the only body field', () => {
    service.changeSlug('karbon-shop').subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/ChangeSlug`));

    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ slug: 'karbon-shop' });
    request.flush(success({ ...profile, slug: 'karbon-shop' }));
  });
});
