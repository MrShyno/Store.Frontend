import { Routes } from '@angular/router';

import { hasAnyPermissionGuard, hasPermissionGuard } from '../../core/guards/permission.guard';
import { providerOnboardingGuard } from '../../core/guards/provider-onboarding.guard';
import { providerProfileGuard } from '../../core/guards/provider-profile.guard';
import { PERMISSIONS } from '../../core/permissions/permission-names';
import { ProviderDetailLayout } from '../../layouts/provider-detail-layout/provider-detail-layout';
import { ProviderLayout } from '../../layouts/provider-layout/provider-layout';
import { createCommunicationRoutes } from '../communication';

/**
 * Provider area routes — Slices 7.4, 7.5 and 7.7, plan §23, §25.4a, ADR-10.
 *
 * `/provider` is mounted from `app.routes.ts` behind `authenticateGuard`.
 * Onboarding is deliberately outside `providerProfileGuard`: an account
 * without a profile must be able to reach it, and a provider who opens it is
 * redirected to the profile page.
 *
 * `bookings`, `services`, `schedule` and `messages` are the four bottom-nav
 * tabs. Messages are the provider mount of the shared `communication`
 * feature; the provider profile guard runs first so an account without a
 * profile still lands on onboarding.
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
  },
  // Communication is one independent feature mounted twice (ADR-10); this is
  // the provider mount of the same components and API client.
  ...createCommunicationRoutes({
    listLayout: ProviderLayout,
    detailLayout: ProviderDetailLayout,
    messagesBase: '/provider/messages',
    homePath: '/provider/bookings',
    guards: [providerProfileGuard]
  })
];
