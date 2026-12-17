import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { formatJalali } from '../../../../shared/utils/calendar';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { Amount } from '../../../../shared/ui/amount/amount';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Chip } from '../../../../shared/ui/chip/chip';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { Segmented, SegmentedOption } from '../../../../shared/ui/segmented/segmented';
import { Select } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { FormControl } from '@angular/forms';
import { BookingLookupService } from '../booking-lookup.service';
import { CustomerBookingsApi } from '../customer-bookings.api';
import {
  BOOKING_STATUS_OPTIONS,
  PAYMENT_STATUS_OPTIONS,
  SORT_OPTIONS,
  bookingStatusLabel,
  bookingStatusTone,
  isTerminalStatus,
  paymentStatusLabel,
  paymentStatusTone
} from '../customer-bookings.labels';
import {
  CustomerBooking,
  CustomerBookingStatus,
  CustomerPaymentStatus
} from '../customer-bookings.models';

type Segment = 'upcoming' | 'all';
type ListState = 'loading' | 'ready' | 'empty' | 'no-results' | 'error' | 'forbidden';

const PAGE_SIZE = 20;

const SEGMENTS: readonly SegmentedOption[] = [
  { value: 'upcoming', label: 'پیش‌رو' },
  { value: 'all', label: 'همه' }
];

/**
 * Customer bookings `/customer/bookings` — Slice 7.3, plan §28.1.
 *
 * The list is the backend's own page: `upcoming`, `status`, `paymentStatus` and
 * `sortDirection` are sent exactly as the controller names them, and Persian
 * digits never reach the wire. Every row renders the provider's stored wall
 * clock (`startLocal`/`endLocal`) with one «به وقت ارائه‌دهنده» label, never a
 * phone-zone conversion, and the platform fee in its own currency.
 */
