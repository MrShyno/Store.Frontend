import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AreaAccessService } from '../../../core/auth/area-access.service';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { ProfilePage } from './profile';

const policy = {
  slotIntervalMinutes: 30,
  minimumNoticeMinutes: 60,
  maximumAdvanceBookingDays: 30,
  cancellationCutoffMinutes: 120,
  reschedulingCutoffMinutes: 120,
  requiresProviderConfirmation: false
};

const inactiveProfile = {
  id: 1,
  userId: 1,
  slug: 'karbon-demo',
  timeZoneId: 'Asia/Tehran',
  isActive: false,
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

describe('ProfilePage', () => {
  let fixture: ComponentFixture<ProfilePage>;
  let http: HttpTestingController;
  let access: { invalidate: ReturnType<typeof vi.fn>; ensureLoaded: ReturnType<typeof vi.fn> };
  let snackbar: { show: ReturnType<typeof vi.fn> };

  async function setup(profile = inactiveProfile): Promise<void> {
    access = { invalidate: vi.fn(), ensureLoaded: vi.fn(() => of('provider')) };
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ProfilePage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AreaAccessService, useValue: access },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProfilePage);
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const findButton = (label: string): HTMLButtonElement =>
    buttons().find((button) => button.textContent?.trim() === label)!;

  it('shows the inactive banner and the public link in Latin', async () => {
    await setup();

    expect(text()).toContain('هنوز فعال نیست');
    expect(text()).toContain('/p/karbon-demo');
    expect(findButton('فعال‌سازی پروفایل')).toBeTruthy();
  });

  it('activates the profile and refreshes the probe', async () => {
    await setup();

    findButton('فعال‌سازی پروفایل').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/ActivateProfile')
    );

    request.flush(success({ ...inactiveProfile, isActive: true }));
    fixture.detectChanges();

    expect(text()).toContain('پروفایل شما فعال است.');
    expect(access.invalidate).toHaveBeenCalled();
    expect(snackbar.show).toHaveBeenCalled();
  });

  it('saves the normalized policy and refetches from the answer', async () => {
    await setup();

    const numeric = fixture.nativeElement.querySelectorAll('input');
    const slot = numeric[1] as HTMLInputElement;
    slot.value = '۶۰';
    slot.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    findButton('ذخیرهٔ تغییرات').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/UpdateProfile')
    );

    expect(request.request.method).toBe('PUT');
    expect(
      (request.request.body.bookingPolicy as { slotIntervalMinutes: number }).slotIntervalMinutes
    ).toBe(60);

    request.flush(success({ ...inactiveProfile, bookingPolicy: { ...policy, slotIntervalMinutes: 60 } }));
    fixture.detectChanges();

    expect((fixture.nativeElement.querySelectorAll('input')[1] as HTMLInputElement).value).toBe('60');
  });

  it('renders a 409 change-slug conflict inline inside the sheet', async () => {
    await setup();

    findButton('تغییر نشانی عمومی').click();
    fixture.detectChanges();

    const sheetInput = (
      Array.from(fixture.nativeElement.querySelectorAll('input')) as HTMLInputElement[]
    ).find((input) => input.value === 'karbon-demo')!;
    sheetInput.value = 'taken-slug';
    sheetInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    findButton('ذخیرهٔ نشانی').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/ServiceProvider/ChangeSlug')
    );

    expect(request.request.body).toEqual({ slug: 'taken-slug' });

    request.flush(
      { isSuccess: false, status: 'Error', message: 'This booking slug is already taken.', errors: [] },
      { status: 409, statusText: 'Conflict' }
    );
    fixture.detectChanges();

    expect(text()).toContain('این نشانی عمومی قبلاً استفاده شده است.');
  });
});
