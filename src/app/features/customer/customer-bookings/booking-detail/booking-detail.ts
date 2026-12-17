import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, of, throwError } from 'rxjs';
import { catchError } from 'rxjs/operators';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../../core/permissions/permission-names';
import { formatJalali } from '../../../../shared/utils/calendar';
import { formatInstantForViewer } from '../../../../shared/utils/timezone';
import { normalizeDigits, toPersianDigits } from '../../../../shared/i18n/digits';
import { Amount } from '../../../../shared/ui/amount/amount';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { Select } from '../../../../shared/ui/select/select';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { Textarea } from '../../../../shared/ui/textarea/textarea';
import { BrowserRedirect } from '../../../../core/browser/browser-redirect';
import { BookingLookupService } from '../booking-lookup.service';
import { CustomerBookingsApi } from '../customer-bookings.api';
import {
  bookingActionLabel,
  bookingStatusLabel,
  bookingStatusTone,
  isTerminalStatus,
  paymentStatusLabel,
  paymentStatusTone
} from '../customer-bookings.labels';
import {
  BookingHistoryEntry,
  BookingPayment,
  CustomerBooking
} from '../customer-bookings.models';

type DetailState = 'loading' | 'ready' | 'not-found' | 'error' | 'forbidden';

const RESCHEDULE_DAYS = 14;
const TIME_RE = /^([01]?\d|2[0-3]):([0-5]\d)$/;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

/**
 * A UTC instant the API serialized without a designator.
 *
 * `startAtUtc`, `createdAt`, `expiresAt` and history instants are UTC by
 * contract, but `System.Text.Json` writes them without `Z` when the `Kind` is
 * unspecified, and `new Date("…T12:00:00")` would read them as phone-local.
 * Anything that already carries a zone is left untouched.
 */
export function asUtcInstant(value: string | null | undefined): string | null {
  if (!value) {
    return null;
  }

  return /(Z|[+-]\d{2}:?\d{2})$/.test(value) ? value : `${value}Z`;
}

/**
 * The provider's own calendar date, derived from the offset the API sent in
 * `startLocal` — never from the phone's zone and never from a fixed zone id.
 */
export function providerTodayIso(startLocal: string | null, now: Date = new Date()): string {
  const match = /([+-])(\d{2}):(\d{2})$/.exec(startLocal ?? '');
  const offsetMinutes = match
    ? (match[1] === '-' ? -1 : 1) * (Number(match[2]) * 60 + Number(match[3]))
    : 0;
  const shifted = new Date(now.getTime() + offsetMinutes * 60000);

  return `${shifted.getUTCFullYear()}-${pad(shifted.getUTCMonth() + 1)}-${pad(
    shifted.getUTCDate()
  )}`;
}

function addDays(iso: string, days: number): string {
  const [year, month, day] = iso.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day + days));

  return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * Customer booking detail `/customer/bookings/:id` — Slice 7.3.
 *
 * There is no `GET /customer/bookings/{id}` (plan §28.2 #1), so the appointment
 * summary comes from the customer's own list (`BookingLookupService`, cached
 * from the list row or scanned newest-first), while `/history` and `/payment`
 * are read live for that id. Nothing is invented: a booking the list does not
 * return renders the not-found state.
 *
 * Cancel and reschedule are server-owned: the page posts the minimal body,
 * re-reads booking, history and payment after success, and maps cutoff/conflict
 * answers to Persian without losing the user's input.
 */
