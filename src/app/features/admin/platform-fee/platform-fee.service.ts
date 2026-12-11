import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';

import { ApiResponse } from '../../../core/api/api-response';
import { HttpService } from '../../../core/api/http.service';
import { PlatformBookingFee, UpdatePlatformBookingFeeRequest } from './platform-fee.models';

/**
 * Platform booking fee client — plan §26.7 step 15, guide §11.7.
 *
 * Two calls, both on `admin/platform-booking-fee` (the controller's route):
 * `GET` reads the current record, `PUT` writes `{ amount, currency }` only.
 * There is no local default, no currency conversion and no cached copy: the
 * screen re-reads with `get()` after a successful update.
 */
@Injectable({ providedIn: 'root' })
export class PlatformBookingFeeService {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'admin/platform-booking-fee';

  get(): Observable<ApiResponse<PlatformBookingFee>> {
    return this.http.get<ApiResponse<PlatformBookingFee>>(this.endpoint);
  }

  update(
    request: UpdatePlatformBookingFeeRequest
  ): Observable<ApiResponse<PlatformBookingFee>> {
    return this.http.put<ApiResponse<PlatformBookingFee>>(this.endpoint, {
      amount: request.amount,
      currency: request.currency
    });
  }
}
