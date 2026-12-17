import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { map, switchMap } from 'rxjs';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Amount } from '../../../shared/ui/amount/amount';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Badge } from '../../../shared/ui/badge/badge';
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
 * Public provider profile `/p/:slug` — Slice 7.1, plan §28.1, §24.6b.
 *
 * Reads the two anonymous endpoints and renders the active provider's own
 * public projection. Prices are the services' advertised `minPrice`/`maxPrice`
 * in **each service's own currency** (§24.6e); the screen never presents them
 * as an online charge, and the closing note says who sets the final price.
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
  private readonly destroyRef = inject(DestroyRef);

  protected readonly provider = signal<PublicServiceProvider | null>(null);
  protected readonly services = signal<readonly PublicService[]>([]);
  protected readonly loading = signal(true);
  protected readonly notFound = signal(false);
  protected readonly error = signal<string | null>(null);

  private slug = '';

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const slug = params.get('slug')?.trim() ?? '';

      if (!slug) {
        this.loading.set(false);
        this.notFound.set(true);
        return;
      }

      this.slug = slug;
      this.load(slug);
    });
  }

  protected load(slug = this.slug): void {
    this.loading.set(true);
    this.error.set(null);
    this.notFound.set(false);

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

  protected duration(service: PublicService): string {
    return durationLabel(service.durationMinutes);
  }

  /** `true` when the advertised range has two distinct endpoints. */
  protected hasRange(service: PublicService): boolean {
    return service.maxPrice > service.minPrice;
  }

  protected selectService(service: PublicService): void {
    this.flow.setService(service);

    void this.router.navigate(['/p', this.slug, 'availability'], {
      queryParams: { serviceId: service.id }
    });
  }
}
