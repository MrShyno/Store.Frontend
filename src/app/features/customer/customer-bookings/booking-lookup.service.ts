import { Injectable, inject } from '@angular/core';
import { Observable, of, switchMap, throwError } from 'rxjs';

import { ApiEnvelopeError } from '../../../core/api/envelope';
import { CustomerBookingsApi } from './customer-bookings.api';
import { CustomerBooking } from './customer-bookings.models';

/** Three pages of 100 recent bookings is the honest bound for a list lookup. */
const MAX_PAGES = 3;
const PAGE_SIZE = 100;

/**
 * Booking-by-id lookup for `/customer/bookings/:id`.
 *
 * The backend has **no** `GET /customer/bookings/{id}` (plan §28.2 #1), so a
 * detail screen can only be built from the list projection. This service keeps
 * the row the list already received, and on a deep link or refresh scans the
 * customer's own list (newest first, at most `MAX_PAGES` pages) until the id is
 * found. It never fabricates a booking: a miss is a `404` `ApiEnvelopeError`,
 * which the page renders as "not found".
 *
 * `refresh: true` bypasses the cache after a mutation, so the detail screen
 * always shows the server's new state rather than an optimistic one.
 */
@Injectable({ providedIn: 'root' })
export class BookingLookupService {
  private readonly api = inject(CustomerBookingsApi);

  private readonly cache = new Map<number, CustomerBooking>();

  remember(booking: CustomerBooking): void {
    this.cache.set(booking.bookingId, booking);
  }

  forget(bookingId: number): void {
    this.cache.delete(bookingId);
  }

  find(bookingId: number, options: { refresh?: boolean } = {}): Observable<CustomerBooking> {
    if (!options.refresh) {
      const cached = this.cache.get(bookingId);

      if (cached) {
        return of(cached);
      }
    }

    return this.scan(bookingId, 1);
  }

  private scan(bookingId: number, page: number): Observable<CustomerBooking> {
    return this.api
      .getBookings({ page, pageSize: PAGE_SIZE, sortDirection: 'desc' })
      .pipe(
        switchMap((result) => {
          const match = result.items.find((item) => item.bookingId === bookingId);

          if (match) {
            this.remember(match);

            return of(match);
          }

          if (page >= Math.min(MAX_PAGES, result.totalPages)) {
            return throwError(() => new ApiEnvelopeError(404, ''));
          }

          return this.scan(bookingId, page + 1);
        })
      );
  }
}
