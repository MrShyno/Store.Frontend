import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthenticateService } from '../auth/auth-session.service';
import { PermissionName } from '../permissions/permission-names';
import { ToastService } from '../services/toast.service';

/**
 * Denial behaviour is unchanged from `hasPermissionGuard`: a warning toast and
 * a redirect. The redirect is a parameter only so a customer/provider area can
 * name its own index; the default keeps today's admin behaviour (§25.4).
 */
function deny(router: Router, toast: ToastService, deniedPath: string): false {
  toast.warning('شما دسترسی لازم را ندارید', 'دسترسی محدود');
  void router.navigate([deniedPath]);

  return false;
}

export function hasPermissionGuard(
  permission: string,
  deniedPath = '/dashboard/index'
): CanActivateFn {
  return () => {
    const authService = inject(AuthenticateService);
    const router = inject(Router);
    const toastService = inject(ToastService);

    if (authService.hasPermission(permission)) {
      return true;
    }

    return deny(router, toastService, deniedPath);
  };
}

/** Allows the route when the user holds **at least one** of the permissions. */
export function hasAnyPermissionGuard(
  permissions: readonly PermissionName[],
  deniedPath = '/dashboard/index'
): CanActivateFn {
  return () => {
    const authService = inject(AuthenticateService);
    const router = inject(Router);
    const toastService = inject(ToastService);

    return authService.hasAnyPermission([...permissions])
      ? true
      : deny(router, toastService, deniedPath);
  };
}

/** Allows the route only when the user holds **every** listed permission. */
export function hasAllPermissionsGuard(
  permissions: readonly PermissionName[],
  deniedPath = '/dashboard/index'
): CanActivateFn {
  return () => {
    const authService = inject(AuthenticateService);
    const router = inject(Router);
    const toastService = inject(ToastService);

    return authService.hasAllPermissions([...permissions])
      ? true
      : deny(router, toastService, deniedPath);
  };
}
