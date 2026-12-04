import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { API_CONFIG, assertApiConfigured } from './api.config';
import { environment } from '../../../environments/environment';
import { HttpService } from '../api/http.service';

describe('API_CONFIG (single source)', () => {
  it('derives the base URL from the environment origin only', () => {
    expect(API_CONFIG.baseUrl).toBe(environment.apiOrigin.replace(/\/+$/, ''));
  });

  it('derives the API URL from the origin and prefix, without a second literal', () => {
    expect(API_CONFIG.apiUrl).toBe(`${API_CONFIG.baseUrl}${environment.apiPrefix}`);
    expect(API_CONFIG.apiUrl).not.toContain('//api');
    expect(API_CONFIG.apiUrl).not.toContain('server.com');
  });

  it('is configured in the development environment', () => {
    expect(environment.production).toBe(false);
    expect(() => assertApiConfigured()).not.toThrow();
  });

  it('keeps withCredentials on all four verbs and sends no Authorization header', () => {
    // Cookie-only auth (ADR-1): a dropped withCredentials or an added Bearer
    // header breaks every authenticated request silently.
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    const service = TestBed.inject(HttpService);
    const httpMock = TestBed.inject(HttpTestingController);

    service.get('probe-get').subscribe();
    service.post('probe-post', {}).subscribe();
    service.put('probe-put', {}).subscribe();
    service.delete('probe-delete').subscribe();

    const expected: Array<[endpoint: string, method: string]> = [
      ['probe-get', 'GET'],
      ['probe-post', 'POST'],
      ['probe-put', 'PUT'],
      ['probe-delete', 'DELETE']
    ];

    for (const [endpoint, method] of expected) {
      const request = httpMock.expectOne(`${API_CONFIG.apiUrl}/${endpoint}`);

      expect(request.request.method).toBe(method);
      expect(request.request.withCredentials).toBe(true);
      expect(request.request.headers.has('Authorization')).toBe(false);

      request.flush({ isSuccess: true });
    }

    httpMock.verify();
  });
});
