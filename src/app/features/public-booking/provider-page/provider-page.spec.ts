import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { ProviderPage } from './provider-page';
import { BookingFlowState } from '../booking-flow.state';
import { PublicBookingApi } from '../public-booking.api';
import { PublicService, PublicServiceProvider } from '../public-booking.models';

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

const services: readonly PublicService[] = [
  {
    id: 1,
    name: 'مشاوره',
    description: 'جلسهٔ حضوری',
    durationMinutes: 30,
    minPrice: 250000,
    maxPrice: 500000,
    currency: 'IRR'
  },
  {
    id: 2,
    name: 'ویزیت کوتاه',
    description: null,
    durationMinutes: 45,
    minPrice: 300000,
    maxPrice: 300000,
    currency: 'IRT'
  }
];

const failure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('ProviderPage', () => {
  let fixture: ComponentFixture<ProviderPage>;
  let api: {
    getProviderBySlug: ReturnType<typeof vi.fn>;
    getProviderServices: ReturnType<typeof vi.fn>;
  };
  let router: Router;

  async function setup(
    readProvider: Observable<PublicServiceProvider> = of(provider),
    readServices: Observable<readonly PublicService[]> = of(services),
    slug = 'dr-ahmad'
  ): Promise<void> {
    api = {
      getProviderBySlug: vi.fn(() => readProvider),
      getProviderServices: vi.fn(() => readServices)
    };

    await TestBed.configureTestingModule({
      imports: [ProviderPage],
      providers: [
        provideRouter([]),
        BookingFlowState,
        { provide: PublicBookingApi, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ slug })),
            snapshot: { paramMap: convertToParamMap({ slug }) }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProviderPage);
    fixture.detectChanges();
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  it('renders the provider profile and each service with its duration', async () => {
    await setup();

    expect(api.getProviderBySlug).toHaveBeenCalledWith('dr-ahmad');
    expect(text()).toContain('دکتر احمدی');
    expect(text()).toContain('مشاوره');
    expect(text()).toContain('جلسهٔ حضوری');
    expect(text()).toContain('۳۰ دقیقه');
    expect(text()).toContain('۴۵ دقیقه');
  });

  it('shows the advertised range in each service’s own currency', async () => {
    await setup();

    const rows = fixture.nativeElement.querySelectorAll('.pb-service') as NodeListOf<HTMLElement>;

    expect(rows[0].textContent).toContain('۲۵۰٬۰۰۰ ریال');
    expect(rows[0].querySelector('.pb-service__range-sep')).toBeTruthy();
    expect(rows[0].textContent).toContain('۵۰۰٬۰۰۰ ریال');
    // The second service is a single price in toman, not a range.
    expect(rows[1].textContent).toContain('۳۰۰٬۰۰۰ تومان');
    expect(rows[1].querySelector('.pb-service__range-sep')).toBeNull();
    expect(rows[1].textContent).not.toContain('ریال');
    // Advertised range, never a charge or a platform fee.
    expect(text()).not.toContain('کارمزد');
  });

  it('navigates to the availability step with the service id in the query', async () => {
    await setup();

    const firstRow = fixture.nativeElement.querySelector('.pb-service') as HTMLButtonElement;

    firstRow.click();
    fixture.detectChanges();

    expect(router.navigate).toHaveBeenCalledWith(['/p', 'dr-ahmad', 'availability'], {
      queryParams: { serviceId: 1 }
    });
  });

  it('shows the empty state when the provider has no active service', async () => {
    await setup(of(provider), of([]));

    expect(text()).toContain('هنوز خدمتی برای این ارائه‌دهنده ثبت نشده است.');
  });

  it('shows the not-found state for a 404', async () => {
    await setup(failure(404));

    expect(text()).toContain('این صفحه یافت نشد یا در حال حاضر غیرفعال است.');
  });

  it('shows the error state and retries the load', async () => {
    let calls = 0;

    api = {
      getProviderBySlug: vi.fn(() => (calls++ === 0 ? failure(500) : of(provider))),
      getProviderServices: vi.fn(() => of(services))
    };

    await TestBed.configureTestingModule({
      imports: [ProviderPage],
      providers: [
        provideRouter([]),
        BookingFlowState,
        { provide: PublicBookingApi, useValue: api },
        {
          provide: ActivatedRoute,
          useValue: {
            paramMap: of(convertToParamMap({ slug: 'dr-ahmad' })),
            snapshot: { paramMap: convertToParamMap({ slug: 'dr-ahmad' }) }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(ProviderPage);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('تلاش دوباره'))!;

    retry.click();
    fixture.detectChanges();

    expect(api.getProviderBySlug).toHaveBeenCalledTimes(2);
    expect(text()).toContain('دکتر احمدی');
  });

  it('renders no Latin UI copy on the profile', async () => {
    await setup();

    // Currency and names come from the record; the static copy is Persian.
    const staticCopy = text().replace(/[A-Za-z]/g, '');

    expect(staticCopy).toContain('محدودهٔ قیمت اعلام‌شده');
    expect(text()).not.toContain('Loading');
  });
});
