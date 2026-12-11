import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpContext } from '@angular/common/http';
import {
  Observable,
  catchError,
  finalize,
  map,
  of,
  shareReplay
} from 'rxjs';
import { Router } from '@angular/router';

import { HttpService } from '../api/http.service';
import { SILENT_HTTP_ERRORS } from '../api/http-context';
import { errorStatus } from '../api/api-error';
import { AuthenticateService } from './auth-session.service';
import { CUSTOMER_HOME_PATH, PROVIDER_HOME_PATH } from './area-paths';
import {
  AppArea,
  AreaAccessState,
  ServiceProviderProfileDTO,
  isProviderProfile
} from './area-access.models';

/** The one `admin/*` call `core` is allowed to make (plan §25.4a). */
const PROVIDER_PROFILE_ENDPOINT = 'admin/ServiceProvider/GetMyProfile';

/**
 * Provider capability probe — design system §10.1, plan §25.4a.
 *
 * A provider is identified by owning a profile, never by a role or permission:
 * the seeded `User` role holds every provider permission. The probe runs once
 * per session, caches `provider` / `customer-only` and clears whenever the
 * authenticated user changes (login or logout), so the account sheet and the
 * provider guard always read the same answer.
 *
 * Failures stay honest: a `404` is `customer-only` (the documented answer), a
 * `403` is `forbidden`, and a network failure is `error` — retryable through
 * `ensureLoaded(true)`, never a permanent denial. The request carries
 * `SILENT_HTTP_ERRORS`, so a `404` raises no toast.
 */
@Injectable({ providedIn: 'root' })
export class AreaAccessService {
  private readonly http = inject(HttpService);
  private readonly auth = inject(AuthenticateService);
  private readonly router = inject(Router);

  private readonly profile = signal<ServiceProviderProfileDTO | null>(null);
  private readonly state = signal<AreaAccessState>('unknown');

  private request$: Observable<AreaAccessState> | null = null;
  private sessionUserId: number | null = null;

  /** The probe result, or `null` when the account owns no profile. */
  readonly providerProfile = this.profile.asReadonly();
  readonly providerProfileState = this.state.asReadonly();
  readonly hasProviderProfile = computed(() => this.state() === 'provider');

  constructor() {
    this.auth.currentUser$.subscribe((user) => {
      const userId = user?.id ?? null;
      const sessionChanged = userId !== this.sessionUserId;
      // A logout emits `null`; the cache must go even when this service never
      // saw the matching login (e.g. it was created after a page reload).
      const sessionEnded = userId === null && this.state() !== 'unknown';

      if (sessionChanged || sessionEnded) {
        this.sessionUserId = userId;
        this.invalidate();
      }
    });
  }

  /**
   * Resolves the tri-state, probing at most once per session. `retry` is the
   * only way to re-probe after `error`, and is what the retry row calls.
   */
  ensureLoaded(retry = false): Observable<AreaAccessState> {
    const state = this.state();

    if (state === 'provider' || state === 'customer-only' || state === 'forbidden') {
      return of(state);
    }

    if (this.request$) {
      return this.request$;
    }

    if (state === 'error' && !retry) {
      return of(state);
    }

    this.state.set('unknown');

    this.request$ = this.http
      .get<unknown>(
        PROVIDER_PROFILE_ENDPOINT,
        undefined,
        new HttpContext().set(SILENT_HTTP_ERRORS, true)
      )
      .pipe(
        map((response) => this.applyResponse(response)),
        catchError((error: unknown) => of(this.applyError(error))),
        finalize(() => {
          this.request$ = null;
        }),
        shareReplay({ bufferSize: 1, refCount: false })
      );

    return this.request$;
  }

  /** Forgets the cached answer; the next `ensureLoaded()` probes again. */
  invalidate(): void {
    this.request$ = null;
    this.profile.set(null);
    this.state.set('unknown');
  }

  /** Switching areas is a plain navigation; no state is carried across. */
  switchTo(area: AppArea): Promise<boolean> {
    return this.router.navigate([area === 'provider' ? PROVIDER_HOME_PATH : CUSTOMER_HOME_PATH]);
  }

  private applyResponse(response: unknown): AreaAccessState {
    const envelope =
      response && typeof response === 'object'
        ? (response as { data?: unknown; isSuccess?: unknown })
        : null;

    if (envelope?.isSuccess === false) {
      return this.settle(null, 'error');
    }

    const payload = envelope && 'data' in envelope ? envelope.data : response;

    if (!isProviderProfile(payload)) {
      // A successful answer without a profile means the account simply has
      // none — the same state as the API's documented 404.
      return this.settle(null, 'customer-only');
    }

    return this.settle(payload, 'provider');
  }

  private applyError(error: unknown): AreaAccessState {
    const status = errorStatus(error);
    const next: AreaAccessState =
      status === 404 ? 'customer-only' : status === 403 ? 'forbidden' : 'error';

    return this.settle(null, next);
  }

  private settle(
    profile: ServiceProviderProfileDTO | null,
    state: AreaAccessState
  ): AreaAccessState {
    this.profile.set(profile);
    this.state.set(state);

    return state;
  }
}
