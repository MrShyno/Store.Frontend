import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { vi } from 'vitest';

import { providerProfileGuard } from './provider-profile.guard';
import { AreaAccessService } from '../auth/area-access.service';
import { ToastService } from '../services/toast.service';

describe('providerProfileGuard (§32.3 #11)', () => {
  const access = { ensureLoaded: vi.fn() };
  const router = { navigateByUrl: vi.fn() };
  const toast = { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() };

  const run = () =>
    TestBed.runInInjectionContext(() =>
      providerProfileGuard({} as never, {} as never)
    ) as Observable<boolean>;

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        { provide: AreaAccessService, useValue: access },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast }
      ]
    });
  });

  it('allows a caller who owns a profile', async () => {
    access.ensureLoaded.mockReturnValue(of('provider'));

    await expect(firstValueFrom(run())).resolves.toBe(true);
    expect(access.ensureLoaded).toHaveBeenCalledWith();
    expect(router.navigateByUrl).not.toHaveBeenCalled();
  });

  it('sends a customer-only account to onboarding', async () => {
    access.ensureLoaded.mockReturnValue(of('customer-only'));

    await expect(firstValueFrom(run())).resolves.toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/provider/onboarding');
  });

  it('denies with the permission state on 403', async () => {
    access.ensureLoaded.mockReturnValue(of('forbidden'));

    await expect(firstValueFrom(run())).resolves.toBe(false);
    expect(toast.warning).toHaveBeenCalledWith('شما دسترسی لازم را ندارید', 'دسترسی محدود');
    expect(router.navigateByUrl).toHaveBeenCalledWith('/customer/bookings');
  });

  it('does not deny on a network failure', async () => {
    access.ensureLoaded.mockReturnValue(of('error'));

    await expect(firstValueFrom(run())).resolves.toBe(true);
    expect(router.navigateByUrl).not.toHaveBeenCalled();
    expect(toast.warning).not.toHaveBeenCalled();
  });
});
