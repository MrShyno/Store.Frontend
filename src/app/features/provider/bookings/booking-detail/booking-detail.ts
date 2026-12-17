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
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, forkJoin, of } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../../core/permissions/permission-names';
import { formatJalali } from '../../../../shared/utils/calendar';
import { asUtcInstant, formatTimeRange } from '../../../../shared/utils/datetime';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { Amount } from '../../../../shared/ui/amount/amount';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Dialog } from '../../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { Textarea } from '../../../../shared/ui/textarea/textarea';
import {
  BookingHistoryEntry
} from '../../../customer/customer-bookings/customer-bookings.models';
import {
  BOOKING_ACTION_LABELS,
  isTerminalStatus
} from '../../../customer/customer-bookings/customer-bookings.labels';
import { AvailableSlot } from '../../../public-booking/public-booking.models';
import { PublicBookingApi } from '../../../public-booking/public-booking.api';
import { ProviderBookingsApi } from '../../provider-bookings.api';
import { ProviderProfileApi } from '../../provider-profile.api';
import { ProviderBooking } from '../../provider.models';
import {
  providerBookingStatusLabel,
  providerBookingStatusTone
} from '../../provider-booking.labels';
import { addDays, dateIn, dateTimeIn, timeIn, zoneNote, zoneTodayIso } from '../../provider-time';

type DetailState = 'loading' | 'ready' | 'not-found' | 'error' | 'forbidden';
type ActionKind = 'confirm' | 'complete' | 'no-show';

/**
 * Provider booking detail `/provider/bookings/:id` — Slice 7.5.
 *
 * There is no provider-scoped `GET booking by id`, so the summary comes from the
 * provider's own list (`findBooking` scans newest-first) and `/history` is read
 * live. Times are converted with the profile's verified zone; the DTO has no
 * local fields.
 *
 * Confirm, complete and no-show each open a confirmation, post an empty body to
 * the lifecycle route, then refetch booking and history. The owning provider may
 * also cancel (any non-terminal booking, optional reason) and reschedule (real
 * availability slots from the public provider API, because the DTO carries
 * `serviceId` and the profile carries `slug`). A `409` is reported in Persian
 * without pretending the action worked, and a `403` renders the forbidden state.
 */
