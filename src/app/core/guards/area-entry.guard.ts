import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';

import { AppArea } from '../auth/area-access.models';
import { CUSTOMER_HOME_PATH, PROVIDER_HOME_PATH } from '../auth/area-paths';

/**
 * Area entry — plan §25.4b.
 *
 * It handles only an area's bare root path (`/customer`, `/provider`): the
 * area's index is where the user belongs. It is deliberately not a dispatcher
 * between the two authenticated areas — a direct URL always wins, and neither
 * area is hidden behind the other.
 */
export function areaEntryGuard(area: AppArea): CanActivateFn {
  return () => {
    const router = inject(Router);

    void router.navigateByUrl(area === 'provider' ? PROVIDER_HOME_PATH : CUSTOMER_HOME_PATH);

    return false;
  };
}
