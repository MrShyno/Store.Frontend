import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { AreaAccessService } from '../auth/area-access.service';
import { CUSTOMER_HOME_PATH, PROVIDER_ONBOARDING_PATH } from '../auth/area-paths';
import { ToastService } from '../services/toast.service';

/**
 * `/provider/**` entry — plan §25.4a, §32.3 #11.
 *
 * `200` (a profile exists) allows the area, even when the profile is inactive:
 * activation is a banner inside the area, not a gate. A `404` sends the account
 * to onboarding (its only discovery path is the account sheet, §10.3); a `403`
 * denies with the permission state. A network failure is *not* a denial — the
 * page renders its own error state and the account sheet offers a retry.
 */
export const providerProfileGuard: CanActivateFn = () => {
  const access = inject(AreaAccessService);
  const router = inject(Router);
  const toast = inject(ToastService);

  return access.ensureLoaded().pipe(
    map((state) => {
      switch (state) {
        case 'provider':
          return true;

        case 'customer-only':
          void router.navigateByUrl(PROVIDER_ONBOARDING_PATH);
          return false;

        case 'forbidden':
          toast.warning('شما دسترسی لازم را ندارید', 'دسترسی محدود');
          void router.navigateByUrl(CUSTOMER_HOME_PATH);
          return false;

        default:
          // `unknown` (probe owned elsewhere) or `error`: never deny permanently.
          return true;
      }
    })
  );
};
