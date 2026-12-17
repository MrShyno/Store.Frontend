import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AreaAccessService } from '../../../core/auth/area-access.service';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { OnboardingPage } from './onboarding';

const created = {
  id: 3,
  userId: 9,
  slug: 'new-shop',
  timeZoneId: 'Asia/Tehran',
  isActive: false,
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: false
  },
  createdAt: '2026-12-11T12:00:00',
  updatedAt: null
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('OnboardingPage', () => {
  let fixture: ComponentFixture<OnboardingPage>;
  let http: HttpTestingController;
  let access: { invalidate: ReturnType<typeof vi.fn>; ensureLoaded: ReturnType<typeof vi.fn> };
  let snackbar: { show: ReturnType<typeof vi.fn> };
  let router: Router;

  beforeEach(async () => {
    access = { invalidate: vi.fn(), ensureLoaded: vi.fn(() => of('provider')) };
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [OnboardingPage],
      providers: [
        provideRouter([
          { path: 'provider/profile', children: [] },
          { path: 'customer/bookings', children: [] }
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AreaAccessService, useValue: access },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);

    fixture = TestBed.createComponent(OnboardingPage);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const findButton = (label: string): HTMLButtonElement =>
    buttons().find((button) => button.textContent?.trim() === label)!;

  function openForm(): void {
    findButton('شروع').click();
    fixture.detectChanges();
  }

  function typeInto(index: number, value: string): void {
    const input = fixture.nativeElement.querySelectorAll('input')[index] as HTMLInputElement;

    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  it('opens on the intro and reveals the form after «شروع»', () => {
    expect(text()).toContain('ارائه‌دهنده شوید');
    expect(fixture.nativeElement.querySelectorAll('input').length).toBe(0);

    openForm();

    expect(fixture.nativeElement.querySelectorAll('input').length).toBe(2);
  });

  it('refuses an empty form without a request', () => {
    openForm();

    findButton('ساخت پروفایل').click();
    fixture.detectChanges();

    http.expectNone((candidate) => candidate.url.includes('CreateProfile'));
    expect(text()).toContain('نشانی عمومی را وارد کنید.');
  });

  it('normalizes Persian digits and creates with the Latin slug and zone', () => {
    openForm();
    typeInto(0, '  shop-۱۲۳ ');
    typeInto(1, 'Asia/Tehran');

    findButton('ساخت پروفایل').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/CreateProfile')
    );

    expect(request.request.body).toEqual({ slug: 'shop-123', timeZoneId: 'Asia/Tehran' });

    request.flush(success({ ...created, slug: 'shop-123' }), {});
  });

  it('uses the advanced policy only when the section is open', () => {
    openForm();
    typeInto(0, 'new-shop');
    typeInto(1, 'Asia/Tehran');
    findButton('باز کردن').click();
    fixture.detectChanges();

    const numeric = fixture.nativeElement.querySelectorAll('input');
    const firstPolicy = numeric[2] as HTMLInputElement;
    firstPolicy.value = '۱۵';
    firstPolicy.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    findButton('ساخت پروفایل').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/CreateProfile')
    );

    expect((request.request.body.bookingPolicy as { slotIntervalMinutes: number }).slotIntervalMinutes).toBe(15);
    request.flush(success(created));
  });

  it('shows a taken slug inline and keeps the form', () => {
    openForm();
    typeInto(0, 'karbon-demo');
    typeInto(1, 'Asia/Tehran');
    findButton('ساخت پروفایل').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/CreateProfile')
    );

    request.flush(
      { isSuccess: false, status: 'Error', message: 'This booking slug is already taken.', errors: [] },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(text()).toContain('این نشانی عمومی قبلاً استفاده شده است.');
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('invalidates the probe, toasts and moves to the profile page on success', () => {
    openForm();
    typeInto(0, 'new-shop');
    typeInto(1, 'Asia/Tehran');
    findButton('ساخت پروفایل').click();
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/CreateProfile'))
      .flush(success(created));
    fixture.detectChanges();

    expect(access.invalidate).toHaveBeenCalled();
    expect(access.ensureLoaded).toHaveBeenCalledWith(true);
    expect(snackbar.show).toHaveBeenCalled();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/provider/profile');
  });

  it('returns to customer bookings on «فعلاً نه»', () => {
    findButton('فعلاً نه').click();

    expect(router.navigateByUrl).toHaveBeenCalledWith('/customer/bookings');
  });
});