@Component({
  selector: 'app-provider-booking-detail-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Amount,
    Badge,
    Button,
    Card,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Select,
    Sheet,
    Skeleton,
    Textarea
  ],
  templateUrl: './booking-detail.html',
  styleUrl: './booking-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderBookingDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(ProviderBookingsApi);
  private readonly profileApi = inject(ProviderProfileApi);
  private readonly availabilityApi = inject(PublicBookingApi);
  private readonly auth = inject(AuthenticateService);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly booking = signal<ProviderBooking | null>(null);
  protected readonly history = signal<readonly BookingHistoryEntry[]>([]);
  protected readonly state = signal<DetailState>('loading');
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly running = signal<ActionKind | null>(null);
  protected readonly timeZone = signal<string | null>(null);

  protected readonly confirmOpen = signal(false);
  protected readonly completeOpen = signal(false);
  protected readonly noShowOpen = signal(false);

  protected readonly cancelOpen = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly cancelReason = new FormControl('', { nonNullable: true });

  protected readonly rescheduleOpen = signal(false);
  protected readonly rescheduling = signal(false);
  protected readonly rescheduleError = signal<string | null>(null);
  protected readonly rescheduleDate = new FormControl('', { nonNullable: true });
  protected readonly rescheduleReason = new FormControl('', { nonNullable: true });
  protected readonly dateOptions = signal<readonly SelectOption[]>([]);
  protected readonly slots = signal<readonly AvailableSlot[]>([]);
  protected readonly slotsLoading = signal(false);
  protected readonly slotsError = signal<string | null>(null);
  protected readonly selectedSlot = signal<AvailableSlot | null>(null);

  private readonly providerSlug = signal<string | null>(null);
  private bookingId = 0;

  protected readonly zoneLabel = computed(() => zoneNote(this.timeZone() !== null));

  protected readonly dateLabel = computed(() => {
    const booking = this.booking();

    return booking ? dateIn(booking.startAtUtc, this.timeZone()).text : '—';
  });

  protected readonly timeLabel = computed(() => {
    const booking = this.booking();

    if (!booking) {
      return '—';
    }

    return `${timeIn(booking.startAtUtc, this.timeZone()).text} تا ${
      timeIn(booking.endAtUtc, this.timeZone()).text
    }`;
  });

  protected readonly durationLabel = computed(() => {
    const booking = this.booking();

    if (!booking) {
      return '—';
    }

    const start = Date.parse(asUtcInstant(booking.startAtUtc) ?? '');
    const end = Date.parse(asUtcInstant(booking.endAtUtc) ?? '');

    if (Number.isNaN(start) || Number.isNaN(end) || end <= start) {
      return '—';
    }

    return `${toPersianDigits(Math.round((end - start) / 60000))} دقیقه`;
  });

  protected readonly createdAtLabel = computed(() => {
    const booking = this.booking();

    return booking ? dateTimeIn(booking.createdAt, this.timeZone()).text : '—';
  });

  protected readonly statusLabel = computed(() => {
    const booking = this.booking();

    return booking ? providerBookingStatusLabel(booking.status) : '';
  });

  protected readonly statusTone = computed(() => {
    const booking = this.booking();

    return booking ? providerBookingStatusTone(booking.status) : 'neutral';
  });

  protected readonly customerName = computed(() => {
    const booking = this.booking();

    return booking ? `${booking.customerFirstName} ${booking.customerLastName}`.trim() : '';
  });

  protected readonly canConfirm = computed(
    () =>
      this.booking()?.status === 'Pending' &&
      this.auth.hasPermission(PERMISSIONS.bookingsConfirmBooking)
  );

  protected readonly canComplete = computed(
    () =>
      this.booking()?.status === 'Confirmed' &&
      this.auth.hasPermission(PERMISSIONS.bookingsCompleteBooking)
  );

  protected readonly canMarkNoShow = computed(() => {
    const status = this.booking()?.status;

    return (
      (status === 'Pending' || status === 'Confirmed') &&
      this.auth.hasPermission(PERMISSIONS.bookingsMarkBookingAsNoShow)
    );
  });

  protected readonly canReadHistory = computed(() =>
    this.auth.hasPermission(PERMISSIONS.bookingsGetBookingHistory)
  );

  protected readonly canCancel = computed(() => {
    const booking = this.booking();

    return (
      !!booking &&
      !isTerminalStatus(booking.status) &&
      this.auth.hasPermission(PERMISSIONS.bookingsCancelBooking)
    );
  });

  protected readonly canReschedule = computed(() => {
    const booking = this.booking();

    return (
      !!booking &&
      !isTerminalStatus(booking.status) &&
      this.auth.hasPermission(PERMISSIONS.bookingsRescheduleBooking)
    );
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.state.set('not-found');
      return;
    }

    this.bookingId = id;
    this.load(false);

    this.rescheduleDate.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((date) => {
        if (this.rescheduleOpen() && date) {
          this.loadSlots(date);
        }
      });
  }

  protected load(refresh: boolean): void {
    if (!refresh) {
      this.state.set('loading');
    }

    this.error.set(null);

    forkJoin({
      profile: this.profileApi.getMyProfile().pipe(catchError(() => of(null))),
      booking: this.api.findBooking(this.bookingId),
      history: this.canReadHistory()
        ? this.api.getHistory(this.bookingId).pipe(catchError(() => of([])))
        : of([])
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ profile, booking, history }) => {
          this.timeZone.set(profile?.timeZoneId ?? null);
          this.providerSlug.set(profile?.slug ?? null);

          if (!booking) {
            this.state.set('not-found');
            return;
          }

          this.booking.set(booking);
          this.history.set(history);
          this.state.set('ready');
        },
        error: (error: unknown) => {
          const status = errorStatus(error);

          if (status === 403) {
            this.state.set('forbidden');
            return;
          }

          this.state.set('error');
          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected confirm(): void {
    this.runAction('confirm');
  }

  protected complete(): void {
    this.runAction('complete');
  }

  protected markNoShow(): void {
    this.runAction('no-show');
  }

  /* Cancel ---------------------------------------------------------------- */

  protected openCancel(): void {
    this.cancelReason.setValue('');
    this.actionError.set(null);
    this.cancelOpen.set(true);
  }

  protected confirmCancel(): void {
    if (this.cancelling()) {
      return;
    }

    this.cancelling.set(true);
    this.actionError.set(null);

    const reason = this.cancelReason.value.trim();

    this.api.cancel(this.bookingId, reason || null).subscribe({
      next: () => {
        this.cancelling.set(false);
        this.cancelOpen.set(false);
        this.snackbar.show('نوبت لغو شد.', { tone: 'success' });
        this.load(true);
      },
      error: (error: unknown) => {
        this.cancelling.set(false);

        if (errorStatus(error) === 403) {
          this.cancelOpen.set(false);
          this.state.set('forbidden');
          return;
        }

        this.actionError.set(
          errorStatus(error) === 409
            ? 'وضعیت این نوبت تغییر کرده است؛ صفحه را دوباره بارگذاری کنید.'
            : toApiErrorMessage(error)
        );
        this.load(true);
      }
    });
  }

  /* Reschedule ------------------------------------------------------------ */

  protected openReschedule(): void {
    const start = zoneTodayIso(this.timeZone());
    const options = Array.from({ length: 14 }, (_, index) => {
      const value = addDays(start, index);

      return { value, label: formatJalali(value, 'date') };
    });

    this.dateOptions.set(options);
    this.rescheduleReason.setValue('');
    this.rescheduleError.set(null);
    this.selectedSlot.set(null);
    this.rescheduleOpen.set(true);

    const first = options[0]?.value ?? start;

    this.rescheduleDate.setValue(first, { emitEvent: false });
    this.loadSlots(first);
  }

  protected slotLabel(slot: AvailableSlot): string {
    return formatTimeRange(slot.startTime, slot.endTime);
  }

  protected selectSlot(slot: AvailableSlot): void {
    this.selectedSlot.set(slot);
  }

  protected retrySlots(): void {
    this.loadSlots(this.rescheduleDate.value);
  }

  protected submitReschedule(): void {
    if (this.rescheduling()) {
      return;
    }

    const slot = this.selectedSlot();
    const slug = this.providerSlug();

    if (!slot) {
      this.rescheduleError.set('یک زمان آزاد انتخاب کنید.');
      return;
    }

    if (!slug) {
      this.rescheduleError.set('نشانی عمومی ارائه‌دهنده در دسترس نیست؛ دوباره تلاش کنید.');
      return;
    }

    this.rescheduling.set(true);
    this.rescheduleError.set(null);

    const reason = this.rescheduleReason.value.trim();

    this.api
      .reschedule(this.bookingId, {
        date: this.rescheduleDate.value,
        startTime: slot.startTime.slice(0, 5),
        reason: reason || null
      })
      .subscribe({
        next: () => {
          this.rescheduling.set(false);
          this.rescheduleOpen.set(false);
          this.snackbar.show('زمان نوبت تغییر کرد.', { tone: 'success' });
          this.load(true);
        },
        error: (error: unknown) => {
          this.rescheduling.set(false);
          this.rescheduleError.set(
            errorStatus(error) === 409
              ? 'این زمان آزاد نیست یا وضعیت نوبت تغییر کرده است؛ زمان دیگری انتخاب کنید.'
              : toApiErrorMessage(error)
          );
        }
      });
  }

  private loadSlots(date: string): void {
    const booking = this.booking();
    const slug = this.providerSlug();

    if (!booking || !slug || !date) {
      return;
    }

    this.slotsLoading.set(true);
    this.slotsError.set(null);
    this.slots.set([]);
    this.selectedSlot.set(null);

    this.availabilityApi.getAvailability(slug, booking.serviceId, date).subscribe({
      next: (availability) => {
        this.slotsLoading.set(false);
        this.slots.set(availability.slots);
      },
      error: (error: unknown) => {
        this.slotsLoading.set(false);
        this.slotsError.set(toApiErrorMessage(error));
      }
    });
  }

  protected actionLabel(entry: BookingHistoryEntry): string {
    return BOOKING_ACTION_LABELS[entry.action] ?? entry.action;
  }

  protected statusChange(entry: BookingHistoryEntry): string | null {
    if (!entry.previousStatus && !entry.newStatus) {
      return null;
    }

    const from = entry.previousStatus
      ? providerBookingStatusLabel(entry.previousStatus)
      : null;
    const to = entry.newStatus ? providerBookingStatusLabel(entry.newStatus) : null;

    if (from && to) {
      return `${from} ← ${to}`;
    }

    return to ?? from;
  }

  protected goBack(): void {
    void this.router.navigateByUrl('/provider/bookings');
  }

  private runAction(kind: ActionKind): void {
    if (this.running()) {
      return;
    }

    this.running.set(kind);
    this.actionError.set(null);

    const request =
      kind === 'confirm'
        ? this.api.confirm(this.bookingId)
        : kind === 'complete'
          ? this.api.complete(this.bookingId)
          : this.api.markNoShow(this.bookingId);

    request.subscribe({
      next: () => {
        this.running.set(null);
        this.confirmOpen.set(false);
        this.completeOpen.set(false);
        this.noShowOpen.set(false);
        this.snackbar.show(
          kind === 'confirm'
            ? 'نوبت تأیید شد.'
            : kind === 'complete'
              ? 'نوبت انجام‌شده ثبت شد.'
              : 'عدم حضور خریدار ثبت شد.',
          { tone: 'success' }
        );
        this.load(true);
      },
      error: (error: unknown) => {
        this.running.set(null);
        this.confirmOpen.set(false);
        this.completeOpen.set(false);
        this.noShowOpen.set(false);

        if (errorStatus(error) === 403) {
          this.state.set('forbidden');
          return;
        }

        this.actionError.set(
          errorStatus(error) === 409
            ? 'وضعیت این نوبت تغییر کرده است؛ صفحه را دوباره بارگذاری کنید.'
            : toApiErrorMessage(error)
        );
        this.load(true);
      }
    });
  }
}
