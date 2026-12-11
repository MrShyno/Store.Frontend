import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import {
  hasAllPermissionsGuard,
  hasAnyPermissionGuard,
  hasPermissionGuard
} from './permission.guard';
import { AuthenticateService } from '../auth/auth-session.service';
import { PERMISSIONS } from '../permissions/permission-names';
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

describe('hasAnyPermissionGuard / hasAllPermissionsGuard', () => {
  const authService = {
    hasPermission: vi.fn(),
    hasAnyPermission: vi.fn(),
    hasAllPermissions: vi.fn()
  };
  const router = { navigate: vi.fn() };
  const toast = { warning: vi.fn(), error: vi.fn(), success: vi.fn(), info: vi.fn() };

  const run = (guard: ReturnType<typeof hasAnyPermissionGuard>) =>
    TestBed.runInInjectionContext(() => guard({} as never, {} as never));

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

  it('allows when at least one permission is held', () => {
    authService.hasAnyPermission.mockReturnValue(true);

    const guard = hasAnyPermissionGuard([
      PERMISSIONS.usersGetAllUsers,
      PERMISSIONS.usersCreateUser
    ]);

    expect(run(guard)).toBe(true);
    expect(authService.hasAnyPermission).toHaveBeenCalledWith([
      'usersGetAllUsers',
      'usersCreateUser'
    ]);
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('denies with the shared warning and the default redirect', () => {
    authService.hasAnyPermission.mockReturnValue(false);

    expect(run(hasAnyPermissionGuard([PERMISSIONS.usersGetAllUsers]))).toBe(false);
    expect(toast.warning).toHaveBeenCalledWith(
      'شما دسترسی لازم را ندارید',
      'دسترسی محدود'
    );
    expect(router.navigate).toHaveBeenCalledWith(['/dashboard/index']);
  });

  it('requires every permission for the all-variant', () => {
    authService.hasAllPermissions.mockReturnValue(false);

    const guard = hasAllPermissionsGuard([
      PERMISSIONS.usersGetAllUsers,
      PERMISSIONS.usersRemoveUser
    ]);

    expect(run(guard)).toBe(false);
    expect(authService.hasAllPermissions).toHaveBeenCalledWith([
      'usersGetAllUsers',
      'usersRemoveUser'
    ]);
  });

  it('accepts a custom denial target for a customer or provider area', () => {
    authService.hasAllPermissions.mockReturnValue(true);

    const guard = hasAllPermissionsGuard(
      [PERMISSIONS.usersGetAllUsers],
      '/customer/bookings'
    );

    expect(run(guard)).toBe(true);

    authService.hasAllPermissions.mockReturnValue(false);

    expect(run(guard)).toBe(false);
    expect(router.navigate).toHaveBeenCalledWith(['/customer/bookings']);
  });

  it('creates a distinct guard per permission list', () => {
    expect(hasAnyPermissionGuard([PERMISSIONS.usersGetAllUsers])).not.toBe(
      hasAnyPermissionGuard([PERMISSIONS.usersCreateUser])
    );
  });
});
