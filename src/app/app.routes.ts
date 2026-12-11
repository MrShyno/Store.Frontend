import { Routes } from '@angular/router';

import { authenticateGuard } from './core/guards/authenticate.guard';
import { hasAnyPermissionGuard, hasPermissionGuard } from './core/guards/permission.guard';
import { PERMISSIONS } from './core/permissions/permission-names';
import { designSystemRoutes } from './features/dev/design-system/design-system.routes';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { NotFound } from './features/not-found/not-found';

export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout/auth-layout')
      .then(m => m.AuthLayout),
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login')
          .then(m => m.Login)
      },
      {
        path: 'register',
        loadComponent: () => import('./features/auth/register/register')
          .then(m => m.Register)
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' }
    ]
  },
  {
    path: 'dashboard',
    component: AdminLayout,
    canActivate: [authenticateGuard],
    children: [
      {
        path: 'index',
        title: 'داشبورد',
        loadComponent: () => import('./features/admin/dashboard/index')
          .then(m => m.Index)
      },
      {
        path: 'users/list',
        title: 'کاربران',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersGetAllUsers)],
        loadComponent: () => import('./features/admin/users/list/user-list')
          .then(m => m.UserList)
      },
      {
        path: 'users/create',
        title: 'کاربر جدید',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersCreateUser)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'users/edit/:id',
        title: 'ویرایش کاربر',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersUpdateUser)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'users/view/:id',
        title: 'مشاهدهٔ کاربر',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersGetUserById)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'platform-fee',
        title: 'کارمزد رزرو',
        canActivate: [
          hasAnyPermissionGuard([
            PERMISSIONS.platformBookingFeeGet,
            PERMISSIONS.platformBookingFeeUpdate
          ])
        ],
        loadComponent: () => import('./features/admin/platform-fee/platform-fee')
          .then(m => m.PlatformFee)
      },
      {
        path: 'user/sessions',
        title: 'نشست‌های کاربر',
        canActivate: [hasPermissionGuard(PERMISSIONS.userSessionGetUserSessionsByUserId)],
        loadComponent: () => import('./features/admin/sessions/list/user-session-list')
          .then(m => m.UserSessionList)
      },
      { path: '', redirectTo: 'index', pathMatch: 'full' }
    ]
  },
  // Dev-only design-system gallery (`/dev/design-system`). `angular.json`
  // swaps this module in a production build for one that returns no routes,
  // so the gallery is neither routable nor bundled there (plan §31.3 step 12).
  ...designSystemRoutes(),
  { path: '', redirectTo: '/dashboard/index', pathMatch: 'full' },
  { path: '**', component: NotFound }
];
