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
import { map, switchMap } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AreaAccessService } from '../../../core/auth/area-access.service';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Amount } from '../../../shared/ui/amount/amount';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Badge } from '../../../shared/ui/badge/badge';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { EmptyState } from '../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { Icon } from '../../../shared/ui/icon/icon';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { BookingFlowState } from '../booking-flow.state';
import { PublicBookingApi } from '../public-booking.api';
import { PublicService, PublicServiceProvider } from '../public-booking.models';

/** «۳۰ دقیقه» — Persian digits only, no unit conversion. */
export function durationLabel(minutes: number): string {
  return `${toPersianDigits(minutes)} دقیقه`;
}

/**
 * Public provider profile `/p/:slug` — Slice 7.1, Slice 7.7 CTA, plan §28.1,
 * §24.6b.
 *
 * Reads the two anonymous endpoints and renders the active provider's own
 * public projection. Prices are the services' advertised `minPrice`/`maxPrice`
 * in **each service's own currency** (§24.6e); the screen never presents them
 * as an online charge, and the closing note says who sets the final price.
 *
 * The secondary «گفت‌وگو با ارائه‌دهنده» CTA starts the direct conversation
 * through `POST /customer/conversations`. Signed out, it routes through login
 * with `/p/:slug` as `returnUrl`. Signed in, it is hidden when the account
 * lacks `conversationsCreateConversation` or is viewing its own provider
 * profile (the backend answers `409` for a self-conversation; that is mapped
 * to Persian too).
 *
 * States: skeleton, 404/inactive, empty service list, error with retry.
 */
@Component({
  selector: 'app-provider-page',
  standalone: true,
  imports: [
    Amount,
    Avatar,
    Badge,
    Button,
    Card,
    EmptyState,
    ErrorState,
    Icon,
    Skeleton
  ],
  templateUrl: './provider-page.html',
  styleUrl: './provider-page.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderPage implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly api = inject(PublicBookingApi);
  private readonly flow = inject(BookingFlowState);
  private readonly auth = inject(AuthenticateService);
  private readonly access = inject(AreaAccessService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly provider = signal<PublicServiceProvider | null>(null);
  protected readonly services = signal<readonly PublicService[]>([]);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly signedIn = signal(false);
  protected readonly startingConversation = signal(false);
  protected readonly conversationError = signal<string | null>(null);

  private readonly slugValue = signal('');

  private readonly ownsThisProfile = computed(() => {
    const profile = this.access.providerProfile();

    return profile !== null && profile.slug === this.slugValue();
  });

  protected readonly canStartConversation = computed(() => {
    if (!this.signedIn()) {
      return true;
    }

    if (!this.auth.hasPermission(PERMISSIONS.conversationsCreateConversation)) {
      return false;
    }

    return !this.ownsThisProfile();
  });

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug')?.trim() ?? '';

      if (!slug) {
        this.loading.set(false);
        this.notFound.set(true);
        return;
      }

      this.slugValue.set(slug);
      this.signedIn.set(this.auth.isLoggedIn());

      if (
        this.signedIn() &&
        this.auth.hasPermission(PERMISSIONS.conversationsCreateConversation)
      ) {
        this.access.ensureLoaded().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
      }

      this.load(slug);
    });
  }

  protected load(slug = this.slugValue()): void {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);
    this.conversationError.set(null);

    this.api
      .getProviderBySlug(slug)
      .pipe(
        switchMap((provider) =>
          this.api
            .getProviderServices(slug)
            .pipe(map((services) => ({ provider, services })))
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: ({ provider, services }) => {
          this.provider.set(provider);
          this.services.set(services);
          this.flow.setProvider(provider);
          this.loading.set(false);
        },
        error: (error: unknown) => {
          this.loading.set(false);
          this.provider.set(null);
          this.services.set([]);

          if (errorStatus(error) === 404) {
            this.notFound.set(true);
            return;
          }

          this.error.set(toApiErrorMessage(error));
        }
      });
  }

  protected startConversation(): void {
    const slug = this.slugValue();

    if (!slug || this.startingConversation()) {
      return;
    }

    if (!this.auth.isLoggedIn()) {
      this.signedIn.set(false);
      void this.router.navigateByUrl(
        `/auth/login?returnUrl=${encodeURIComponent(`/p/${slug}`)}`
      );
      return;
    }

    this.startingConversation.set(true);
    this.conversationError.set(null);

    this.api
      .startConversation(slug)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (conversation) => {
          this.startingConversation.set(false);
          void this.router.navigate(['/customer/messages', conversation.id]);
        },
        error: (error: unknown) => {
          this.startingConversation.set(false);

          const status = errorStatus(error);

          if (status === 401) {
            this.signedIn.set(false);
            void this.router.navigateByUrl(
              `/auth/login?returnUrl=${encodeURIComponent(`/p/${slug}`)}`
            );
            return;
          }

          if (status === 409) {
            this.conversationError.set('نمی‌توانید با خودتان گفت‌وگو شروع کنید.');
            return;
          }

          this.conversationError.set(toApiErrorMessage(error));
        }
      });
  }

  protected duration(service: PublicService): string {
    return durationLabel(service.durationMinutes);
  }

  /** `true` when the advertised range has two distinct endpoints. */
  protected hasRange(service: PublicService): boolean {
    return service.maxPrice > service.minPrice;
  }

  protected selectService(service: PublicService): void {
    this.flow.setService(service);

    void this.router.navigate(['/p', this.slugValue(), 'availability'], {
      queryParams: { serviceId: service.id }
    });
  }
}
