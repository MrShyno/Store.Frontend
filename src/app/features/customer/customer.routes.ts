import { Routes } from '@angular/router';

import { hasPermissionGuard } from '../../core/guards/permission.guard';
import { PERMISSIONS } from '../../core/permissions/permission-names';
import { CustomerDetailLayout } from '../../layouts/customer-detail-layout/customer-detail-layout';
import { CustomerLayout } from '../../layouts/customer-layout/customer-layout';
import { createCommunicationRoutes } from '../communication';

/**
 * Customer area routes — Slices 7.3, 7.6 and 7.7, plan §23, §25.4, ADR-10.
 *
 * `/customer` is mounted once from `app.routes.ts` behind `authenticateGuard`.
 * Bookings require `bookingsGetCustomerBookings`; notifications require
 * `notificationsGetMyNotifications`; messages are the customer mount of the
 * shared `communication` feature. A denial returns to the customer's own
 * list, not the admin dashboard.
 */
export const CUSTOMER_ROUTES: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'bookings' },
  {
    path: 'bookings',
    component: CustomerLayout,
    canActivate: [hasPermissionGuard(PERMISSIONS.bookingsGetCustomerBookings)],
    children: [
      {
        path: '',
        title: 'نوبت‌های من',
        loadComponent: () =>
          import('./customer-bookings/bookings-list/bookings-list').then(
            (m) => m.BookingsListPage
          )
      }
    ]
  },
  {
    path: 'notifications',
    component: CustomerLayout,
    canActivate: [
      hasPermissionGuard(PERMISSIONS.notificationsGetMyNotifications, '/customer/bookings')
    ],
    children: [
      {
        path: '',
        title: 'اعلان‌ها',
        loadComponent: () =>
          import('./notifications/notifications').then((m) => m.NotificationsPage)
      }
    ]
  },
  {
    path: 'bookings/:id',
    component: CustomerDetailLayout,
    canActivate: [hasPermissionGuard(PERMISSIONS.bookingsGetCustomerBookings)],
    children: [
      {
        path: '',
        title: 'جزئیات نوبت',
        loadComponent: () =>
          import('./customer-bookings/booking-detail/booking-detail').then(
            (m) => m.BookingDetailPage
          )
      }
    ]
  },
  // Communication is one independent feature mounted twice (ADR-10); this is
  // the customer mount. The public entry is the only import allowed.
  ...createCommunicationRoutes({
    listLayout: CustomerLayout,
    detailLayout: CustomerDetailLayout,
    messagesBase: '/customer/messages',
    homePath: '/customer/bookings'
  })
];
