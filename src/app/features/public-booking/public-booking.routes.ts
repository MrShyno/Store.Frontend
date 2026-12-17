import { Routes } from '@angular/router';

/**
 * Anonymous booking funnel — Slice 7.1, plan §24.5.
 *
 * Mounted under `/p` inside `PublicLayout` with no guard. The flow state is
 * provided one level up on that layout route, so both pages share it and
 * leaving `/p` discards it.
 */
export const PUBLIC_BOOKING_ROUTES: Routes = [
  {
    path: ':slug',
    title: 'ارائه‌دهنده',
    loadComponent: () =>
      import('./provider-page/provider-page').then((module) => module.ProviderPage)
  },
  {
    path: ':slug/availability',
    title: 'انتخاب زمان',
    loadComponent: () =>
      import('./availability/availability').then((module) => module.AvailabilityPage)
  },
  {
    path: ':slug/book',
    title: 'تأیید نوبت',
    loadComponent: () =>
      import('./booking-page/booking-page').then((module) => module.BookingPage)
  }
];
