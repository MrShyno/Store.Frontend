import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { AvailabilityPage, addDaysIso, buildDateWindow, todayIso } from './availability';
import { BookingFlowState } from '../booking-flow.state';
import { PublicBookingApi } from '../public-booking.api';
import {
  AvailableSlot,
  AvailableSlots,
  PublicService,
  PublicServiceProvider
} from '../public-booking.models';

const provider: PublicServiceProvider = {
  slug: 'dr-ahmad',
  providerName: 'دکتر احمدی',
  timeZoneId: 'Iran Standard Time',
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: true
  }
};

const service: PublicService = {
  id: 1,
  name: 'مشاوره',
  description: null,
  durationMinutes: 30,
  minPrice: 250000,
  maxPrice: 500000,
  currency: 'IRR'
};

const slot = (startTime: string, endTime: string, startUtc: string): AvailableSlot => ({
  startUtc,
  endUtc: startUtc,
  startTime,
  endTime,
  startOffset: '03:30:00',
  endOffset: '03:30:00'
});

const availability = (
  date: string,
  slots: readonly AvailableSlot[] = [slot('09:30:00', '10:00:00', '2026-12-11T06:00:00Z')]
): AvailableSlots => ({
  providerSlug: 'dr-ahmad',
  serviceId: 1,
  date,
  timeZoneId: 'Iran Standard Time',
  durationMinutes: 30,
  slotIntervalMinutes: 30,
  slots
});

const failure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('AvailabilityPage', () => {
  let fixture: ComponentFixture<AvailabilityPage>;
  let api: {
    getProviderBySlug: ReturnType<typeof vi.fn>;
    getProviderServices: ReturnType<typeof vi.fn>;
    getAvailability: ReturnType<typeof vi.fn>;
  };

  async function setup(
    readAvailability: ((date: string) => Observable<AvailableSlots>) | undefined = undefined,
    query: Record<string, string> = { serviceId: '1' }
  ): Promise<void> {
    api = {
      getProviderBySlug: vi.fn(() => of(provider)),
      getProviderServices: vi.fn(() => of([service])),
      getAvailability: vi.fn((_slug: string, _id: number, date: string) =>
        (readAvailability ?? ((value: string) => of(availability(value))))(date)
      )
    };

    await TestBed.configureTestingModule({
      imports: [AvailabilityPage],
      providers: [
        provideRouter([]),
        BookingFlowState,
        { provide: PublicBookingApi, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ slug: 'dr-ahmad' }),
              queryParamMap: convertToParamMap(query)
            }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AvailabilityPage);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function dateButtons(): HTMLButtonElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.pb-date') as NodeListOf<HTMLButtonElement>
    );
  }

  it('requests the backend’s slots for today and the selected service', async () => {
    await setup();

    expect(api.getAvailability).toHaveBeenCalledWith('dr-ahmad', 1, todayIso());
    expect(text()).toContain('مشاوره');
    expect(text()).toContain('۹:۳۰');
    expect(dateButtons().length).toBe(14);
  });

  it('shows the provider-local times verbatim, with one provider-time label', async () => {
    await setup(
      (date) =>
        of(
          availability(date, [
            // The UTC instant is deliberately inconsistent: the wall clock wins.
            slot('09:30:00', '10:00:00', '2000-01-01T00:00:00Z')
          ])
        )
    );

    expect(text()).toContain('۹:۳۰');
    expect(text()).toContain('۹:۳۰ تا ۱۰:۰۰');
    expect(text()).not.toContain('۱۲:۳۰');
    expect(text().split('به وقت ارائه‌دهنده').length - 1).toBe(1);
  });

  it('keeps working with a Windows TimeZoneId and never shifts the clock', async () => {
    await setup();

    // `"Iran Standard Time"` is not an IANA id; the page must not pass it to
    // Intl. The rendered value is the API's own local time.
    expect(text()).toContain('به وقت ارائه‌دهنده');
    expect(text()).toContain('۹:۳۰');
  });

  it('refetches through switchMap when another date is chosen', async () => {
    await setup((date) =>
      of(
        availability(date, [
          date === todayIso()
            ? slot('09:30:00', '10:00:00', '2026-12-11T06:00:00Z')
            : slot('11:00:00', '11:30:00', '2026-12-12T07:30:00Z')
        ])
      )
    );

    const second = dateButtons()[1];
    const expected = addDaysIso(todayIso(), 1)!;

    second.click();
    fixture.detectChanges();

    expect(api.getAvailability).toHaveBeenCalledTimes(2);
    expect(api.getAvailability).toHaveBeenLastCalledWith('dr-ahmad', 1, expected);
    expect(text()).toContain('۱۱:۰۰');
    expect(second.getAttribute('aria-pressed')).toBe('true');
  });

  it('shows the empty state when the date has no slot', async () => {
    await setup((date) => of(availability(date, [])));

    expect(text()).toContain('زمانی برای این تاریخ موجود نیست.');
  });

  it('shows the error state and retries the current date', async () => {
    let calls = 0;

    await setup((date) => {
      calls += 1;

      return calls === 1 ? failure(500) : of(availability(date));
    });

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('تلاش دوباره'))!;

    retry.click();
    fixture.detectChanges();

    expect(api.getAvailability).toHaveBeenCalledTimes(2);
    expect(text()).toContain('۹:۳۰');
  });

  it('shows the invalid-service state when the query has no serviceId', async () => {
    await setup(undefined, {});

    expect(api.getAvailability).not.toHaveBeenCalled();
    expect(text()).toContain('این خدمت دیگر در دسترس نیست.');
  });

  it('shows the invalid-service state when the service is not in the public list', async () => {
    await setup(undefined, { serviceId: '99' });

    expect(text()).toContain('این خدمت دیگر در دسترس نیست.');
  });

  it('selects a slot without submitting anything', async () => {
    await setup();

    const first = fixture.nativeElement.querySelector('.pb-slot') as HTMLButtonElement;
    const cta = fixture.nativeElement.querySelector('.pb-cta button') as HTMLButtonElement;

    expect(cta.disabled).toBe(true);

    first.click();
    fixture.detectChanges();

    expect(first.getAttribute('aria-pressed')).toBe('true');
    expect(cta.disabled).toBe(false);
    expect(api.getAvailability).toHaveBeenCalledTimes(1);
  });

  it('opens the booking page with the validated intent after selecting a slot', async () => {
    await setup();

    const router = TestBed.inject(Router);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);

    const first = fixture.nativeElement.querySelector('.pb-slot') as HTMLButtonElement;
    const cta = fixture.nativeElement.querySelector('.pb-cta button') as HTMLButtonElement;

    first.click();
    fixture.detectChanges();
    cta.click();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith(['/p', 'dr-ahmad', 'book'], {
      queryParams: {
        serviceId: 1,
        date: todayIso(),
        startTime: '09:30'
      }
    });
  });

  it('builds a bounded date window from today', () => {
    const dates = buildDateWindow('2026-12-11', 3);

    expect(dates).toEqual(['2026-12-11', '2026-12-12', '2026-12-13']);
    expect(addDaysIso('2026-12-31', 1)).toBe('2027-01-01');
  });
});
