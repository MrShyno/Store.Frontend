import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { authenticateInterceptor } from './authenticate.interceptor';
import { TokenStorageService } from '../auth/token-storage.service';
import { API_CONFIG } from '../config/api.config';

const apiUrl = API_CONFIG.apiUrl;
const protectedUrl = `${apiUrl}/admin/Users/GetAllUsers`;
const refreshUrl = `${apiUrl}/admin/Authentication/RefreshToken`;
const logoutUrl = `${apiUrl}/admin/Authentication/Logout`;

describe('authenticateInterceptor (characterization)', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let router: Router;
  let tokenStorage: TokenStorageService;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authenticateInterceptor])),
        provideHttpClientTesting(),
        provideRouter([])
      ]
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    tokenStorage = TestBed.inject(TokenStorageService);

    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('passes successful responses through untouched', () => {
    let received: unknown;

    http.get(protectedUrl).subscribe(response => (received = response));

    httpMock.expectOne(protectedUrl).flush({ data: 'ok' });

    expect(received).toEqual({ data: 'ok' });
    httpMock.expectNone(refreshUrl);
  });

  it('does not attempt a refresh for non-401 failures', () => {
    let status = 0;

    http.get(protectedUrl).subscribe({
      error: (error: { status: number }) => (status = error.status)
    });

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'server error' }, { status: 500, statusText: 'Server Error' });

    expect(status).toBe(500);
    httpMock.expectNone(refreshUrl);
  });

  it('refreshes once and retries the original request after a 401', () => {
    let received: unknown;

    http.get(protectedUrl).subscribe(response => (received = response));

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    const refresh = httpMock.expectOne(refreshUrl);
    expect(refresh.request.method).toBe('POST');
    expect(refresh.request.withCredentials).toBe(true);
    refresh.flush({ isSuccess: true });

    httpMock.expectOne(protectedUrl).flush({ data: 'after-refresh' });

    expect(received).toEqual({ data: 'after-refresh' });
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('shares one refresh across three concurrent 401s', () => {
    const received: string[] = [];

    http.get(protectedUrl).subscribe(() => received.push('a'));
    http.get(protectedUrl).subscribe(() => received.push('b'));
    http.get(protectedUrl).subscribe(() => received.push('c'));

    const initial = httpMock.match(protectedUrl);
    expect(initial.length).toBe(3);
    for (const request of initial) {
      request.flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });
    }

    const refreshes = httpMock.match(refreshUrl);
    expect(refreshes.length).toBe(1);
    refreshes[0].flush({ isSuccess: true });

    const retried = httpMock.match(protectedUrl);
    expect(retried.length).toBe(3);
    for (const request of retried) {
      request.flush({ data: 'ok' });
    }

    expect(received.sort()).toEqual(['a', 'b', 'c']);
  });

  it('does not refresh a second time when the retried request is also 401', () => {
    let status = 0;

    http.get(protectedUrl).subscribe({
      error: (error: { status: number }) => (status = error.status)
    });

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    httpMock.expectOne(refreshUrl).flush({ isSuccess: true });

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'still expired' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    httpMock.expectNone(refreshUrl);
  });

  it('clears tokens, sends one logout and redirects to login when the refresh fails', () => {
    let propagatedStatus = 0;

    tokenStorage.setTokens('expired-access', 'invalid-refresh');

    http.get(protectedUrl).subscribe({
      error: (error: { status: number }) => (propagatedStatus = error.status)
    });

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    httpMock
      .expectOne(refreshUrl)
      .flush({ message: 'invalid refresh' }, { status: 401, statusText: 'Unauthorized' });

    const logout = httpMock.expectOne(logoutUrl);
    expect(logout.request.method).toBe('POST');
    logout.flush({ isSuccess: true });

    expect(propagatedStatus).toBe(401);
    expect(tokenStorage.hasTokens()).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
    // The failed request is not retried after a failed refresh.
    httpMock.expectNone(protectedUrl);
  });

  it('clears the session and redirects once when the refresh fails while offline', () => {
    let propagatedStatus = -1;

    tokenStorage.setTokens('expired-access', 'expired-refresh');

    http.get(protectedUrl).subscribe({
      error: (error: { status: number }) => (propagatedStatus = error.status)
    });

    httpMock
      .expectOne(protectedUrl)
      .flush({ message: 'expired' }, { status: 401, statusText: 'Unauthorized' });

    // Network failure: no status code and no renewed cookies from the backend.
    httpMock.expectOne(refreshUrl).error(new ProgressEvent('error'));

    const logout = httpMock.expectOne(logoutUrl);
    expect(logout.request.method).toBe('POST');
    // Logout cannot reach the server either, but the client session still ends.
    logout.error(new ProgressEvent('error'));

    expect(propagatedStatus).toBe(0);
    expect(tokenStorage.hasTokens()).toBe(false);
    expect(router.navigate).toHaveBeenCalledTimes(1);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
    // No retry, no second refresh, no second logout.
    httpMock.expectNone(protectedUrl);
    httpMock.expectNone(refreshUrl);
    httpMock.expectNone(logoutUrl);
  });

  it('never intercepts the refresh request itself', () => {
    let received: unknown;

    http.post(refreshUrl, {}).subscribe(response => (received = response));

    httpMock.expectOne(refreshUrl).flush({ isSuccess: true });

    expect(received).toEqual({ isSuccess: true });
    httpMock.expectNone(refreshUrl);
  });

  it('does not refresh when a logout request itself returns 401', () => {
    let status = 0;

    http.post(logoutUrl, {}).subscribe({
      error: (error: { status: number }) => (status = error.status)
    });

    httpMock
      .expectOne(logoutUrl)
      .flush({ message: 'no session' }, { status: 401, statusText: 'Unauthorized' });

    expect(status).toBe(401);
    httpMock.expectNone(refreshUrl);
  });
});
