import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import { PaginatedResponse } from '../../core/api/paged-result';
import {
  CreateServiceRequest,
  ProviderService,
  UpdateServiceRequest
} from './provider.models';

/**
 * Provider services client — Slice 7.4.
 *
 * Six routes from `Admins/ServiceController` (`admin/Service/{Action}`). The
 * list keeps the Gridify contract (`filter`, `orderBy`, `page`, `pageSize`) and
 * the caller builds those strings with `buildGridifyParams`. Activate and
 * deactivate bind `{ serviceId }` — that is the request record's field name, not
 * `id`.
 */
@Injectable({ providedIn: 'root' })
export class ProviderServicesApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'admin/Service';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET GetAllServices` — own services only, paged by the server. */
  getAll(params: Record<string, string | number>): Observable<PaginatedResponse<ProviderService>> {
    let httpParams = new HttpParams();

    for (const [key, value] of Object.entries(params)) {
      httpParams = httpParams.set(key, String(value));
    }

    return this.http
      .get<ApiResponse<PaginatedResponse<ProviderService>>>(
        `${this.endpoint}/GetAllServices`,
        httpParams,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET GetServiceById/{id}` — `404` when the service is not the caller's. */
  getById(id: number): Observable<ProviderService> {
    return this.http
      .get<ApiResponse<ProviderService>>(`${this.endpoint}/GetServiceById/${id}`, undefined, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `POST CreateService` — `404` when the caller owns no provider profile. */
  create(request: CreateServiceRequest): Observable<ProviderService> {
    return this.http
      .post<ApiResponse<ProviderService>>(`${this.endpoint}/CreateService`, request, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `PUT UpdateService/{id}` — the id is the route value. */
  update(id: number, request: UpdateServiceRequest): Observable<ProviderService> {
    return this.http
      .put<ApiResponse<ProviderService>>(
        `${this.endpoint}/UpdateService/${id}`,
        request,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST ActivateServiceById` with the record's `serviceId` field. */
  activate(id: number): Observable<ProviderService> {
    return this.http
      .post<ApiResponse<ProviderService>>(
        `${this.endpoint}/ActivateServiceById`,
        { serviceId: id },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST DeactivateServiceById`; existing bookings keep their snapshots. */
  deactivate(id: number): Observable<ProviderService> {
    return this.http
      .post<ApiResponse<ProviderService>>(
        `${this.endpoint}/DeactivateServiceById`,
        { serviceId: id },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }
}
