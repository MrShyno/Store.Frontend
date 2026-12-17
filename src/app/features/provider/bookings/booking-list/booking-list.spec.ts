import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { ProviderProfile } from '../../provider.models';
import { ProviderBookingListPage } from './booking-list';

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

const booking = {
  bookingId: 7,
  customerId: 40,
  customerFirstName: 'سارا',
  customerLastName: 'محمدی',
  customerPhone: '09120000000',
  serviceId: 3,
  serviceName: 'کوتاهی مو',
  startAtUtc: '2026-12-14T05:30:00',
  endAtUtc: '2026-12-14T06:15:00',
  status: 'Pending',
  minPrice: 350000,
  maxPrice: 550000,
  currency: 'IRT',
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
  items: [booking],
  page: 1,
  pageSize: 10,
  rowCount: 1,
  totalPages: 1,
  ...overrides
});

describe('ProviderBookingListPage', () => {
  let fixture: ComponentFixture<ProviderBookingListPage>;
  let http: HttpTestingController;

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ProviderBookingListPage],
      providers: [
        provideRouter([{ path: 'provider/bookings/:id', children: [] }]),
        provideHttpClient(),
        provideHttpClientTesting()
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(ProviderBookingListPage);
    fixture.detectChanges();

    http
      .expectOne((request) => request.url.endsWith('/admin/ServiceProvider/GetMyProfile'))
      .flush(success(profile));
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];
  const button = (label: string): HTMLButtonElement =>
    buttons().find((candidate) => candidate.textContent?.trim() === label)!;
  const listRequest = () =>
    http.expectOne((request) => request.url.endsWith('/admin/ProviderBooking/GetProviderBookings'));

  afterEach(() => http.verify());

  it('reads the first page with the default sort and no filters', async () => {
    await setup();

    const request = listRequest();

    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('10');
    expect(request.request.params.get('sortDirection')).toBe('asc');
    expect(request.request.params.has('status')).toBe(false);
    expect(request.request.params.has('upcoming')).toBe(false);

    request.flush(success(page()));
    fixture.detectChanges();

    expect(text()).toContain('سارا محمدی');
    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('در انتظار تأیید');
    expect(text()).toContain('به وقت ارائه‌دهنده');
  });

  it('sends the status and upcoming filters after they are applied', async () => {
    await setup();
    listRequest().flush(success(page()));
    fixture.detectChanges();

    button('فیلترها و ترتیب').click();
    fixture.detectChanges();

    const statusSelect = fixture.nativeElement.querySelector(
      'app-sheet select'
    ) as HTMLSelectElement;
    statusSelect.value = statusSelect.options[1].value;
    statusSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    const upcomingToggle = fixture.nativeElement.querySelector(
      'app-sheet input[type="checkbox"]'
    ) as HTMLInputElement;
    upcomingToggle.click();
    fixture.detectChanges();

    button('اعمال').click();
    fixture.detectChanges();

    const request = listRequest();

    expect(request.request.params.get('status')).toBe('Pending');
    expect(request.request.params.get('upcoming')).toBe('true');
    request.flush(success(page()));
  });

  it('shows the forbidden state when the list answers 403', async () => {
    await setup();
    listRequest().flush(
      { isSuccess: false, status: 'Forbidden', message: 'Forbidden', errors: [] },
      { status: 403, statusText: 'Forbidden' }
    );
    fixture.detectChanges();

    expect(text()).toContain('مجاز نیست');
  });

  it('shows the empty state when the provider has no bookings', async () => {
    await setup();
    listRequest().flush(success(page({ items: [], rowCount: 0, totalPages: 0 })));
    fixture.detectChanges();

    expect(text()).toContain('هنوز نوبتی ثبت نشده است.');
  });
});
