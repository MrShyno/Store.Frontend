import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { ProviderProfile } from '../provider.models';
import { SchedulePage } from './schedule';

const profile: ProviderProfile = {
  id: 1,
  userId: 1,
  slug: 'karbon-demo',
  timeZoneId: 'Asia/Tehran',
  isActive: true,
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: true
  },
  createdAt: '2026-12-01T09:00:00',
  updatedAt: null
};

const ranges = [
  {
    id: 11,
    dayOfWeek: 'Saturday',
    startTime: '09:00:00',
    endTime: '13:00:00',
    isActive: true
  },
  {
    id: 12,
    dayOfWeek: 'Monday',
    startTime: '16:00:00',
    endTime: '20:00:00',
    isActive: false
  }
];

const exceptions = [
  {
    id: 21,
    date: '2026-12-14',
    isClosed: true,
    ranges: []
  },
  {
    id: 22,
    date: '2026-12-15',
    isClosed: false,
    ranges: [{ id: 31, startTime: '10:00:00', endTime: '14:00:00' }]
  }
];

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

const conflict = {
  isSuccess: false,
  status: 'Conflict',
  message: 'Schedule change rejected: 2 existing booking(s) fall on this day.',
  errors: []
};

describe('SchedulePage', () => {
  let fixture: ComponentFixture<SchedulePage>;
  let http: HttpTestingController;
  let snackbar: { show: ReturnType<typeof vi.fn> };

  const permissions = [
    'schedulesGetWorkingSchedule',
    'schedulesAddWorkingTimeRange',
    'schedulesUpdateWorkingTimeRange',
    'schedulesEnableWorkingTimeRangeById',
    'schedulesDisableWorkingTimeRangeById',
    'schedulesGetScheduleExceptions',
    'schedulesSetScheduleException',
    'schedulesRemoveScheduleException'
  ];

  const flushProfile = (): void => {
    http
      .expectOne((request) => request.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
  };

  const flushSchedule = (): void => {
    http
      .expectOne((request) => request.url.endsWith('/admin/WorkingSchedule/GetMySchedule'))
      .flush(success({ id: 1, serviceProviderProfileId: 1, ranges }));
  };

  async function setup(): Promise<void> {
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [SchedulePage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthenticateService,
          useValue: { hasPermission: (permission: string) => permissions.includes(permission) }
        },
        { provide: SnackbarService, useValue: snackbar }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(SchedulePage);
    fixture.detectChanges();

    flushProfile();
    fixture.detectChanges();
    flushSchedule();
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const button = (label: string): HTMLButtonElement =>
    buttons().find((candidate) => candidate.textContent?.trim() === label)!;
  const inputs = (): HTMLInputElement[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll('input[type="text"]')
    ) as HTMLInputElement[];

  afterEach(() => http.verify());

  it('lists every weekday from Saturday and shows ranges verbatim', async () => {
    await setup();

    expect(text()).toContain('شنبه');
    expect(text()).toContain('جمعه');
    expect(text()).toContain('۹:۰۰ تا ۱۳:۰۰');
    expect(text()).toContain('فعال');
    expect(text()).toContain('غیرفعال');
    expect(text().indexOf('شنبه')).toBeLessThan(text().indexOf('یکشنبه'));
  });

  it('adds a range with the exact request body and refetches', async () => {
    await setup();

    button('افزودن بازه').click();
    fixture.detectChanges();

    const [start, end] = inputs();
    start.value = '۰۹:۰۰';
    start.dispatchEvent(new Event('input'));
    end.value = '13:00';
    end.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button('ذخیره').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/WorkingSchedule/AddWorkingTimeRange')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({
      dayOfWeek: 'Saturday',
      startTime: '09:00:00',
      endTime: '13:00:00'
    });

    request.flush(success({ ...ranges[0], id: 13 }));
    fixture.detectChanges();
    flushSchedule();
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('بازهٔ کاری اضافه شد.', { tone: 'success' });
  });

  it('keeps the sheet open with a Persian message on an overlap 409', async () => {
    await setup();

    button('افزودن بازه').click();
    fixture.detectChanges();

    const [start, end] = inputs();
    start.value = '10:00';
    start.dispatchEvent(new Event('input'));
    end.value = '12:00';
    end.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button('ذخیره').click();
    fixture.detectChanges();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/admin/WorkingSchedule/AddWorkingTimeRange')
      )
      .flush(conflict, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(text()).toContain('هم‌پوشانی');
    expect(button('ذخیره')).toBeTruthy();
    expect(snackbar.show).not.toHaveBeenCalled();
  });

  it('rejects an end time that is not after the start time', async () => {
    await setup();

    button('افزودن بازه').click();
    fixture.detectChanges();

    const [start, end] = inputs();
    start.value = '14:00';
    start.dispatchEvent(new Event('input'));
    end.value = '12:00';
    end.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button('ذخیره').click();
    fixture.detectChanges();

    expect(text()).toContain('ساعت پایان باید بعد از ساعت شروع باشد.');
    http.expectNone((candidate) =>
      candidate.url.endsWith('/admin/WorkingSchedule/AddWorkingTimeRange')
    );
  });

  it('disables a range through the actions sheet with the rangeId body', async () => {
    await setup();

    buttons()
      .find((candidate) => candidate.textContent?.includes('۹:۰۰ تا ۱۳:۰۰'))!
      .click();
    fixture.detectChanges();

    button('غیرفعال‌سازی بازه').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/WorkingSchedule/DisableWorkingTimeRangeById')
    );

    expect(request.request.body).toEqual({ rangeId: 11 });
    request.flush(success({ ...ranges[0], isActive: false }));
    fixture.detectChanges();
    flushSchedule();
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith('بازهٔ کاری غیرفعال شد.', { tone: 'success' });
  });

  it('reports a blocked disable in Persian instead of a success message', async () => {
    await setup();

    buttons()
      .find((candidate) => candidate.textContent?.includes('۹:۰۰ تا ۱۳:۰۰'))!
      .click();
    fixture.detectChanges();

    button('غیرفعال‌سازی بازه').click();
    fixture.detectChanges();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/admin/WorkingSchedule/DisableWorkingTimeRangeById')
      )
      .flush(conflict, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(snackbar.show).toHaveBeenCalledWith(
      'این بازه با نوبت‌های ثبت‌شده تداخل دارد؛ ابتدا آن نوبت‌ها را جابه‌جا کنید.',
      { tone: 'error' }
    );
  });

  it('loads exceptions for the 60-day window and renders both kinds', async () => {
    await setup();

    button('استثناها و تعطیلی‌ها').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.includes('/admin/WorkingSchedule/GetExceptions')
    );

    expect(request.request.params.get('from')).toBeTruthy();
    expect(request.request.params.get('to')).toBeTruthy();
    request.flush(success(exceptions));
    fixture.detectChanges();

    expect(text()).toContain('تعطیل');
    expect(text()).toContain('ساعات ویژه');
    expect(text()).toContain('۱۰:۰۰ تا ۱۴:۰۰');
  });

  it('posts a closed exception with null custom hours', async () => {
    await setup();

    button('استثناها و تعطیلی‌ها').click();
    fixture.detectChanges();
    http
      .expectOne((candidate) => candidate.url.includes('/admin/WorkingSchedule/GetExceptions'))
      .flush(success([]));
    fixture.detectChanges();

    button('ثبت استثنا').click();
    fixture.detectChanges();

    button('ذخیره').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/WorkingSchedule/SetException')
    );

    expect(request.request.body).toEqual({
      date: expect.any(String),
      isClosed: true,
      customHours: null
    });
  });

  it('posts custom hours when the date is not closed', async () => {
    await setup();

    button('استثناها و تعطیلی‌ها').click();
    fixture.detectChanges();
    http
      .expectOne((candidate) => candidate.url.includes('/admin/WorkingSchedule/GetExceptions'))
      .flush(success([]));
    fixture.detectChanges();

    button('ثبت استثنا').click();
    fixture.detectChanges();

    const toggle = fixture.nativeElement.querySelector(
      'app-sheet input[type="checkbox"]'
    ) as HTMLInputElement;
    toggle.click();
    fixture.detectChanges();

    const [start, end] = inputs();
    start.value = '10:00';
    start.dispatchEvent(new Event('input'));
    end.value = '14:00';
    end.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    button('ذخیره').click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/admin/WorkingSchedule/SetException')
    );

    expect(request.request.body).toEqual({
      date: expect.any(String),
      isClosed: false,
      customHours: [{ startTime: '10:00:00', endTime: '14:00:00' }]
    });
  });
});
