import { Routes } from '@angular/router';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { AdminLayout } from '../../../layouts/admin-layout/admin-layout';
import { HealthCheckService } from '../../admin/dashboard/health-check.service';
import { PlatformBookingFeeService } from '../../admin/platform-fee/platform-fee.service';
import { UserService } from '../../admin/users/user.service';
import {
  DEV_AUTH,
  DEV_HEALTH_SERVICE,
  DEV_PLATFORM_FEE_SERVICE,
  DEV_USER_SERVICE,
  DEV_USER_SERVICE_WITH_SESSIONS
} from './admin-shell/dev-admin-preview';

/**
 * Dev-only design-system gallery — plan §31.3 step 12.
 *
 * It exists so the tokens, primitives and shells can be inspected at 320–430 px
 * in a real mobile viewport. A production build replaces this file with
 * `design-system.routes.production.ts` (`angular.json` → `fileReplacements`), so
 * neither the route nor the gallery code reaches a production bundle.
 */
export function designSystemRoutes(): Routes {
  return [
    {
      path: 'dev/design-system',
      title: 'سیستم طراحی',
      loadComponent: () => import('./design-system').then((m) => m.DesignSystem),
      children: [
        {
          path: 'sample',
          title: 'نمونه صفحه',
          loadComponent: () => import('./sample/sample').then((m) => m.DesignSystemSample)
        },
        {
          path: 'colors',
          title: 'رنگ‌ها',
          loadComponent: () => import('./colors/colors').then((m) => m.DesignSystemColors)
        },
        {
          path: 'typography',
          title: 'تایپوگرافی',
          loadComponent: () =>
            import('./typography/typography').then((m) => m.DesignSystemTypography)
        },
        {
          path: 'components',
          title: 'اجزا',
          loadComponent: () =>
            import('./components/components').then((m) => m.DesignSystemComponents)
        },
        {
          path: 'states',
          title: 'وضعیت‌ها',
          loadComponent: () => import('./states/states').then((m) => m.DesignSystemStates)
        },
        { path: '', redirectTo: 'sample', pathMatch: 'full' }
      ]
    },
    // Admin shell preview (plan §31.3 step 13): `/dashboard/**` is guarded, so
    // the shell is verified here at 320–430 px without a session. The route is
    // absent from production through the same file replacement as the gallery.
    {
      path: 'dev/admin-shell',
      component: AdminLayout,
      children: [
        {
          path: '',
          title: 'پیش‌نمایش پوستهٔ مدیریت',
          loadComponent: () =>
            import('./admin-shell/admin-shell-preview').then((m) => m.AdminShellPreview)
        }
      ]
    },
    // Phase 5 screen review: the users list and form with fixture data, because
    // `/dashboard/**` needs a live session. The stubs are injected per route and
    // exist only through this dev-only module.
    {
      path: 'dev/users',
      component: AdminLayout,
      providers: [
        {
          provide: UserService,
          useValue: DEV_USER_SERVICE
        },
        {
          provide: AuthenticateService,
          useValue: DEV_AUTH
        }
      ],
      children: [
        {
          path: 'list',
          title: 'کاربران',
          loadComponent: () => import('../../admin/users/list/user-list').then((m) => m.UserList)
        },
        {
          path: 'create',
          title: 'کاربر جدید',
          loadComponent: () => import('../../admin/users/form/form').then((m) => m.UserForm)
        },
        {
          path: 'view/:id',
          title: 'مشاهدهٔ کاربر',
          loadComponent: () => import('../../admin/users/form/form').then((m) => m.UserForm)
        },
        { path: '', redirectTo: 'list', pathMatch: 'full' }
      ]
    },
    // Phase 5 step 15 review: sessions, health and the platform fee with fixture
    // data, because every `/dashboard/**` route needs a live session and API.
    {
      path: 'dev/admin',
      component: AdminLayout,
      providers: [
        { provide: UserService, useValue: DEV_USER_SERVICE_WITH_SESSIONS },
        { provide: AuthenticateService, useValue: DEV_AUTH },
        { provide: HealthCheckService, useValue: DEV_HEALTH_SERVICE },
        { provide: PlatformBookingFeeService, useValue: DEV_PLATFORM_FEE_SERVICE }
      ],
      children: [
        {
          path: 'sessions',
          title: 'نشست‌های کاربر',
          loadComponent: () =>
            import('../../admin/sessions/list/user-session-list').then((m) => m.UserSessionList)
        },
        {
          path: 'health',
          title: 'داشبورد',
          loadComponent: () => import('../../admin/dashboard/index').then((m) => m.Index)
        },
        {
          path: 'platform-fee',
          title: 'کارمزد رزرو',
          loadComponent: () =>
            import('../../admin/platform-fee/platform-fee').then((m) => m.PlatformFee)
        },
        { path: '', redirectTo: 'sessions', pathMatch: 'full' }
      ]
    }
  ];
}
