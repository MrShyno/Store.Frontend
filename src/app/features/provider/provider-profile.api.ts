import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import {
  CreateProviderProfileRequest,
  ProviderProfile,
  UpdateProviderProfileRequest
} from './provider.models';

/**
 * Provider profile client — Slice 7.4.
 *
 * Six routes from `Admins/ServiceProviderController`
 * (`admin/ServiceProvider/{Action}`). The four mutations answer with the updated
 * `ServiceProviderProfileDTO`, so the page can re-render from the server's own
 * answer. Every call is silent: the screens own their inline errors and the
 * global toast never adds a second message.
 */
@Injectable({ providedIn: 'root' })
export class ProviderProfileApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'admin/ServiceProvider';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET GetMyProfile` — `404` means the account owns no profile. */
  getMyProfile(): Observable<ProviderProfile> {
    return this.http
      .get<ApiResponse<ProviderProfile>>(`${this.endpoint}/GetMyProfile`, undefined, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `POST CreateProfile` — `409` for an existing profile or a taken slug. */
  createProfile(request: CreateProviderProfileRequest): Observable<ProviderProfile> {
    return this.http
      .post<ApiResponse<ProviderProfile>>(`${this.endpoint}/CreateProfile`, request, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `PUT UpdateProfile` — time zone and the whole policy object. */
  updateProfile(request: UpdateProviderProfileRequest): Observable<ProviderProfile> {
    return this.http
      .put<ApiResponse<ProviderProfile>>(`${this.endpoint}/UpdateProfile`, request, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `POST ActivateProfile` — makes the public page live. */
  activate(): Observable<ProviderProfile> {
    return this.http
      .post<ApiResponse<ProviderProfile>>(`${this.endpoint}/ActivateProfile`, null, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `POST DeactivateProfile` — existing bookings are not touched. */
  deactivate(): Observable<ProviderProfile> {
    return this.http
      .post<ApiResponse<ProviderProfile>>(`${this.endpoint}/DeactivateProfile`, null, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `PUT ChangeSlug` — `409` when another provider already owns the slug. */
  changeSlug(slug: string): Observable<ProviderProfile> {
    return this.http
      .put<ApiResponse<ProviderProfile>>(`${this.endpoint}/ChangeSlug`, { slug }, this.silent)
      .pipe(map(unwrapResponse));
  }
}
