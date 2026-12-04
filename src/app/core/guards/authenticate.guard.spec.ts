import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { authenticateGuard } from './authenticate.guard';
import { AuthenticateService } from '../auth/auth-session.service';

describe('authenticateGuard (characterization)', () => {
  const authService = {
    isLoggedIn: vi.fn(),
    fetchUserWithRolePermissions: vi.fn()
  };
  const router = { navigate: vi.fn() };

  const runGuard = () =>
    TestBed.runInInjectionContext(() =>
      authenticateGuard({} as never, {} as never)
    );

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthenticateService, useValue: authService },
        { provide: Router, useValue: router }
      ]
    });
  });

  it('allows navigation when the current user is already loaded', async () => {
    authService.isLoggedIn.mockReturnValue(true);

    await expect(Promise.resolve(runGuard())).resolves.toBe(true);
    expect(authService.fetchUserWithRolePermissions).not.toHaveBeenCalled();
  });

  it('restores the session from the API when only cookies remain', async () => {
    authService.isLoggedIn.mockReturnValue(false);
    authService.fetchUserWithRolePermissions.mockReturnValue(
      of({ isSuccess: true })
    );

    const result = await firstValueFrom(
      runGuard() as Observable<boolean | UrlTree>
    );

    expect(result).toBe(true);
    expect(authService.fetchUserWithRolePermissions).toHaveBeenCalledTimes(1);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('redirects to login when the session cannot be restored', async () => {
    authService.isLoggedIn.mockReturnValue(false);
    authService.fetchUserWithRolePermissions.mockReturnValue(
      throwError(() => ({ status: 401 }))
    );

    const result = await firstValueFrom(
      runGuard() as Observable<boolean | UrlTree>
    );

    expect(result).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});
