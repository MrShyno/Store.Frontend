import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { buildGridifyParams } from '../../shared/utils/query-params';
import { ProviderService } from './provider.models';
import { ProviderServicesApi } from './provider-services.api';

const service1: ProviderService = {
  id: 1,
  name: 'کوتاهی مو',
  description: null,
  durationMinutes: 45,
  minPrice: 350000,
  maxPrice: 550000,
  currency: 'IRT',
  isActive: true,
  createdAt: '2026-12-10T09:00:00'
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('ProviderServicesApi', () => {
  let service: ProviderServicesApi;
  let http: HttpTestingController;

  const BASE = '/admin/Service';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [ProviderServicesApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(ProviderServicesApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends the Gridify filter, order, page and size and unwraps the page', () => {
    let rowCount = 0;

    const params = buildGridifyParams({
      filters: [{ field: 'Name', value: 'مو', operator: '=*' }],
      sort: [{ field: 'createdAt', direction: 'desc' }],
      page: 2,
      pageSize: 10
    });

    service.getAll(params).subscribe((page) => (rowCount = page.rowCount));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/GetAllServices`)
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('filter')).toBe('Name=*مو');
    expect(request.request.params.get('orderBy')).toBe('createdAt desc');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('10');
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(success({ items: [service1], page: 2, pageSize: 10, rowCount: 11, totalPages: 2 }));

    expect(rowCount).toBe(11);
  });

  it('reads one owned service by route id', () => {
    let duration = 0;

    service.getById(4).subscribe((value) => (duration = value.durationMinutes));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/GetServiceById/4`)
    );

    expect(request.request.method).toBe('GET');
    request.flush(success(service1));

    expect(duration).toBe(45);
  });

  it('posts the exact create body with a null description', () => {
    service
      .create({
        name: 'اصلاح ریش',
        description: null,
        durationMinutes: 30,
        minPrice: 200000,
        maxPrice: 300000,
        currency: 'IRT'
      })
      .subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/CreateService`));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      name: 'اصلاح ریش',
      description: null,
      durationMinutes: 30,
      minPrice: 200000,
      maxPrice: 300000,
      currency: 'IRT'
    });
    request.flush(success(service1));
  });

  it('puts the update body on the route id', () => {
    service
      .update(4, {
        name: 'اصلاح ریش و سبیل',
        description: 'با اصلاح خط',
        durationMinutes: 35,
        minPrice: 220000,
        maxPrice: 320000,
        currency: 'IRR'
      })
      .subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/UpdateService/4`)
    );

    expect(request.request.method).toBe('PUT');
    expect(request.request.body.name).toBe('اصلاح ریش و سبیل');
    expect(request.request.body.currency).toBe('IRR');
    request.flush(success(service1));
  });

  it('binds { serviceId } on activate and deactivate', () => {
    service.activate(4).subscribe();
    service.deactivate(4).subscribe();

    const activate = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/ActivateServiceById`)
    );
    const deactivate = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/DeactivateServiceById`)
    );

    expect(activate.request.method).toBe('POST');
    expect(activate.request.body).toEqual({ serviceId: 4 });
    expect(deactivate.request.body).toEqual({ serviceId: 4 });
    expect(deactivate.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    activate.flush(success(service1));
    deactivate.flush(success({ ...service1, isActive: false }));
  });
});
