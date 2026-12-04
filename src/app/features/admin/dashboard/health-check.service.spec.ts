import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { HealthCheckService } from './health-check.service';
import { API_CONFIG } from '../../../core/config/api.config';

describe('HealthCheckService', () => {
  let service: HealthCheckService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(HealthCheckService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('reads the health UI endpoint from the API host', () => {
    let received: unknown;

    service.getHealthChecks().subscribe(data => (received = data));

    const request = httpMock.expectOne(
      `${API_CONFIG.baseUrl}/health-ui-api`
    );

    expect(request.request.method).toBe('GET');

    request.flush([]);
    expect(received).toEqual([]);
  });
});