@Component({
  selector: 'app-bookings-list-page',
  standalone: true,
  imports: [
    RouterLink,
    Amount,
    Badge,
    Button,
    Card,
    Chip,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Segmented,
    Select,
    Sheet,
    Skeleton
  ],
  templateUrl: './bookings-list.html',
  styleUrl: './bookings-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BookingsListPage implements OnInit {
  private readonly api = inject(CustomerBookingsApi);
  private readonly lookup = inject(BookingLookupService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly segment = signal<Segment>('upcoming');
  protected readonly segments = SEGMENTS;
  protected readonly bookings = signal<readonly CustomerBooking[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);
  protected readonly sheetOpen = signal(false);
  protected readonly status = signal<CustomerBookingStatus | null>(null);
  protected readonly paymentStatus = signal<CustomerPaymentStatus | null>(null);
  protected readonly sortDirection = signal<'asc' | 'desc'>('desc');

  protected readonly statusOptions = BOOKING_STATUS_OPTIONS;
  protected readonly paymentOptions = PAYMENT_STATUS_OPTIONS;
  protected readonly sortOptions = SORT_OPTIONS;

  protected readonly statusControl = new FormControl('', { nonNullable: true });
  protected readonly paymentControl = new FormControl('', { nonNullable: true });
  protected readonly sortControl = new FormControl('desc', { nonNullable: true });

  private readonly page = signal(1);
  private readonly totalPages = signal(0);

  protected readonly hasActiveFilters = computed(
    () => this.status() !== null || this.paymentStatus() !== null
  );

  protected readonly statusLabelOfActive = computed(() =>
    this.status() ? bookingStatusLabel(this.status()!) : ''
  );

  protected readonly paymentLabelOfActive = computed(() =>
    this.paymentStatus() ? paymentStatusLabel(this.paymentStatus()!) ?? '' : ''
  );

  protected readonly state = computed<ListState>(() => {
    if (this.forbidden()) {
      return 'forbidden';
    }

    if (this.loading()) {
      return 'loading';
    }

    if (this.error()) {
      return 'error';
    }

    if (this.bookings().length > 0) {
      return 'ready';
    }

    return this.hasActiveFilters() || this.segment() === 'all' ? 'no-results' : 'empty';
  });

  protected readonly hasMore = computed(() => this.page() < this.totalPages());

  protected readonly sortLabel = computed(
    () => this.sortDirection() === 'desc' ? 'جدیدترین' : 'قدیمی‌ترین'
  );

  ngOnInit(): void {
    this.statusControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.status.set((value || null) as CustomerBookingStatus | null);
      });

    this.paymentControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.paymentStatus.set((value || null) as CustomerPaymentStatus | null);
      });

    this.sortControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => {
        this.sortDirection.set(value === 'asc' ? 'asc' : 'desc');
      });

    this.load();
  }

  protected selectSegment(value: string | null): void {
    const next = value === 'all' ? 'all' : 'upcoming';

    if (next === this.segment()) {
      return;
    }

    this.segment.set(next);
    this.load();
  }

  protected openFilters(): void {
    this.statusControl.setValue(this.status() ?? '');
    this.paymentControl.setValue(this.paymentStatus() ?? '');
    this.sortControl.setValue(this.sortDirection());
    this.sheetOpen.set(true);
  }

  protected applyFilters(): void {
    this.sheetOpen.set(false);
    this.load();
  }

  protected clearFilters(): void {
    this.status.set(null);
    this.paymentStatus.set(null);
    this.statusControl.setValue('');
    this.paymentControl.setValue('');
    this.sheetOpen.set(false);
    this.load();
  }

  protected removeStatusFilter(): void {
    this.status.set(null);
    this.statusControl.setValue('');
    this.load();
  }

  protected removePaymentFilter(): void {
    this.paymentStatus.set(null);
    this.paymentControl.setValue('');
    this.load();
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.forbidden.set(false);
    this.page.set(1);

    this.api
      .getBookings(this.query(1))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loading.set(false);
          this.totalPages.set(result.totalPages);
          this.bookings.set(result.items);
        },
        error: (error: unknown) => {
          this.loading.set(false);

          if (errorStatus(error) === 403) {
            this.forbidden.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected loadMore(): void {
    if (this.loadingMore() || !this.hasMore()) {
      return;
    }

    this.loadingMore.set(true);

    this.api
      .getBookings(this.query(this.page() + 1))
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.loadingMore.set(false);
          this.page.set(result.page);
          this.totalPages.set(result.totalPages);
          this.bookings.update((items) => [...items, ...result.items]);
        },
        error: (error: unknown) => {
          this.loadingMore.set(false);
          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected remember(booking: CustomerBooking): void {
    this.lookup.remember(booking);
  }

  protected goHome(): void {
    this.router.navigateByUrl('/');
  }

  protected dateLabel(booking: CustomerBooking): string {
    return formatJalali(booking.startLocal, 'date');
  }

  protected timeRange(booking: CustomerBooking): string {
    const start = formatJalali(booking.startLocal, 'time');
    const end = formatJalali(booking.endLocal, 'time');

    return start === '—' ? start : `${start} تا ${end}`;
  }

  protected duration(booking: CustomerBooking): string {
    return `${toPersianDigits(booking.durationMinutes)} دقیقه`;
  }

  protected statusLabel(booking: CustomerBooking): string {
    return bookingStatusLabel(booking.bookingStatus);
  }

  protected statusTone(booking: CustomerBooking) {
    return bookingStatusTone(booking.bookingStatus);
  }

  protected paymentLabel(booking: CustomerBooking): string | null {
    return paymentStatusLabel(booking.paymentStatus);
  }

  protected paymentTone(booking: CustomerBooking) {
    return booking.paymentStatus ? paymentStatusTone(booking.paymentStatus) : 'neutral';
  }

  protected needsPayment(booking: CustomerBooking): boolean {
    return booking.bookingStatus === 'AwaitingPayment' && !isTerminalStatus(booking.bookingStatus);
  }

  private query(page: number) {
    return {
      page,
      pageSize: PAGE_SIZE,
      sortDirection: this.sortDirection(),
      ...(this.segment() === 'upcoming' ? { upcoming: true } : {}),
      ...(this.status() ? { status: this.status()! } : {}),
      ...(this.paymentStatus() ? { paymentStatus: this.paymentStatus()! } : {})
    };
  }
}
