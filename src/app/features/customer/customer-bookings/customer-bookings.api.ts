import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../../core/api/api-response';
import { unwrapResponse } from '../../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../../core/api/http-context';
import { HttpService } from '../../../core/api/http.service';
import {
  BookingActionResult,
  BookingHistoryEntry,
  BookingPayment,
  CancelBookingBody,
  CustomerBooking,
  CustomerBookingQuery,
  PagedResult,
  RescheduleBookingBody,
  RetryPaymentRedirect
} from './customer-bookings.models';

/**
 * Signed-in customer bookings client — Slice 7.3, plan §28.1.
 *
 * Six routes from `Customer/BookingController` and `Customer/BookingPaymentController`.
 * Every failure is a state the page renders itself (empty, forbidden, inline
 * error, slot conflict), so all calls carry `SILENT_HTTP_ERRORS` and the global
 * toast never adds a second message. No request invents a field: cancel sends
 * `{ reason }`, reschedule sends `{ date, startTime, reason }`, and the list
 * sends only the query parameters the controller exposes.
 */
@Injectable({ providedIn: 'root' })
export class CustomerBookingsApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'customer/bookings';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET /customer/bookings` — offset instants, `to` is exclusive. */
  getBookings(query: CustomerBookingQuery = {}): Observable<PagedResult<CustomerBooking>> {
    let params = new HttpParams();

    if (query.status) {
      params = params.set('status', query.status);
    }

    if (query.paymentStatus) {
      params = params.set('paymentStatus', query.paymentStatus);
    }

    if (query.from) {
      params = params.set('from', query.from);
    }

    if (query.to) {
      params = params.set('to', query.to);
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
      .get<ApiResponse<PagedResult<CustomerBooking>>>(this.endpoint, params, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/bookings/{id}/history` — append-only, oldest first. */
  getHistory(bookingId: number): Observable<readonly BookingHistoryEntry[]> {
    return this.http
      .get<ApiResponse<BookingHistoryEntry[]>>(
        `${this.endpoint}/${bookingId}/history`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/bookings/{id}/cancel` — optional reason. */
  cancel(bookingId: number, body: CancelBookingBody): Observable<BookingActionResult> {
    return this.http
      .post<ApiResponse<BookingActionResult>>(
        `${this.endpoint}/${bookingId}/cancel`,
        body,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/bookings/{id}/reschedule` — provider-local date and time. */
  reschedule(
    bookingId: number,
    body: RescheduleBookingBody
  ): Observable<BookingActionResult> {
    return this.http
      .post<ApiResponse<BookingActionResult>>(
        `${this.endpoint}/${bookingId}/reschedule`,
        body,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/bookings/{id}/payment` — the latest attempt. */
  getPayment(bookingId: number): Observable<BookingPayment> {
    return this.http
      .get<ApiResponse<BookingPayment>>(
        `${this.endpoint}/${bookingId}/payment`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /customer/bookings/{id}/payment/retry` — starts a new attempt and
   * answers the same `PaymentRedirectDTO` the booking page follows.
   */
  retryPayment(bookingId: number): Observable<RetryPaymentRedirect> {
    return this.http
      .post<ApiResponse<RetryPaymentRedirect>>(
        `${this.endpoint}/${bookingId}/payment/retry`,
        null,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }
}