@Component({
  selector: 'app-booking-detail-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Amount,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    ForbiddenState,
    Select,
    Sheet,
    Skeleton,
    TextField,
    Textarea
  ],
  templateUrl: './booking-detail.html',
  styleUrl: './booking-detail.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BookingDetailPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(CustomerBookingsApi);
  private readonly lookup = inject(BookingLookupService);
  private readonly auth = inject(AuthenticateService);
  private readonly redirect = inject(BrowserRedirect);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly booking = signal<CustomerBooking | null>(null);
  protected readonly payment = signal<BookingPayment | null>(null);
  protected readonly history = signal<readonly BookingHistoryEntry[]>([]);
  protected readonly state = signal<DetailState>('loading');
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly retrying = signal(false);

  protected readonly cancelOpen = signal(false);
  protected readonly cancelling = signal(false);
  protected readonly cancelReason = new FormControl('', { nonNullable: true });

  protected readonly rescheduleOpen = signal(false);
  protected readonly rescheduling = signal(false);
  protected readonly rescheduleError = signal<string | null>(null);
  protected readonly rescheduleDate = new FormControl('', { nonNullable: true });
  protected readonly rescheduleTime = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.pattern(TIME_RE)]
  });
  protected readonly rescheduleReason = new FormControl('', { nonNullable: true });
  protected readonly dateOptions = signal<readonly { value: string; label: string }[]>([]);

  private bookingId = 0;

  protected readonly dateLabel = computed(() =>
    formatJalali(this.booking()?.startLocal, 'date')
  );

  protected readonly timeRange = computed(() => {
    const booking = this.booking();

    if (!booking) {
      return '—';
    }

    return `${formatJalali(booking.startLocal, 'time')} تا ${formatJalali(
      booking.endLocal,
      'time'
    )}`;
  });

  protected readonly durationLabel = computed(() => {
    const booking = this.booking();

    return booking ? `${toPersianDigits(booking.durationMinutes)} دقیقه` : '—';
  });

  protected readonly statusLabel = computed(() => {
    const booking = this.booking();

    return booking ? bookingStatusLabel(booking.bookingStatus) : '';
  });

  protected readonly statusTone = computed(() =>
    this.booking() ? bookingStatusTone(this.booking()!.bookingStatus) : 'neutral'
  );

  protected readonly paymentLabel = computed(() =>
    paymentStatusLabel(this.payment()?.paymentStatus ?? null)
  );

  protected readonly paymentTone = computed(() => {
    const status = this.payment()?.paymentStatus;

    return status ? paymentStatusTone(status) : 'neutral';
  });

  protected readonly holdLabel = computed(() =>
    this.viewerTime(this.payment()?.expiresAt ?? null)
  );

  protected readonly canCancel = computed(() => {
    const booking = this.booking();

    return (
      !!booking &&
      !isTerminalStatus(booking.bookingStatus) &&
      this.auth.hasPermission(PERMISSIONS.bookingsCancelBooking)
    );
  });

  protected readonly canReschedule = computed(() => {
    const booking = this.booking();

    return (
      !!booking &&
      !isTerminalStatus(booking.bookingStatus) &&
      this.auth.hasPermission(PERMISSIONS.bookingsRescheduleBooking)
    );
  });

  /**
   * Retry is offered only while the booking still waits for payment, the last
   * attempt did not complete, and the server-side hold has not lapsed.
   * `RequiresReconciliation` never gets a retry (design system §11.2).
   */
  protected readonly canRetryPayment = computed(() => {
    const booking = this.booking();
    const payment = this.payment();

    if (!booking || booking.bookingStatus !== 'AwaitingPayment') {
      return false;
    }

    if (!this.auth.hasPermission(PERMISSIONS.paymentsRetryBookingPayment)) {
      return false;
    }

    if (payment?.isPaid || payment?.requiresReconciliation) {
      return false;
    }

    const expiresAt = asUtcInstant(payment?.expiresAt ?? null);
    const holdEnd = expiresAt ? Date.parse(expiresAt) : Number.NaN;

    return Number.isNaN(holdEnd) ? true : holdEnd > Date.now();
  });

  protected readonly timeError = computed(() => {
    const control = this.rescheduleTime;

    return control.touched && control.invalid ? 'ساعت را به شکل ۰۹:۳۰ وارد کنید.' : null;
  });

  ngOnInit(): void {
    const id = Number(this.route.snapshot.paramMap.get('id'));

    if (!Number.isInteger(id) || id <= 0) {
      this.state.set('not-found');
      return;
    }

    this.bookingId = id;
    this.load(false);
  }

  protected load(refresh: boolean): void {
    if (!refresh) {
      this.state.set('loading');
    }

    this.error.set(null);

    forkJoin({
      booking: this.lookup.find(this.bookingId, { refresh }),
      payment: this.api
        .getPayment(this.bookingId)
        .pipe(catchError((error: unknown) => this.optionalRead(error))),
      history: this.api.getHistory(this.bookingId)
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ booking, payment, history }) => {
          this.booking.set(booking);
          this.payment.set(payment);
          this.history.set(history);
          this.state.set('ready');
        },
        error: (error: unknown) => {
          const status = errorStatus(error);

          if (status === 403) {
            this.state.set('forbidden');
            return;
          }

          if (status === 404) {
            this.state.set('not-found');
            return;
          }

          this.state.set('error');
          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected viewerTime(value: string | null): string {
    return formatInstantForViewer(asUtcInstant(value), 'dateTime') ?? '—';
  }

  protected actionLabel(entry: BookingHistoryEntry): string {
    return bookingActionLabel(entry.action);
  }

  protected statusChange(entry: BookingHistoryEntry): string | null {
    if (!entry.previousStatus && !entry.newStatus) {
      return null;
    }

    const from = entry.previousStatus ? bookingStatusLabel(entry.previousStatus) : null;
    const to = entry.newStatus ? bookingStatusLabel(entry.newStatus) : null;

    if (from && to) {
      return `${from} ← ${to}`;
    }

    return to ?? from;
  }

  protected timeChange(entry: BookingHistoryEntry): string | null {
    if (!entry.previousStartAtUtc || !entry.newStartAtUtc) {
      return null;
    }

    return `${this.viewerTime(entry.previousStartAtUtc)} ← ${this.viewerTime(
      entry.newStartAtUtc
    )}`;
  }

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

    this.api.cancel(this.bookingId, { reason: reason || null }).subscribe({
      next: () => {
        this.cancelling.set(false);
        this.cancelOpen.set(false);
        this.snackbar.show('نوبت لغو شد.', { tone: 'success' });
        this.load(true);
      },
      error: (error: unknown) => {
        this.cancelling.set(false);
        this.cancelOpen.set(false);
        this.actionError.set(toApiErrorMessage(error));
      }
    });
  }

  protected openReschedule(): void {
    const booking = this.booking();

    if (!booking) {
      return;
    }

    const today = providerTodayIso(booking.startLocal);
    const options = Array.from({ length: RESCHEDULE_DAYS }, (_, index) => {
      const value = addDays(today, index);

      return { value, label: formatJalali(value, 'date') };
    });

    this.dateOptions.set(options);
    this.rescheduleDate.setValue(options[0]?.value ?? today);
    this.rescheduleTime.setValue(
      (booking.startLocal ?? '').slice(11, 16)
    );
    this.rescheduleReason.setValue('');
    this.rescheduleError.set(null);
    this.rescheduleOpen.set(true);
  }

  protected submitReschedule(): void {
    if (this.rescheduling()) {
      return;
    }

    this.rescheduleTime.setValue(normalizeDigits(this.rescheduleTime.value).trim());
    this.rescheduleTime.markAsTouched();

    if (this.rescheduleTime.invalid) {
      return;
    }

    const match = TIME_RE.exec(this.rescheduleTime.value);

    if (!match) {
      return;
    }

    this.rescheduling.set(true);
    this.rescheduleError.set(null);

    const reason = this.rescheduleReason.value.trim();

    this.api
      .reschedule(this.bookingId, {
        date: this.rescheduleDate.value,
        startTime: `${pad(Number(match[1]))}:${match[2]}`,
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
          this.rescheduleError.set(toApiErrorMessage(error));
        }
      });
  }

  protected retryPayment(): void {
    if (this.retrying()) {
      return;
    }

    this.retrying.set(true);
    this.actionError.set(null);

    this.api.retryPayment(this.bookingId).subscribe({
      next: (redirect) => {
        this.retrying.set(false);
        this.redirect.go(redirect.redirectUrl);
      },
      error: (error: unknown) => {
        this.retrying.set(false);
        this.actionError.set(toApiErrorMessage(error));
        this.load(true);
      }
    });
  }

  protected goToBookings(): void {
    void this.router.navigate(['/customer/bookings']);
  }

  protected goHome(): void {
    void this.router.navigateByUrl('/');
  }

  /** A missing payment attempt is `null`; a real failure propagates. */
  private optionalRead(error: unknown) {
    return errorStatus(error) === 404 ? of(null) : throwError(() => error);
  }
}
