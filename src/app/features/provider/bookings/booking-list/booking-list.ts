import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { Amount } from '../../../../shared/ui/amount/amount';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Chip } from '../../../../shared/ui/chip/chip';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { Toggle } from '../../../../shared/ui/toggle/toggle';
import { ProviderBookingsApi } from '../../provider-bookings.api';
import { ProviderProfileApi } from '../../provider-profile.api';
import { ProviderBooking, ProviderBookingStatus } from '../../provider.models';
import {
  PROVIDER_STATUS_OPTIONS,
  providerBookingStatusLabel,
  providerBookingStatusTone
} from '../../provider-booking.labels';
import { dateIn, timeIn, zoneNote } from '../../provider-time';

const PAGE_SIZE = 10;

/**
 * Provider bookings `/provider/bookings` — Slice 7.5, plan §28.1.
 *
 * Server-paged list of the provider's own appointments. Filters are the four
 * the controller exposes: `status`, `upcoming`, the sort direction and the page
 * size; dates are provider-local days and are left for the detail flow. Times
 * are rendered in the provider's verified zone from `GetMyProfile` — the DTO
 * has no local fields — and the note under the list says which zone is shown.
 *
 * A row opens the detail page; nothing is mutated here.
 */
@Component({
  selector: 'app-provider-booking-list-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Amount,
    Badge,
    Button,
    Card,
    Chip,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Select,
    Sheet,
    Skeleton,
    Toggle
  ],
  templateUrl: './booking-list.html',
  styleUrl: './booking-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderBookingListPage implements OnInit {
  private readonly api = inject(ProviderBookingsApi);
  private readonly profileApi = inject(ProviderProfileApi);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly bookings = signal<readonly ProviderBooking[]>([]);
  protected readonly loading = signal(true);
  protected readonly loadingMore = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);
  protected readonly page = signal(1);
  protected readonly rowCount = signal(0);

  protected readonly status = signal('');
  protected readonly upcoming = signal(false);
  protected readonly sortDirection = signal<'asc' | 'desc'>('asc');

  protected readonly filtersOpen = signal(false);
  protected readonly statusControl = new FormControl('', { nonNullable: true });
  protected readonly upcomingControl = signal(false);
  protected readonly sortControl = new FormControl('asc', { nonNullable: true });

  protected readonly statusOptions: readonly SelectOption[] = PROVIDER_STATUS_OPTIONS;

  protected readonly sortOptions: readonly SelectOption[] = [
    { value: 'asc', label: 'نزدیک‌ترین زمان' },
    { value: 'desc', label: 'دورترین زمان' }
  ];

  private readonly timeZone = signal<string | null>(null);

  protected readonly hasFilters = computed(
    () => this.status() !== '' || this.upcoming() || this.sortDirection() !== 'asc'
  );

  protected readonly chips = computed(() => {
    const chips: { key: string; label: string }[] = [];

    if (this.status() !== '') {
      chips.push({
        key: 'status',
        label: providerBookingStatusLabel(this.status() as ProviderBookingStatus)
      });
    }

    if (this.upcoming()) {
      chips.push({ key: 'upcoming', label: 'فقط آینده' });
    }

    if (this.sortDirection() === 'desc') {
      chips.push({ key: 'sort', label: 'دورترین زمان' });
    }

    return chips;
  });

  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && !this.forbidden() && this.bookings().length === 0
  );

  protected readonly canLoadMore = computed(
    () => this.bookings().length > 0 && this.bookings().length < this.rowCount()
  );

  protected readonly allLoaded = computed(
    () => this.bookings().length > 0 && this.bookings().length >= this.rowCount()
  );

  protected readonly zoneLabel = computed(() => zoneNote(this.timeZone() !== null));

  ngOnInit(): void {
    this.statusControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.status.set(value));

    this.sortControl.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((value) => this.sortDirection.set(value === 'desc' ? 'desc' : 'asc'));

    this.profileApi
      .getMyProfile()
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        catchError(() => of(null))
      )
      .subscribe((profile) => {
        this.timeZone.set(profile?.timeZoneId ?? null);
        this.load();
      });
  }

  protected statusLabel(booking: ProviderBooking): string {
    return providerBookingStatusLabel(booking.status);
  }

  protected statusTone(booking: ProviderBooking) {
    return providerBookingStatusTone(booking.status);
  }

  protected customerName(booking: ProviderBooking): string {
    return `${booking.customerFirstName} ${booking.customerLastName}`.trim();
  }

  protected dateLabel(booking: ProviderBooking): string {
    return dateIn(booking.startAtUtc, this.timeZone()).text;
  }

  protected timeLabel(booking: ProviderBooking): string {
    const start = timeIn(booking.startAtUtc, this.timeZone()).text;
    const end = timeIn(booking.endAtUtc, this.timeZone()).text;

    return `${start} تا ${end}`;
  }

  protected durationLabel(booking: ProviderBooking): string {
    const start = Date.parse(booking.startAtUtc.endsWith('Z') ? booking.startAtUtc : `${booking.startAtUtc}Z`);
    const end = Date.parse(booking.endAtUtc.endsWith('Z') ? booking.endAtUtc : `${booking.endAtUtc}Z`);

    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      return '—';
    }

    return `${toPersianDigits(Math.round((end - start) / 60000))} دقیقه`;
  }

  protected rangeSeparator(booking: ProviderBooking): string {
    return booking.maxPrice > booking.minPrice ? 'تا' : '';
  }

  protected openFilters(): void {
    this.statusControl.setValue(this.status(), { emitEvent: false });
    this.upcomingControl.set(this.upcoming());
    this.sortControl.setValue(this.sortDirection(), { emitEvent: false });
    this.filtersOpen.set(true);
  }

  protected applyFilters(): void {
    this.status.set(this.statusControl.value);
    this.upcoming.set(this.upcomingControl());
    this.sortDirection.set(this.sortControl.value === 'desc' ? 'desc' : 'asc');
    this.filtersOpen.set(false);
    this.reload();
  }

  protected clearFilters(): void {
    this.status.set('');
    this.upcoming.set(false);
    this.sortDirection.set('asc');
    this.statusControl.setValue('', { emitEvent: false });
    this.upcomingControl.set(false);
    this.sortControl.setValue('asc', { emitEvent: false });
    this.filtersOpen.set(false);
    this.reload();
  }

  protected removeChip(key: string): void {
    if (key === 'status') {
      this.status.set('');
      this.statusControl.setValue('', { emitEvent: false });
    } else if (key === 'upcoming') {
      this.upcoming.set(false);
      this.upcomingControl.set(false);
    } else {
      this.sortDirection.set('asc');
      this.sortControl.setValue('asc', { emitEvent: false });
    }

    this.reload();
  }

  protected openBooking(booking: ProviderBooking): void {
    void this.router.navigate(['/provider/bookings', booking.bookingId]);
  }

  protected goHome(): void {
    void this.router.navigateByUrl('/provider/bookings');
  }

  protected reload(): void {
    this.page.set(1);
    this.load();
  }

  protected loadMore(): void {
    this.page.update((page) => page + 1);
    this.load(true);
  }

  protected load(append = false): void {
    if (append) {
      this.loadingMore.set(true);
    } else {
      this.loading.set(true);
      this.error.set(null);
      this.forbidden.set(false);
    }

    this.api
      .getAll({
        status: (this.status() || undefined) as ProviderBookingStatus | undefined,
        upcoming: this.upcoming() ? true : undefined,
        page: this.page(),
        pageSize: PAGE_SIZE,
        sortDirection: this.sortDirection()
      })
      .subscribe({
        next: (result) => {
          this.bookings.update((current) => (append ? [...current, ...result.items] : result.items));
          this.rowCount.set(result.rowCount);
          this.page.set(result.page);
          this.loading.set(false);
          this.loadingMore.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.loadingMore.set(false);

          if (errorStatus(error) === 403) {
            this.forbidden.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));

          if (!append) {
            this.bookings.set([]);
          }
        }
      });
  }

}
