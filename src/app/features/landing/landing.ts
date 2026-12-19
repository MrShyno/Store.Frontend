import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  input
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { Params, RouterLink } from '@angular/router';

import { AreaAccessService } from '../../core/auth/area-access.service';
import { AuthenticateService } from '../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../core/config/app-identity';
import { APP_SETTINGS } from '../../core/config/app-settings';
import { LandingCta, LandingSecondaryLink } from './landing.models';
import { LandingCtaBand } from './landing-cta';
import { LandingExperience } from './landing-experience';
import { LandingFaq } from './landing-faq';
import { LandingFeatures } from './landing-features';
import { LandingFooter } from './landing-footer';
import { LandingHero } from './landing-hero';

/**
 * Public landing page at `/` — Slice 8.1, ADR-20.
 *
 * The only full-width desktop+mobile screen in the app: it does not compose
 * `app-shell-frame`, defines its `--landing-*` tokens on its own host, and
 * keeps every rule scoped to `features/landing/`. All app screens stay inside
 * the 480 px mobile column. The page is split into small child components so
 * no single stylesheet grows past the 4 kB budget.
 *
 * Guests make no API calls: the provider probe starts only for a signed-in
 * user. Motion is compositor-only: one passive scroll listener throttled with
 * requestAnimationFrame updates the single `--landing-parallax` custom
 * property while the Hero is in view, and one IntersectionObserver reveals
 * grouped content once (`threshold: 0.15`, `unobserve` after reveal).
 * `prefers-reduced-motion: reduce` skips both and shows all content at once.
 */
@Component({
  selector: 'app-landing-page',
  standalone: true,
  imports: [
    RouterLink,
    LandingHero,
    LandingExperience,
    LandingFeatures,
    LandingFaq,
    LandingCtaBand,
    LandingFooter
  ],
  templateUrl: './landing.html',
  styleUrl: './landing.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingPage implements AfterViewInit {
  private readonly auth = inject(AuthenticateService);
  private readonly access = inject(AreaAccessService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly user = toSignal(this.auth.currentUser$, {
    initialValue: this.auth.getCurrentUser()
  });

  protected readonly appName = APP_IDENTITY.displayName;
  protected readonly demoProviderSlug = input<string | null>(APP_SETTINGS.demoProviderSlug);

  protected readonly signedIn = computed(() => this.user() !== null);

  private readonly providerState = this.access.providerProfileState;
  private readonly isProvider = computed(
    () => this.signedIn() && this.providerState() === 'provider'
  );

  protected readonly registerQueryParams: Params = { returnUrl: '/provider/onboarding' };

  protected readonly primaryCta = computed<LandingCta>(() => {
    if (!this.signedIn()) {
      return {
        label: 'صفحه نوبت‌دهی خودت رو بساز',
        link: '/auth/register',
        queryParams: this.registerQueryParams
      };
    }

    if (this.isProvider()) {
      return {
        label: 'رفتن به پنل ارائه‌دهنده',
        link: '/provider/bookings',
        queryParams: null
      };
    }

    return {
      label: 'صفحه نوبت‌دهی خودت رو بساز',
      link: '/provider/onboarding',
      queryParams: null
    };
  });

  protected readonly finalSecondary = computed<LandingSecondaryLink>(() =>
    this.signedIn()
      ? { label: 'رفتن به حساب من', link: '/customer/bookings' }
      : { label: 'ورود به حساب', link: '/auth/login' }
  );

  private readonly demoSlug = computed(() => (this.demoProviderSlug() ?? '').trim());

  protected readonly demoPath = computed(() => {
    const slug = this.demoSlug();

    return slug ? `/p/${encodeURIComponent(slug)}` : null;
  });

  private observer: IntersectionObserver | null = null;
  private rafId: number | null = null;

  private readonly onScroll = (): void => {
    if (typeof window.requestAnimationFrame !== 'function') {
      this.updateParallax();
      return;
    }

    if (this.rafId !== null) {
      return;
    }

    this.rafId = window.requestAnimationFrame(() => {
      this.rafId = null;
      this.updateParallax();
    });
  };

  constructor() {
    effect(() => {
      // Guests stay completely silent: only a signed-in user probes the provider profile.
      if (this.signedIn() && this.providerState() === 'unknown') {
        this.access
          .ensureLoaded()
          .pipe(takeUntilDestroyed(this.destroyRef))
          .subscribe();
      }
    });
  }

  ngAfterViewInit(): void {
    this.destroyRef.onDestroy(() => this.teardown());

    if (typeof window === 'undefined' || this.prefersReducedMotion()) {
      this.revealAll();
      return;
    }

    this.setupReveal();
    this.setupParallax();
  }

  protected scrollToSection(id: string): void {
    if (typeof document === 'undefined') {
      return;
    }

    const target = document.getElementById(id);

    if (!target) {
      return;
    }

    if (typeof target.scrollIntoView === 'function') {
      target.scrollIntoView({
        behavior: this.prefersReducedMotion() ? 'auto' : 'smooth',
        block: 'start'
      });
    }
  }

  protected onAnchorClick(event: Event, id: string): void {
    event.preventDefault();
    this.scrollToSection(id);
  }

  private prefersReducedMotion(): boolean {
    return (
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  private revealAll(): void {
    this.host.nativeElement
      .querySelectorAll<HTMLElement>('.landing-reveal')
      .forEach((element) => element.classList.add('is-visible'));
  }

  private setupReveal(): void {
    const elements = Array.from(
      this.host.nativeElement.querySelectorAll<HTMLElement>('.landing-reveal')
    );

    if (typeof IntersectionObserver === 'undefined') {
      elements.forEach((element) => element.classList.add('is-visible'));
      return;
    }

    this.observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) {
            continue;
          }

          entry.target.classList.add('is-visible');
          this.observer?.unobserve(entry.target);
        }
      },
      { threshold: 0.15 }
    );

    elements.forEach((element) => this.observer?.observe(element));
  }

  private setupParallax(): void {
    window.addEventListener('scroll', this.onScroll, { passive: true });
    this.onScroll();
  }

  private updateParallax(): void {
    const hero = this.host.nativeElement.querySelector<HTMLElement>('.landing-hero');

    if (!hero) {
      return;
    }

    const rect = hero.getBoundingClientRect();
    const viewport = window.innerHeight || document.documentElement.clientHeight;

    // Only while Hero is in view.
    if (rect.bottom <= 0 || rect.top >= viewport) {
      return;
    }

    const mobile = window.innerWidth < 768;
    const maxShift = mobile ? 0 : 22;
    const progress = Math.min(1, Math.max(0, -rect.top / Math.max(rect.height, 1)));

    hero.style.setProperty('--landing-parallax', `${(progress * maxShift).toFixed(2)}px`);
  }

  private teardown(): void {
    if (typeof window !== 'undefined') {
      window.removeEventListener('scroll', this.onScroll);

      if (this.rafId !== null && typeof window.cancelAnimationFrame === 'function') {
        window.cancelAnimationFrame(this.rafId);
      }
    }

    this.rafId = null;
    this.observer?.disconnect();
    this.observer = null;
  }
}
