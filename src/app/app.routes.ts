import { Routes } from '@angular/router';

import { authenticateGuard } from './core/guards/authenticate.guard';
import { hasAnyPermissionGuard, hasPermissionGuard } from './core/guards/permission.guard';
import { PERMISSIONS } from './core/permissions/permission-names';
import { designSystemRoutes } from './features/dev/design-system/design-system.routes';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { NotFound } from './features/not-found/not-found';
import { BookingFlowState } from './features/public-booking/booking-flow.state';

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
  // Anonymous provider funnel (Slice 7.1): `/p/:slug` and
  // `/p/:slug/availability`. No guard, no authenticated chrome. The flow state
  // is route-scoped (plan §24.2 rule 6), so leaving `/p` discards the selection.
  {
    path: 'p',
    loadComponent: () => import('./layouts/public-layout/public-layout')
      .then(m => m.PublicLayout),
    providers: [BookingFlowState],
    loadChildren: () => import('./features/public-booking/public-booking.routes')
      .then(m => m.PUBLIC_BOOKING_ROUTES)
  },
  // Anonymous payment result (Slice 7.2): `/payment/result?reference=…`. The
  // reference only identifies the attempt; the page renders from the DTO.
  {
    path: 'payment',
    loadComponent: () => import('./layouts/public-layout/public-layout')
      .then(m => m.PublicLayout),
    children: [
      {
        path: 'result',
        title: 'نتیجهٔ پرداخت',
        loadComponent: () => import('./features/public-booking/payment-result/payment-result')
          .then(m => m.PaymentResultPage)
      }
    ]
  },
  // Signed-in customer area (Slice 7.3). The lazy feature owns its permissions
  // and its screens; only the session check lives here.
  {
    path: 'customer',
    canActivate: [authenticateGuard],
    loadChildren: () => import('./features/customer/customer.routes')
      .then(m => m.CUSTOMER_ROUTES)
  },
  // Signed-in provider area (Slice 7.4). Onboarding lives inside the feature so
  // an account without a profile can reach it; the shell routes apply
  // `providerProfileGuard` themselves.
  {
    path: 'provider',
    canActivate: [authenticateGuard],
    loadChildren: () => import('./features/provider/provider.routes')
      .then(m => m.PROVIDER_ROUTES)
  },
  // Dev-only design-system gallery (`/dev/design-system`). `angular.json`
  // swaps this module in a production build for one that returns no routes,
  // so the gallery is neither routable nor bundled there (plan §31.3 step 12).
  ...designSystemRoutes(),
  // Public landing (Slice 8.1, ADR-20): lazy-loaded and outside every app
  // shell, so its CSS/TS never inflates the initial bundle. No route `title`:
  // AppTitleStrategy sets exactly «کاربن» from APP_IDENTITY.
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./features/landing/landing').then(m => m.LandingPage)
  },
  { path: '**', component: NotFound }
];
