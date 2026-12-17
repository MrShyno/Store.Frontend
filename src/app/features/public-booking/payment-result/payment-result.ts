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

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { formatJalali } from '../../../shared/utils/calendar';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { Amount } from '../../../shared/ui/amount/amount';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { Spinner } from '../../../shared/ui/spinner/spinner';
import { PublicBookingApi } from '../public-booking.api';
import { PaymentResult } from '../public-booking.models';

export type PaymentResultState =
  | 'loading'
  | 'invalid'
  | 'error'
  | 'paid'
  | 'pending'
  | 'reconciliation'
  | 'failed'
  | 'expired'
  | 'cancelled'
  | 'unknown';

/** ~3 s interval and ≤ 60 s total () — design system §11.2 rule 3. */
const POLL_INTERVAL_MS = 3000;
const POLL_LIMIT = 20;

/**
 * Payment result `/payment/result?reference=…` — Slice 7.2, plan §28.4,
 * design system §11.
 *
 * The URL identifies an attempt; it never proves an outcome. Every state is
 * read from `PaymentResultDTO` and the `error=invalid` parameter only adds a
 * copy hint. Polling exists only while the attempt is open: it pauses when the
 * tab is hidden, stops at the first terminal state, and after ~60 s becomes
 * the under-review copy with a manual «بررسی دوباره».
 */
@Component({
  selector: 'app-payment-result-page',
  standalone: true,
  imports: [Amount, Badge, Button, EmptyState, ErrorState, Icon, Skeleton, Spinner],
  templateUrl: './payment-result.html',
  styleUrl: './payment-result.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PaymentResultPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(PublicBookingApi);
  private readonly auth = inject(AuthenticateService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly loading = signal(true);
  protected readonly invalid = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly result = signal<PaymentResult | null>(null);
  protected readonly pollExhausted = signal(false);
  protected readonly signedIn = signal(this.auth.isLoggedIn());
  /** `error=invalid` is a copy hint only; it never changes the state. */
  protected readonly callbackHint = signal(false);

  private reference = '';
  private polling = false;
  private polls = 0;
  private timer: number | null = null;

  private readonly onVisibilityChange = (): void => {
    if (!document.hidden && this.polling && this.timer === null) {
      this.schedule();
    }
  };

  protected readonly state = computed<PaymentResultState>(() => {
    if (this.loading()) {
      return 'loading';
    }

    if (this.invalid()) {
      return 'invalid';
    }

    if (this.error()) {
      return 'error';
    }

    const result = this.result();

    if (!result) {
      return 'loading';
    }

    if (result.isPaid) {
      return 'paid';
    }

    if (result.requiresReconciliation) {
      return 'reconciliation';
    }

    if (result.isPending) {
      return 'pending';
    }

    if (result.paymentStatus === 'Failed') {
      return 'failed';
    }

    if (result.paymentStatus === 'Expired') {
      return 'expired';
    }

    if (result.paymentStatus === 'Cancelled' || result.bookingStatus === 'Cancelled') {
      return 'cancelled';
    }

    return 'unknown';
  });

  protected readonly verifiedLabel = computed(() => {
    const verifiedAt = this.result()?.verifiedAt;

    return (
      formatInstantForViewer(verifiedAt, 'dateTime') ?? formatJalali(verifiedAt, 'dateTime')
    );
  });

  ngOnInit(): void {
    document.addEventListener('visibilitychange', this.onVisibilityChange);
    this.destroyRef.onDestroy(() => {
      this.stopPolling();
      document.removeEventListener('visibilitychange', this.onVisibilityChange);
    });

    this.callbackHint.set(this.route.snapshot.queryParamMap.get('error') === 'invalid');
    this.reference = this.route.snapshot.queryParamMap.get('reference')?.trim() ?? '';

    if (!this.reference) {
      this.invalid.set(true);
      this.loading.set(false);
      return;
    }

    this.load(false);
  }

  protected again(): void {
    this.pollExhausted.set(false);
    this.load(false);
  }

  protected goToBookings(): void {
    void this.router.navigate(['/customer/bookings']);
  }

  protected goHome(): void {
    void this.router.navigateByUrl('/');
  }

  private load(isPoll: boolean): void {
    if (!isPoll) {
      this.loading.set(true);
      this.error.set(null);
    }

    this.api.getPaymentStatus(this.reference).subscribe({
      next: (result) => {
        this.result.set(result);
        this.loading.set(false);

        if (result.isPending) {
          this.startPolling();
        } else {
          this.stopPolling();
        }
      },
      error: (error: unknown) => {
        this.loading.set(false);

        if (errorStatus(error) === 404) {
          this.stopPolling();
          this.invalid.set(true);
          return;
        }

        this.error.set(toApiErrorMessage(error));
      }
    });
  }

  private startPolling(): void {
    if (this.polling || this.pollExhausted()) {
      return;
    }

    this.polling = true;
    this.polls = 0;
    this.schedule();
  }

  private schedule(): void {
    this.timer = window.setTimeout(() => {
      this.timer = null;

      if (!this.polling) {
        return;
      }

      // Hidden tab: wait for `visibilitychange` instead of polling unseen.
      if (document.hidden) {
        return;
      }

      if (this.polls >= POLL_LIMIT) {
        this.stopPolling();
        this.pollExhausted.set(true);
        return;
      }

      this.polls += 1;
      this.load(true);

      if (this.polling) {
        this.schedule();
      }
    }, POLL_INTERVAL_MS);
  }

  private stopPolling(): void {
    this.polling = false;

    if (this.timer !== null) {
      window.clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
