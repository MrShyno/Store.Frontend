import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { vi } from 'vitest';

import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { ProviderService } from '../../provider.models';
import { ServiceFormPage } from './service-form';

const service1: ProviderService = {
  id: 4,
  name: 'اصلاح ریش',
  description: null,
  durationMinutes: 30,
  minPrice: 200000,
  maxPrice: 300000,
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

describe('ServiceFormPage', () => {
  let fixture: ComponentFixture<ServiceFormPage>;
  let http: HttpTestingController;
  let snackbar: { show: ReturnType<typeof vi.fn> };
  let router: Router;

  async function setup(id: string | null = null): Promise<void> {
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ServiceFormPage],
      providers: [
        provideRouter([{ path: 'provider/services', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: { snapshot: { paramMap: convertToParamMap(id === null ? {} : { id }) } }
        },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fixture = TestBed.createComponent(ServiceFormPage);
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const findButton = (label: string): HTMLButtonElement =>
    buttons().find((button) => button.textContent?.trim() === label)!;

  function typeInto(index: number, value: string): void {
    const input = fixture.nativeElement.querySelectorAll('input')[index] as HTMLInputElement;

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('creates with normalized Persian digits and no conversion', async () => {
    await setup();

    typeInto(0, 'اصلاح ریش');
    typeInto(1, '۳۰');
    typeInto(2, '۲۰۰۰۰۰');
    typeInto(3, '۳۰۰۰۰۰');

    findButton('ساخت سرویس').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/Service/CreateService')
    );

    expect(request.request.body).toEqual({
      name: 'اصلاح ریش',
      description: null,
      durationMinutes: 30,
      minPrice: 200000,
      maxPrice: 300000,
      currency: 'IRT'
    });

    request.flush(success(service1));
    fixture.detectChanges();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/provider/services');
    expect(snackbar.show).toHaveBeenCalled();
  });

  it('blocks a maximum below the minimum without a request', async () => {
    await setup();

    typeInto(0, 'اصلاح ریش');
    typeInto(1, '30');
    typeInto(2, '300000');
    typeInto(3, '200000');

    findButton('ساخت سرویس').click();
    fixture.detectChanges();

    http.expectNone((candidate) => candidate.url.includes('CreateService'));
    expect(text()).toContain('حداکثر قیمت باید بزرگ‌تر یا مساوی حداقل قیمت باشد.');
  });

  it('blocks a duration outside 1–1440', async () => {
    await setup();

    typeInto(0, 'اصلاح ریش');
    typeInto(1, '0');
    typeInto(2, '1');
    typeInto(3, '2');

    findButton('ساخت سرویس').click();
    fixture.detectChanges();

    http.expectNone((candidate) => candidate.url.includes('CreateService'));
    expect(text()).toContain('مدت سرویس باید بین ۱ تا ۱۴۴۰ دقیقه باشد.');
  });

  it('loads an owned service for edit and saves with PUT on its id', async () => {
    await setup('4');

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/Service/GetServiceById/4'))
      .flush(success(service1));
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelectorAll('input')[0] as HTMLInputElement).value).toBe(
      'اصلاح ریش'
    );

    findButton('ذخیرهٔ تغییرات').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/Service/UpdateService/4')
    );

    expect(request.request.method).toBe('PUT');
    expect(request.request.body.minPrice).toBe(200000);
    request.flush(success(service1));
  });

  it('shows the error state for an unknown id', async () => {
    await setup('abc');

    expect(text()).toContain('شناسهٔ سرویس معتبر نیست.');
  });
});
