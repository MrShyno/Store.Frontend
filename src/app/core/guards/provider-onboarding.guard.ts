import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';

import { AreaAccessService } from '../auth/area-access.service';

const PROVIDER_PROFILE_PATH = '/provider/profile';

/**
 * `/provider/onboarding` entry — plan §25.4a, design system §10.3.
 *
 * Onboarding is only for an account that owns no profile. A provider who opens
 * the URL (or bookmarks it) is sent to the profile page instead of being shown a
 * create form that would answer `409`. A network failure is not a redirect: the
 * form is allowed and the server remains the authority on `409`.
 */
export const providerOnboardingGuard: CanActivateFn = () => {
  const access = inject(AreaAccessService);
  const router = inject(Router);

  return access.ensureLoaded().pipe(
    map((state) => {
      if (state === 'provider') {
        void router.navigateByUrl(PROVIDER_PROFILE_PATH);
        return false;
      }

      return true;
    })
  );
};
