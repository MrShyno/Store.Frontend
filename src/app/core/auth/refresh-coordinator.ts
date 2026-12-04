import { Injectable, inject } from '@angular/core';
import { Observable, finalize, map, shareReplay } from 'rxjs';

import { AuthenticateService } from './auth-session.service';

/**
 * Single-flight refresh: concurrent 401s share one `RefreshToken` request.
 * With refresh-token rotation, N parallel refreshes would invalidate all but
 * one of the rotated tokens.
 */
@Injectable({ providedIn: 'root' })
export class RefreshCoordinator {
  private readonly authService = inject(AuthenticateService);

  private inFlight$: Observable<void> | null = null;

  refreshOnce(): Observable<void> {
    if (this.inFlight$) {
      return this.inFlight$;
    }

    this.inFlight$ = this.authService.refreshToken().pipe(
      map(() => undefined),
      finalize(() => {
        this.inFlight$ = null;
      }),
      shareReplay({ bufferSize: 1, refCount: false })
    );

    return this.inFlight$;
  }
}
