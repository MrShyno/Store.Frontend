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
import { forkJoin, map, switchMap } from 'rxjs';

import { ApiEnvelopeError } from '../public-booking.api';
import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { formatJalali } from '../../../shared/utils/calendar';
import { formatTimeOnly, formatTimeRange } from '../../../shared/utils/datetime';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Amount } from '../../../shared/ui/amount/amount';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import {
  BookingIntent,
  buildBookingLoginUrl,
  buildBookingRegisterUrl,
  parseBookingIntent,
  toHourMinute
} from '../booking-intent';
import { BookingFlowState } from '../booking-flow.state';
import { BrowserRedirect } from '../../../core/browser/browser-redirect';
import { PublicBookingApi } from '../public-booking.api';
import {
  AvailableSlot,
  PublicService,
  PublicServiceProvider
} from '../public-booking.models';

type BookingPhase = 'loading' | 'invalid' | 'error' | 'ready';

/**
 * Booking confirmation `/p/:slug/book` — Slice 7.2, plan §28.5, design system
 * §13.
 *
 * The URL is a prefill, never a reservation: every entry fetches the provider,
 * the service list and **fresh availability** for the requested date, and only
 * renders the confirm action when the backend still offers that exact start
 * time. Nothing is submitted automatically — the visitor must press the
 * primary action.
 *
 * Signed out, that action is a login detour that keeps the intent in
 * `returnUrl`; signed in, it posts the four verified fields and hands the
 * browser the gateway URL from `PaymentRedirectDTO`.
 */
@Component({
  selector: 'app-booking-page',
  standalone: true,
  imports: [Amount, Button, Card, EmptyState, ErrorState, Icon, Skeleton],
  templateUrl: './booking-page.html',
  styleUrl: './booking-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BookingPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(PublicBookingApi);
  private readonly flow = inject(BookingFlowState);
  private readonly auth = inject(AuthenticateService);
  private readonly redirect = inject(BrowserRedirect);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly provider = signal<PublicServiceProvider | null>(null);
  protected readonly service = signal<PublicService | null>(null);
  protected readonly intent = signal<BookingIntent | null>(null);
  protected readonly phase = signal<BookingPhase>('loading');
  protected readonly slotGone = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly submitError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly signedIn = signal(false);
  protected readonly selectedSlot = signal<AvailableSlot | null>(null);

  private intentValue: BookingIntent | null = null;

  protected readonly dateLabel = computed(() => formatJalali(this.intent()?.date, 'date'));

  protected readonly timeLabel = computed(() => {
    const slot = this.selectedSlot();

    return slot
      ? formatTimeRange(slot.startTime, slot.endTime)
      : formatTimeOnly(this.intent()?.startTime);
  });

  ngOnInit(): void {
    const slug = this.route.snapshot.paramMap.get('slug')?.trim() ?? '';
    const parsed = parseBookingIntent(slug, this.route.snapshot.queryParamMap);

    if (!parsed) {
      this.phase.set('invalid');
      return;
    }

    this.intentValue = parsed;
    this.intent.set(parsed);
    this.signedIn.set(this.auth.isLoggedIn());
    this.load();
  }

  protected duration(service: PublicService): string {
    return `${toPersianDigits(service.durationMinutes)} دقیقه`;
  }

  protected hasRange(service: PublicService): boolean {
    return service.maxPrice > service.minPrice;
  }

  /** Always re-reads the backend; never trusts the query or the flow state. */
  protected load(): void {
    const intent = this.intentValue;

    if (!intent) {
      return;
    }

    this.phase.set('loading');
    this.error.set(null);
    this.slotGone.set(false);
    this.selectedSlot.set(null);

    forkJoin({
      provider: this.api.getProviderBySlug(intent.slug),
      services: this.api.getProviderServices(intent.slug)
    })
      .pipe(
        switchMap(({ provider, services }) => {
          const service = services.find((candidate) => candidate.id === intent.serviceId);

          if (!service) {
            throw new ApiEnvelopeError(404, '');
          }

          this.provider.set(provider);
          this.service.set(service);
          this.flow.setProvider(provider);
          this.flow.setService(service);
          this.flow.setDate(intent.date);

          return this.api
            .getAvailability(intent.slug, intent.serviceId, intent.date)
            .pipe(map((availability) => ({ service, slots: availability.slots })));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ({ slots }) => {
          const match =
            slots.find((slot) => toHourMinute(slot.startTime) === intent.startTime) ?? null;

          this.phase.set('ready');
          this.selectedSlot.set(match);
          this.slotGone.set(match === null);
          this.flow.setSlot(match);
        },
        error: (error: unknown) => {
          if (errorStatus(error) === 404) {
            this.phase.set('invalid');
            return;
          }

          this.phase.set('error');
          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected submit(): void {
    const intent = this.intentValue;

    if (!intent || this.submitting() || this.slotGone()) {
      return;
    }

    if (!this.auth.isLoggedIn()) {
      this.signedIn.set(false);
      void this.router.navigateByUrl(buildBookingLoginUrl(intent));
      return;
    }

    this.submitting.set(true);
    this.submitError.set(null);

    this.api
      .createBooking({
        providerSlug: intent.slug,
        serviceId: intent.serviceId,
        date: intent.date,
        startTime: intent.startTime
      })
      .subscribe({
        next: (payment) => {
          this.submitting.set(false);
          this.redirect.go(payment.redirectUrl);
        },
        error: (error: unknown) => {
          this.submitting.set(false);

          const status = errorStatus(error);

          if (status === 409) {
            this.slotGone.set(true);
            this.selectedSlot.set(null);
            return;
          }

          if (status === 401) {
            this.signedIn.set(false);
            void this.router.navigateByUrl(buildBookingLoginUrl(intent));
            return;
          }

          this.submitError.set(toApiErrorMessage(error));
        }
      });
  }

  protected goToLogin(): void {
    const intent = this.intentValue;

    if (intent) {
      void this.router.navigateByUrl(buildBookingLoginUrl(intent));
    }
  }

  protected goToRegister(): void {
    const intent = this.intentValue;

    if (intent) {
      void this.router.navigateByUrl(buildBookingRegisterUrl(intent));
    }
  }

  protected goToTime(): void {
    const intent = this.intentValue;

    if (!intent) {
      return;
    }

    void this.router.navigate(['/p', intent.slug, 'availability'], {
      queryParams: { serviceId: intent.serviceId, date: intent.date }
    });
  }

  protected goToProvider(): void {
    const slug = this.intentValue?.slug ?? this.route.snapshot.paramMap.get('slug');

    if (slug) {
      void this.router.navigate(['/p', slug]);
    }
  }
}
