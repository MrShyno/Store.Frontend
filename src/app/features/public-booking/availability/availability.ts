import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Subject, catchError, forkJoin, map, of, switchMap } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import {
  formatJalali,
  formatJalaliMonthDay,
  formatJalaliWeekday
} from '../../../shared/utils/calendar';
import { formatTimeOnly, formatTimeRange } from '../../../shared/utils/datetime';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { BookingFlowState } from '../booking-flow.state';
import { PublicBookingApi } from '../public-booking.api';
import {
  AvailableSlot,
  AvailableSlots,
  PublicService,
  PublicServiceProvider
} from '../public-booking.models';

/** The strip offers at most two weeks, and never more than the policy allows. */
const DATE_WINDOW = 14;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/** The device's calendar date as `YYYY-MM-DD`; the backend validates it. */
export function todayIso(now: Date = new Date()): string {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** Calendar arithmetic in UTC fields only: no instant, no zone shift. */
export function addDaysIso(iso: string, days: number): string | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);

  if (!match) {
    return null;
  }

  const date = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]) + days)
  );

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Consecutive `YYYY-MM-DD` values starting at `startIso`. */
export function buildDateWindow(startIso: string, count: number): readonly string[] {
  const dates: string[] = [];

  for (let index = 0; index < Math.max(0, count); index += 1) {
    const date = addDaysIso(startIso, index);

    if (!date) {
      break;
    }

    dates.push(date);
  }

  return dates;
}

/**
 * Availability picker `/p/:slug/availability` — Slice 7.1, plan §28.3,
 * design system §14.1/§14.2.
 *
 * Every slot is the backend's own calculation for one provider-local `date`;
 * the browser never generates, pads or filters a slot. `startTime`/`endTime`
 * are rendered verbatim (provider-local wall clocks) with one
 * «به وقت ارائه‌دهنده» label per list, and the provider's `timeZoneId` is never
 * handed to `Intl` — a Windows id such as `"Iran Standard Time"` would throw.
 *
 * The date strip changes the request through `switchMap`, so a slow earlier
 * response can never paint over a newer date.
 */
@Component({
  selector: 'app-availability-page',
  standalone: true,
  imports: [Button, EmptyState, ErrorState, Skeleton],
  templateUrl: './availability.html',
  styleUrl: './availability.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AvailabilityPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(PublicBookingApi);
  private readonly flow = inject(BookingFlowState);
  private readonly destroyRef = inject(DestroyRef);

  private readonly dateRequests = new Subject<string>();

  protected readonly provider = signal<PublicServiceProvider | null>(null);
  protected readonly service = signal<PublicService | null>(null);
  protected readonly dates = signal<readonly string[]>([]);
  protected readonly selectedDate = signal<string | null>(null);
  protected readonly slots = signal<readonly AvailableSlot[]>([]);
  protected readonly selectedSlot = signal<AvailableSlot | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly invalid = signal(false);

  protected readonly selectedDateLabel = computed(() =>
    formatJalali(this.selectedDate(), 'date')
  );

  private slug = '';
  private serviceId = 0;

  constructor() {
    this.dateRequests
      .pipe(
        switchMap((date) => {
          this.loading.set(true);
          this.error.set(null);
          this.selectedSlot.set(null);

          return this.api.getAvailability(this.slug, this.serviceId, date).pipe(
            map((availability: AvailableSlots) => ({ availability, failure: null })),
            catchError((error: unknown) =>
              of({ availability: null, failure: toApiErrorMessage(error) })
            )
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ availability, failure }) => {
        this.loading.set(false);

        if (failure) {
          this.slots.set([]);
          this.error.set(failure);
          return;
        }

        this.slots.set(availability?.slots ?? []);
      });
  }

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug')?.trim() ?? '';
    const serviceId = Number(this.route.snapshot.queryParamMap.get('serviceId'));

    if (!slug || !Number.isInteger(serviceId) || serviceId <= 0) {
      this.loading.set(false);
      this.invalid.set(true);
      return;
    }

    this.slug = slug;
    this.serviceId = serviceId;
    this.resolveContext();
  }

  protected weekday(date: string | null): string {
    return formatJalaliWeekday(date);
  }

  protected monthDay(date: string | null): string {
    return formatJalaliMonthDay(date);
  }

  protected startTime(slot: AvailableSlot): string {
    return formatTimeOnly(slot.startTime);
  }

  protected timeRange(slot: AvailableSlot): string {
    return formatTimeRange(slot.startTime, slot.endTime);
  }

  protected selectDate(date: string): void {
    if (this.selectedDate() === date) {
      return;
    }

    this.selectedDate.set(date);
    this.flow.setDate(date);
    this.dateRequests.next(date);
  }

  protected selectSlot(slot: AvailableSlot): void {
    this.selectedSlot.set(slot);
    this.flow.setSlot(slot);
  }

  /**
   * Slice 7.2: the chosen slot becomes the booking-page URL. It is still only a
   * prefill — that page re-checks the backend before anything is submitted.
   */
  protected continueToBooking(): void {
    const slot = this.selectedSlot();
    const date = this.selectedDate();

    if (!slot || !date) {
      return;
    }

    this.flow.setSlot(slot);

    void this.router.navigate(['/p', this.slug, 'book'], {
      queryParams: {
        serviceId: this.serviceId,
        date,
        startTime: slot.startTime.slice(0, 5)
      }
    });
  }

  protected retry(): void {
    if (!this.service()) {
      this.resolveContext();
      return;
    }

    const date = this.selectedDate();

    if (date) {
      this.dateRequests.next(date);
    }
  }

  protected goToProvider(): void {
    if (!this.slug) {
      return;
    }

    void this.router.navigate(['/p', this.slug]);
  }

  private resolveContext(): void {
    const provider = this.flow.provider();
    const service = this.flow.service();

    if (provider?.slug === this.slug && service?.id === this.serviceId) {
      this.start(provider, service);
      return;
    }

    this.loading.set(true);
    this.error.set(null);

    forkJoin({
      provider: this.api.getProviderBySlug(this.slug),
      services: this.api.getProviderServices(this.slug)
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ provider, services }) => {
          const match = services.find((candidate) => candidate.id === this.serviceId) ?? null;

          if (!match) {
            this.loading.set(false);
            this.invalid.set(true);
            return;
          }

          this.flow.setProvider(provider);
          this.flow.setService(match);
          this.start(provider, match);
        },
        error: (error: unknown) => {
          this.loading.set(false);

          if (errorStatus(error) === 404) {
            this.invalid.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  private start(provider: PublicServiceProvider, service: PublicService): void {
    this.provider.set(provider);
    this.service.set(service);

    const count = Math.min(
      Math.max(provider.bookingPolicy.maximumAdvanceBookingDays, 1),
      DATE_WINDOW
    );
    const dates = buildDateWindow(todayIso(), count);

    this.dates.set(dates);

    const first = dates[0];

    if (!first) {
      this.loading.set(false);
      return;
    }

    this.selectDate(first);
  }
}
