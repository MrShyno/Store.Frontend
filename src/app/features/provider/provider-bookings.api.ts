import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map, of, switchMap } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import { PaginatedResponse } from '../../core/api/paged-result';
import {
  BookingHistoryEntry,
  RescheduleBookingBody
} from '../customer/customer-bookings/customer-bookings.models';
import { ProviderBooking, ProviderBookingQuery } from './provider.models';

/** Page size used by the single-booking scan; the controller clamps it at 100. */
const SCAN_PAGE_SIZE = 100;
const SCAN_MAX_PAGES = 5;

/**
 * Provider bookings client — Slice 7.5, plan §28.1.
 *
 * `GET admin/ProviderBooking/GetProviderBookings` lists the provider's own
 * appointments with server paging, status/date/upcoming filters and an explicit
 * sort direction. Confirm, complete, no-show, cancel and reschedule are the
 * customer routes (`/customer/bookings/{id}/…`); all accept an optional `reason`
 * except reschedule, which takes `{ date, startTime, reason }`. They are
 * authorized by ownership, so the owning provider may call them for a booking
 * of their own profile, and a provider cancel bypasses the customer cutoff.
 *
 * There is no `GET provider booking by id` yet, so `findBooking` reads the list
 * newest-first in `SCAN_PAGE_SIZE` pages. That gap is recorded in the plan.
 */
@Injectable({ providedIn: 'root' })
export class ProviderBookingsApi {
  private readonly http = inject(HttpService);

  private readonly listEndpoint = 'admin/ProviderBooking';

  private readonly bookingEndpoint = 'customer/bookings';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET GetProviderBookings` — `fromDate`/`toDate` are provider-local days. */
  getAll(query: ProviderBookingQuery = {}): Observable<PaginatedResponse<ProviderBooking>> {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.fromDate) {
      params = params.set('fromDate', query.fromDate);
    }

    if (query.toDate) {
      params = params.set('toDate', query.toDate);
    }

    if (query.upcoming !== undefined) {
      params = params.set('upcoming', String(query.upcoming));
    }

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', String(query.pageSize));
    }

    if (query.sortDirection) {
      params = params.set('sortDirection', query.sortDirection);
    }

    return this.http
      .get<ApiResponse<PaginatedResponse<ProviderBooking>>>(
        `${this.listEndpoint}/GetProviderBookings`,
        params,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * Finds one booking in the provider's own list. Returns `null` when no page
   * contains it, so the page can render the not-found state honestly.
   */
  findBooking(bookingId: number): Observable<ProviderBooking | null> {
    const scan = (page: number): Observable<ProviderBooking | null> =>
      this.getAll({ page, pageSize: SCAN_PAGE_SIZE, sortDirection: 'desc' }).pipe(
        switchMap((result) => {
          const found = result.items.find((booking) => booking.bookingId === bookingId);

          if (found) {
            return of(found);
          }

          const hasMore = page < result.totalPages && page < SCAN_MAX_PAGES;

          return hasMore ? scan(page + 1) : of(null);
        })
      );

    return scan(1);
  }

  /** `POST /customer/bookings/{id}/confirm` — `409` when the state changed. */
  confirm(bookingId: number): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.bookingEndpoint}/${bookingId}/confirm`,
        {},
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/bookings/{id}/complete`. */
  complete(bookingId: number): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.bookingEndpoint}/${bookingId}/complete`,
        {},
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/bookings/{id}/mark-no-show`. */
  markNoShow(bookingId: number): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.bookingEndpoint}/${bookingId}/mark-no-show`,
        {},
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /customer/bookings/{id}/cancel` — the owning provider may cancel any
   * non-terminal booking; the customer cutoff is checked only for a customer.
   */
  cancel(bookingId: number, reason: string | null): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.bookingEndpoint}/${bookingId}/cancel`,
        { reason },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /customer/bookings/{id}/reschedule` — provider-local `date` and
   * `startTime`; the backend validates the slot against the live schedule.
   */
  reschedule(bookingId: number, body: RescheduleBookingBody): Observable<unknown> {
    return this.http
      .post<ApiResponse<unknown>>(
        `${this.bookingEndpoint}/${bookingId}/reschedule`,
        body,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/bookings/{id}/history` — the provider may read its own. */
  getHistory(bookingId: number): Observable<readonly BookingHistoryEntry[]> {
    return this.http
      .get<ApiResponse<BookingHistoryEntry[]>>(
        `${this.bookingEndpoint}/${bookingId}/history`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }
}
