import { HttpErrorResponse } from '@angular/common/http';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Observable, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { BookingsListPage } from './bookings-list';
import { BookingLookupService } from '../booking-lookup.service';
import { CustomerBookingsApi } from '../customer-bookings.api';
import { CustomerBooking, PagedResult } from '../customer-bookings.models';

const upcoming: CustomerBooking = {
  bookingId: 1,
  startAtUtc: '2026-12-14T05:30:00',
  endAtUtc: '2026-12-14T06:15:00',
  bookingStatus: 'AwaitingPayment',
  createdAt: '2026-12-11T12:07:21',
  providerName: 'آقای رضایی',
  providerBusinessName: null,
  providerTimeZoneId: 'Asia/Tehran',
  startLocal: '2026-12-14T09:00:00+03:30',
  endLocal: '2026-12-14T09:45:00+03:30',
  serviceId: 1,
  serviceName: 'کوتاهی مو',
  durationMinutes: 45,
  platformFeeAmount: 1000,
  platformFeeCurrency: 'IRR',
  paymentStatus: 'Failed',
  paymentReference: 'ref-1'
};

const page = (overrides: Partial<PagedResult<CustomerBooking>> = {}): PagedResult<CustomerBooking> => ({
  items: [upcoming],
  page: 1,
  pageSize: 20,
  rowCount: 1,
  totalPages: 1,
  ...overrides
});

@Component({ standalone: true, template: '' })
class BlankPage {}

const httpFailure = (status: number) =>
  throwError(() => new HttpErrorResponse({ status, error: { isSuccess: false } }));

describe('BookingsListPage', () => {
  let fixture: ComponentFixture<BookingsListPage>;
  let api: { getBookings: ReturnType<typeof vi.fn> };
  let lookup: { remember: ReturnType<typeof vi.fn> };

  async function setup(options: {
    read?: (query: unknown) => Observable<PagedResult<CustomerBooking>>;
  } = {}): Promise<void> {
    api = { getBookings: vi.fn((query: unknown) => (options.read ?? (() => of(page())))(query)) };
    lookup = { remember: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [BookingsListPage],
      providers: [
        provideRouter([{ path: 'customer/bookings/:id', component: BlankPage }]),
        { provide: CustomerBookingsApi, useValue: api },
        { provide: BookingLookupService, useValue: lookup }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(BookingsListPage);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button'));

  it('starts on upcoming and sends only that filter', async () => {
    await setup();

    expect(api.getBookings).toHaveBeenCalledWith({
      page: 1,
      pageSize: 20,
      sortDirection: 'desc',
      upcoming: true
    });
  });

  it('renders the provider-local wall clock, status and the record currency', async () => {
    await setup();

    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('آقای رضایی');
    expect(text()).toContain('به وقت ارائه‌دهنده');
    expect(text()).toContain('۹:۰۰ تا ۹:۴۵');
    expect(text()).toContain('در انتظار پرداخت');
    expect(text()).toContain('ناموفق');
    expect(text()).toContain('۱٬۰۰۰ ریال');
    expect(text()).not.toContain('تومان');
  });

  it('refetches without `upcoming` when the «همه» segment is chosen', async () => {
    await setup();

    const all = buttons().find((button) => button.textContent?.includes('همه'))!;

    all.click();
    fixture.detectChanges();

    expect(api.getBookings).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 20,
      sortDirection: 'desc'
    });
  });

  it('loads more pages and shows the explicit end state', async () => {
    await setup({
      read: (query) => {
        const pageNumber = (query as { page: number }).page;

        return of(
          pageNumber === 1
            ? page({ totalPages: 2, rowCount: 3, items: [upcoming] })
            : page({ page: 2, totalPages: 2, rowCount: 3, items: [{ ...upcoming, bookingId: 2 }] })
        );
      }
    });

    const more = buttons().find((button) => button.textContent?.includes('بارگذاری بیشتر'))!;

    more.click();
    fixture.detectChanges();

    expect(api.getBookings).toHaveBeenLastCalledWith({
      page: 2,
      pageSize: 20,
      sortDirection: 'desc',
      upcoming: true
    });
    expect(text()).toContain('همهٔ نوبت‌ها نمایش داده شد.');
  });

  it('shows the first-use empty state for a customer with no bookings', async () => {
    await setup({ read: () => of(page({ items: [], rowCount: 0, totalPages: 0 })) });

    expect(text()).toContain('هنوز نوبتی ندارید.');
  });

  it('shows no-results with a clear action when an all-list is empty', async () => {
    await setup({ read: () => of(page({ items: [], rowCount: 0, totalPages: 0 })) });

    buttons().find((button) => button.textContent?.includes('همه'))!.click();
    fixture.detectChanges();

    expect(text()).toContain('نتیجه‌ای پیدا نشد.');
    expect(text()).toContain('با این فیلترها نوبتی وجود ندارد.');
  });

  it('renders the forbidden state for a 403', async () => {
    await setup({ read: () => httpFailure(403) });

    expect(fixture.nativeElement.querySelector('app-forbidden-state')).toBeTruthy();
    expect(text()).toContain('دسترسی به نوبت‌های شما برای این حساب مجاز نیست.');
  });

  it('renders a retryable error and reloads', async () => {
    let first = true;

    await setup({
      read: () => (first ? httpFailure(500) : of(page()))
    });

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    first = false;
    buttons().find((button) => button.textContent?.includes('تلاش دوباره'))!.click();
    fixture.detectChanges();

    expect(text()).toContain('کوتاهی مو');
  });

  it('caches the row for the detail page', async () => {
    await setup();

    const link = fixture.nativeElement.querySelector('.cb-item') as HTMLAnchorElement;

    link.click();

    expect(lookup.remember).toHaveBeenCalledWith(upcoming);
  });

  it('applies a status filter from the sheet and sends it verbatim', async () => {
    await setup();

    buttons().find((button) => button.textContent?.includes('فیلترها'))!.click();
    fixture.detectChanges();

    const selects = fixture.nativeElement.querySelectorAll('select') as NodeListOf<HTMLSelectElement>;

    selects[0].value = 'Confirmed';
    selects[0].dispatchEvent(new Event('change'));
    fixture.detectChanges();

    buttons().find((button) => button.textContent?.includes('اعمال فیلترها'))!.click();
    fixture.detectChanges();

    expect(api.getBookings).toHaveBeenLastCalledWith({
      page: 1,
      pageSize: 20,
      sortDirection: 'desc',
      upcoming: true,
      status: 'Confirmed'
    });
    expect(text()).toContain('تأییدشده');
  });
});
