import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import { hasPermissionGuard } from './permission.guard';
import { AuthenticateService } from '../auth/auth-session.service';
import { ToastService } from '../services/toast.service';

describe('hasPermissionGuard (characterization)', () => {
  const authService = { hasPermission: vi.fn() };
  const router = { navigate: vi.fn() };
  const toast = { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() };

  const runGuard = (permission: string) =>
    TestBed.runInInjectionContext(() =>
      hasPermissionGuard(permission)({} as never, {} as never)
    );

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        { provide: AuthenticateService, useValue: authService },
        { provide: Router, useValue: router },
        { provide: ToastService, useValue: toast }
      ]
    });
  });

  it('allows navigation when the permission is granted', () => {
    authService.hasPermission.mockReturnValue(true);

    expect(runGuard('usersGetAllUsers')).toBe(true);
    expect(authService.hasPermission).toHaveBeenCalledWith('usersGetAllUsers');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('blocks navigation and warns when the permission is missing', () => {
    authService.hasPermission.mockReturnValue(false);

    expect(runGuard('usersRemoveUser')).toBe(false);
    expect(toast.warning).toHaveBeenCalledWith(
      'شما دسترسی لازم را ندارید',
      'دسترسی محدود'
    );
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard/index']);
  });

  it('creates a distinct guard per permission', () => {
    expect(hasPermissionGuard('a')).not.toBe(hasPermissionGuard('b'));
  });
});
