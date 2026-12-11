import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { AreaAccessService } from './area-access.service';
import { AuthenticateService } from './auth-session.service';
import { API_CONFIG } from '../config/api.config';
import { SILENT_HTTP_ERRORS } from '../api/http-context';
import { ServiceProviderProfileDTO } from './area-access.models';

const PROFILE_URL = `${API_CONFIG.apiUrl}/admin/ServiceProvider/GetMyProfile`;
const USER_URL = `${API_CONFIG.apiUrl}/admin/Users/GetUserWithRolePermissions`;
const LOGOUT_URL = `${API_CONFIG.apiUrl}/admin/Authentication/Logout`;

const profile: ServiceProviderProfileDTO = {
  id: 5,
  userId: 7,
  slug: 'sara',
  timeZoneId: 'Asia/Tehran',
  isActive: false,
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 1440,
    reschedulingCutoffMinutes: 720,
    requiresProviderConfirmation: false
  },
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: null
};

const envelope = (data: unknown) => ({
  data,
  isSuccess: true,
  status: 'Success',
  message: '',
  errors: []
});

const userEnvelope = {
  data: {
    id: 7,
    firstName: 'سارا',
    lastName: 'احمدی',
    phone: '09121234567',
    email: 'sara@example.com',
    nationalCode: '0012345678',
    createdAt: '2026-01-01T00:00:00Z',
    roles: [],
    permissions: []
  },
  isSuccess: true,
  status: 'Success',
  message: '',
  errors: []
};

describe('AreaAccessService (§25.4a, §32.3 #11)', () => {
  let service: AreaAccessService;
  let auth: AuthenticateService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });

    service = TestBed.inject(AreaAccessService);
    auth = TestBed.inject(AuthenticateService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('allows the provider area on 200, including an inactive profile', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));

    await expect(state).resolves.toBe('provider');
    expect(service.hasProviderProfile()).toBe(true);
    expect(service.providerProfileState()).toBe('provider');
    expect(service.providerProfile()?.slug).toBe('sara');
  });

  it('marks a 404 as customer-only, not an error, and keeps the request silent', async () => {
    const state = firstValueFrom(service.ensureLoaded());
    const request = httpMock.expectOne(PROFILE_URL);

    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(
      {
        data: null,
        isSuccess: false,
        status: 'NotFound',
        message: 'Service provider profile not found.',
        errors: []
      },
      { status: 404, statusText: 'Not Found' }
    );

    await expect(state).resolves.toBe('customer-only');
    expect(service.hasProviderProfile()).toBe(false);
    expect(service.providerProfile()).toBeNull();
  });

  it('treats a 200 without a profile as customer-only', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(null));

    await expect(state).resolves.toBe('customer-only');
  });

  it('reports 403 as forbidden', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(
      { data: null, isSuccess: false, status: 'Forbidden', message: '', errors: [] },
      { status: 403, statusText: 'Forbidden' }
    );

    await expect(state).resolves.toBe('forbidden');
    expect(service.hasProviderProfile()).toBe(false);
  });

  it('reports a network failure as retryable and re-probes only when asked', async () => {
    const failed = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).error(new ProgressEvent('error'));

    await expect(failed).resolves.toBe('error');
    expect(service.providerProfileState()).toBe('error');

    await expect(firstValueFrom(service.ensureLoaded())).resolves.toBe('error');
    httpMock.expectNone(PROFILE_URL);

    const retried = firstValueFrom(service.ensureLoaded(true));

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));

    await expect(retried).resolves.toBe('provider');
  });

  it('shares one request between concurrent callers', async () => {
    const first = firstValueFrom(service.ensureLoaded());
    const second = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));

    await expect(Promise.all([first, second])).resolves.toEqual(['provider', 'provider']);
  });

  it('does not probe again once the answer is cached', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));
    await state;

    await expect(firstValueFrom(service.ensureLoaded())).resolves.toBe('provider');
    await expect(firstValueFrom(service.ensureLoaded(true))).resolves.toBe('provider');
    httpMock.expectNone(PROFILE_URL);
  });

  it('invalidate() forgets the cached answer', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));
    await state;

    service.invalidate();

    expect(service.providerProfileState()).toBe('unknown');
    expect(service.providerProfile()).toBeNull();

    const again = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));

    await expect(again).resolves.toBe('provider');
  });

  it('clears the cache when the session ends', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));
    await state;

    auth.logout().subscribe();
    httpMock.expectOne(LOGOUT_URL).flush({ isSuccess: true });

    expect(service.providerProfileState()).toBe('unknown');
    expect(service.hasProviderProfile()).toBe(false);
  });

  it('clears the cache when a new session starts', async () => {
    const state = firstValueFrom(service.ensureLoaded());

    httpMock.expectOne(PROFILE_URL).flush(envelope(profile));
    await state;

    auth.fetchUserWithRolePermissions().subscribe();
    httpMock.expectOne(USER_URL).flush(userEnvelope);

    expect(service.providerProfileState()).toBe('unknown');
  });
});
