import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { vi } from 'vitest';

import { AreaAccessService } from '../auth/area-access.service';
import { providerOnboardingGuard } from './provider-onboarding.guard';

describe('providerOnboardingGuard', () => {
  let access: { ensureLoaded: ReturnType<typeof vi.fn> };
  let router: { navigateByUrl: ReturnType<typeof vi.fn> };

  beforeEach(() => {
    access = { ensureLoaded: vi.fn(() => of('customer')) };
    router = { navigateByUrl: vi.fn(() => Promise.resolve(true)) };

    TestBed.configureTestingModule({
      providers: [
        { provide: AreaAccessService, useValue: access },
        { provide: Router, useValue: router }
      ]
    });
  });

  const run = () =>
    firstValueFrom(
      TestBed.runInInjectionContext(
        () => providerOnboardingGuard({} as never, {} as never) as Observable<boolean | UrlTree>
      )
    );

  it('lets an account without a profile open the form', async () => {
    await expect(run()).resolves.toBe(true);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('sends an existing provider to the profile page', async () => {
    access.ensureLoaded.mockReturnValue(of('provider'));

    await expect(run()).resolves.toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/provider/profile');
  });
});
