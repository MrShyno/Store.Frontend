import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { ApiEnvelopeError, unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import {
  AvailableSlots,
  CreateBookingRequest,
  PaymentRedirect,
  PaymentResult,
  PublicService,
  PublicServiceProvider,
  StartedConversation
} from './public-booking.models';

// The single envelope implementation lives in `core/api/envelope.ts`; these
// names stay exported here so existing importers keep working.
export { ApiEnvelopeError, unwrapResponse };

/**
 * Anonymous public-provider client — Slice 7.1.
 *
 * Three read-only routes from `ServiceProvidersController`
 * (`api/v1/public/service-providers/...`). Nothing here sends credentials or
 * writes data. Availability is always the backend's calculation for the exact
 * `date` string it was given; this client never derives or pads slots.
 */
@Injectable({ providedIn: 'root' })
export class PublicBookingApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'public/service-providers';

  /**
   * Every failure here is a state the page renders itself (not-found, empty,
   * inline error), so the global toast stays silent instead of adding a second
   * message on top of the screen's own.
   */
  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  getProviderBySlug(slug: string): Observable<PublicServiceProvider> {
    return this.http
      .get<ApiResponse<PublicServiceProvider>>(
        `${this.endpoint}/${encodeURIComponent(slug)}`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  getProviderServices(slug: string): Observable<readonly PublicService[]> {
    return this.http
      .get<ApiResponse<PublicService[]>>(
        `${this.endpoint}/${encodeURIComponent(slug)}/services`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  getAvailability(
    slug: string,
    serviceId: number,
    date: string
  ): Observable<AvailableSlots> {
    const params = new HttpParams()
      .set('serviceId', String(serviceId))
      .set('date', date);

    return this.http
      .get<ApiResponse<AvailableSlots>>(
        `${this.endpoint}/${encodeURIComponent(slug)}/availability`,
        params,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /customer/bookings` — Slice 7.2, guide §4. The server re-validates the
   * slot against its own schedule and answers `409` when it is gone. A `401`
   * means the session ended, which the page turns into the login detour.
   */
  createBooking(request: CreateBookingRequest): Observable<PaymentRedirect> {
    return this.http
      .post<ApiResponse<PaymentRedirect>>('customer/bookings', request, this.silent)
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /customer/conversations` — starts or returns the direct conversation
   * with the provider (Slice 7.7). The provider page uses only the returned
   * `id`; the conversation screens own the full client in
   * `features/communication`. `409` means the caller is the provider themself.
   */
  startConversation(providerSlug: string): Observable<StartedConversation> {
    return this.http
      .post<ApiResponse<StartedConversation>>(
        'customer/conversations',
        { providerSlug },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `GET /payments/status/{reference}` — the only source for the result page.
   * `404` is the invalid-link state, so the global toast stays silent.
   */
  getPaymentStatus(reference: string): Observable<PaymentResult> {
    return this.http
      .get<ApiResponse<PaymentResult>>(
        `payments/status/${encodeURIComponent(reference)}`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }
}
