import { Routes } from '@angular/router';

import { hasAnyPermissionGuard, hasPermissionGuard } from '../../core/guards/permission.guard';
import { providerOnboardingGuard } from '../../core/guards/provider-onboarding.guard';
import { providerProfileGuard } from '../../core/guards/provider-profile.guard';
import { PERMISSIONS } from '../../core/permissions/permission-names';
import { ProviderDetailLayout } from '../../layouts/provider-detail-layout/provider-detail-layout';
import { ProviderLayout } from '../../layouts/provider-layout/provider-layout';

/**
 * Provider area routes — Slices 7.4 and 7.5, plan §23, §25.4a, design system §10.
 *
 * `/provider` is mounted from `app.routes.ts` behind `authenticateGuard`.
 * Onboarding is deliberately outside `providerProfileGuard`: an account
 * without a profile must be able to reach it, and a provider who opens it is
 * redirected to the profile page.
 *
 * `bookings`, `services` and `schedule` are the three working bottom-nav tabs;
 * `messages` (Slice 7.7) is not registered yet, so its entry resolves to the
 * app's own not-found page, never to a placeholder screen.
 */
export const PROVIDER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'bookings' },
  {
    path: 'onboarding',
    title: 'ارائه‌دهنده شوید',
    canActivate: [
      hasPermissionGuard(PERMISSIONS.serviceProvidersCreateProfile, '/customer/bookings'),
      providerOnboardingGuard
    ],
    loadComponent: () =>
      import('./onboarding/onboarding').then((m) => m.OnboardingPage)
  },
  {
    path: 'bookings',
    component: ProviderLayout,
    canActivate: [
      providerProfileGuard,
      hasPermissionGuard(PERMISSIONS.bookingsGetProviderBookings)
    ],
    children: [
      {
        path: '',
        title: 'نوبت‌ها',
        loadComponent: () =>
          import('./bookings/booking-list/booking-list').then(
            (m) => m.ProviderBookingListPage
          )
      }
    ]
  },
  {
    path: 'bookings/:id',
    component: ProviderDetailLayout,
    canActivate: [
      providerProfileGuard,
      hasPermissionGuard(PERMISSIONS.bookingsGetProviderBookings)
    ],
    data: { title: 'جزئیات نوبت', backLink: '/provider/bookings' },
    children: [
      {
        path: '',
        title: 'جزئیات نوبت',
        loadComponent: () =>
          import('./bookings/booking-detail/booking-detail').then(
            (m) => m.ProviderBookingDetailPage
          )
      }
    ]
  },
  {
    path: 'schedule',
    component: ProviderLayout,
    canActivate: [
      providerProfileGuard,
      hasPermissionGuard(PERMISSIONS.schedulesGetWorkingSchedule)
    ],
    children: [
      {
        path: '',
        title: 'برنامهٔ کاری',
        loadComponent: () => import('./schedule/schedule').then((m) => m.SchedulePage)
      }
    ]
  },
  {
    path: 'profile',
    component: ProviderLayout,
    canActivate: [providerProfileGuard],
    children: [
      {
        path: '',
        title: 'پروفایل ارائه‌دهنده',
        loadComponent: () => import('./profile/profile').then((m) => m.ProfilePage)
      }
    ]
  },
  {
    path: 'services',
    component: ProviderLayout,
    canActivate: [
      providerProfileGuard,
      hasAnyPermissionGuard([
        PERMISSIONS.servicesGetAllServices,
        PERMISSIONS.servicesCreateService
      ])
    ],
    children: [
      {
        path: '',
        title: 'سرویس‌های من',
        loadComponent: () =>
          import('./services/service-list/service-list').then((m) => m.ServiceListPage)
      }
    ]
  },
  {
    path: 'services/create',
    component: ProviderDetailLayout,
    canActivate: [providerProfileGuard, hasPermissionGuard(PERMISSIONS.servicesCreateService)],
    data: { title: 'سرویس جدید', backLink: '/provider/services' },
    children: [
      {
        path: '',
        title: 'سرویس جدید',
        loadComponent: () =>
          import('./services/service-form/service-form').then((m) => m.ServiceFormPage)
      }
    ]
  },
  {
    path: 'services/edit/:id',
    component: ProviderDetailLayout,
    canActivate: [providerProfileGuard, hasPermissionGuard(PERMISSIONS.servicesUpdateService)],
    data: { title: 'ویرایش سرویس', backLink: '/provider/services' },
    children: [
      {
        path: '',
        title: 'ویرایش سرویس',
        loadComponent: () =>
          import('./services/service-form/service-form').then((m) => m.ServiceFormPage)
      }
    ]
  }
];
