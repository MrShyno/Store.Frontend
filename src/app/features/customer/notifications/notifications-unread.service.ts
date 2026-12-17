import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { catchError, finalize, of } from 'rxjs';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { NotificationsApi } from './notifications.api';

/**
 * Shared unread counter — plan §30.1/§30.2.
 *
 * Notifications are pull-based (`guide §9.5`): there is no real-time push, so
 * this facade refreshes on session start, on window focus and when the page
 * becomes visible, and again after a read action. It never fetches on the
 * layout's behalf; `CustomerLayout` only reads `unreadCount`.
 *
 * A failed background read keeps the last known value and raises no toast
 * (`SILENT_HTTP_ERRORS` lives in the API). Logout clears the count to `0`.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsUnreadService {
  private readonly api = inject(NotificationsApi);
  private readonly auth = inject(AuthenticateService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly count = signal(0);
  private inFlight = false;

  /** The badge value; `0` hides it. */
  readonly unreadCount = this.count.asReadonly();

  constructor() {
    this.auth.currentUser$
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((user) => {
        if (!user) {
          this.count.set(0);
          return;
        }

        this.refresh();
      });

    if (typeof window === 'undefined' || typeof document === 'undefined') {
      return;
    }

    const onFocus = (): void => this.refresh();
    const onVisibility = (): void => {
      if (document.visibilityState !== 'hidden') {
        this.refresh();
      }
    };

    window.addEventListener('focus', onFocus);
    document.addEventListener('visibilitychange', onVisibility);

    this.destroyRef.onDestroy(() => {
      window.removeEventListener('focus', onFocus);
      document.removeEventListener('visibilitychange', onVisibility);
    });
  }

  /** Reads the server count; a failure leaves the last value untouched. */
  refresh(): void {
    if (!this.auth.isLoggedIn() || this.inFlight) {
      return;
    }

    if (!this.auth.hasPermission(PERMISSIONS.notificationsGetUnreadCount)) {
      return;
    }

    this.inFlight = true;

    this.api
      .getUnreadCount()
      .pipe(
        catchError(() => of(null)),
        finalize(() => {
          this.inFlight = false;
        })
      )
      .subscribe((count) => {
        if (count !== null && count >= 0) {
          this.count.set(count);
        }
      });
  }
}
