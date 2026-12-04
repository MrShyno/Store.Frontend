import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthenticateService } from '../auth/auth-session.service';
import { RefreshCoordinator } from '../auth/refresh-coordinator';

export const authenticateInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthenticateService);
  const router = inject(Router);
  const refreshCoordinator = inject(RefreshCoordinator);

  // The refresh request is never itself refreshed.
  if (req.url.includes('Authentication/RefreshToken')) {
    return next(req);
  }

  // A 401 from logout means the session is already gone; refreshing it would
  // resurrect the session we are trying to end.
  const isLogoutRequest = req.url.includes('Authentication/Logout');

  return next(req).pipe(
    catchError((error) => {
      if (error.status !== 401) {
        return throwError(() => error);
      }

      if (isLogoutRequest) {
        return throwError(() => error);
      }

      return refreshCoordinator.refreshOnce().pipe(
        // Only a failed refresh ends the session.
        catchError((refreshError) => {
          authService.logout().subscribe({
            error: () => undefined
          });
          router.navigate(['/auth/login']);
          return throwError(() => refreshError);
        }),
        // The retry runs downstream of this interceptor, so a second 401 from
        // it propagates to the caller instead of starting another refresh.
        switchMap(() => next(req))
      );
    })
  );
};
