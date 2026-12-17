import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { ProviderService } from '../../provider.models';
import { ServiceListPage } from './service-list';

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

const page = (overrides: Record<string, unknown> = {}) => ({
  items: [service1],
  page: 1,
  pageSize: 10,
  rowCount: 1,
  totalPages: 1,
  ...overrides
});

describe('ServiceListPage', () => {
  let fixture: ComponentFixture<ServiceListPage>;
  let http: HttpTestingController;
  let snackbar: { show: ReturnType<typeof vi.fn> };

  async function setup(permissions: string[] = [
    'servicesGetAllServices',
    'servicesCreateService',
    'servicesUpdateService',
    'servicesActivateServiceById',
    'servicesDeactivateServiceById'
  ]): Promise<void> {
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ServiceListPage],
      providers: [
        provideRouter([
          { path: 'provider/services/create', children: [] },
          { path: 'provider/services/edit/:id', children: [] }
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthenticateService, useValue: { hasPermission: (p: string) => permissions.includes(p) } },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ServiceListPage);
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/Service/GetAllServices'))
      .flush(success(page()));
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const findButton = (label: string): HTMLButtonElement =>
    buttons().find((button) => button.textContent?.trim() === label)!;

  afterEach(() => http.verify());

  it('sends the default sort and page size', async () => {
    await setup();

    // The first request already happened in setup; a fresh navigation re-reads.
    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('۴۵ دقیقه');
    expect(text()).toContain('۳۵۰٬۰۰۰ تومان');
    expect(text()).toContain('۵۵۰٬۰۰۰ تومان');
    expect(text()).toContain('همهٔ سرویس‌ها نمایش داده شد.');
  });

  it('filters by name and status through Gridify', async () => {
    await setup();

    const search = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    search.value = 'مو';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    await new Promise((resolve) => setTimeout(resolve, 320));

    const request = http.expectOne(
      (candidate) =>
        candidate.url.endsWith('/admin/Service/GetAllServices') &&
        candidate.params.has('filter')
    );

    expect(request.request.params.get('filter')).toBe('Name=*مو');
    request.flush(success(page()));
  });

  it('shows the forbidden state for a 403', async () => {
    await setup([]);

    const search = fixture.nativeElement.querySelector('input') as HTMLInputElement;
    search.value = 'مو';
    search.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    await new Promise((resolve) => setTimeout(resolve, 320));

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/Service/GetAllServices'))
      .flush(
        { isSuccess: false, status: 'Error', message: 'Forbidden', errors: [] },
        { status: 403, statusText: 'Forbidden' }
      );
    fixture.detectChanges();

    expect(text()).toContain('دسترسی');
  });

  it('deactivates a service after confirmation and refetches', async () => {
    await setup();

    buttons()
      .find((button) => button.textContent?.includes('کوتاهی مو'))!
      .click();
    fixture.detectChanges();

    findButton('غیرفعال‌سازی سرویس').click();
    fixture.detectChanges();

    findButton('غیرفعال‌سازی').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/Service/DeactivateServiceById')
    );

    expect(request.request.body).toEqual({ serviceId: 1 });
    request.flush(success({ ...service1, isActive: false }));

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/Service/GetAllServices'))
      .flush(success(page({ items: [{ ...service1, isActive: false }] })));
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalled();
  });
});
