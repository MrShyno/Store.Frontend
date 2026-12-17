import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import {
  ProviderScheduleException,
  ProviderWeekDay,
  ProviderWorkingRange,
  ProviderWorkingSchedule,
  SetScheduleExceptionRequest,
  WorkingRangeRequest
} from './provider.models';

/**
 * Working schedule client — Slice 7.5, plan §28.1, guide §11.4.
 *
 * Eight routes from `Admins/WorkingScheduleController`. Enable and disable bind
 * `{ rangeId }` — that is the request record's field name, not `id`. The two
 * mutations that can collide with existing bookings (`UpdateWorkingTimeRange`,
 * `DisableWorkingTimeRangeById`, `SetException`) answer `409`; every call is
 * silent so the page owns its inline message.
 */
@Injectable({ providedIn: 'root' })
export class ProviderScheduleApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'admin/WorkingSchedule';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET GetMySchedule` — one schedule with every range, active or not. */
  getMySchedule(): Observable<ProviderWorkingSchedule> {
    return this.http
      .get<ApiResponse<ProviderWorkingSchedule>>(
        `${this.endpoint}/GetMySchedule`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST AddWorkingTimeRange` — `409` when an active range overlaps. */
  addRange(day: ProviderWeekDay, startTime: string, endTime: string): Observable<ProviderWorkingRange> {
    const request: WorkingRangeRequest = { dayOfWeek: day, startTime, endTime };

    return this.http
      .post<ApiResponse<ProviderWorkingRange>>(
        `${this.endpoint}/AddWorkingTimeRange`,
        request,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `PUT UpdateWorkingTimeRange/{id}` — `409` on overlap or affected bookings. */
  updateRange(
    id: number,
    day: ProviderWeekDay,
    startTime: string,
    endTime: string
  ): Observable<ProviderWorkingRange> {
    const request: WorkingRangeRequest = { dayOfWeek: day, startTime, endTime };

    return this.http
      .put<ApiResponse<ProviderWorkingRange>>(
        `${this.endpoint}/UpdateWorkingTimeRange/${id}`,
        request,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST EnableWorkingTimeRangeById` with the record's `rangeId` field. */
  enableRange(id: number): Observable<ProviderWorkingRange> {
    return this.http
      .post<ApiResponse<ProviderWorkingRange>>(
        `${this.endpoint}/EnableWorkingTimeRangeById`,
        { rangeId: id },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST DisableWorkingTimeRangeById` — `409` when bookings fall on the dates. */
  disableRange(id: number): Observable<ProviderWorkingRange> {
    return this.http
      .post<ApiResponse<ProviderWorkingRange>>(
        `${this.endpoint}/DisableWorkingTimeRangeById`,
        { rangeId: id },
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET GetExceptions?from=&to=` — both are `DateOnly` days. */
  getExceptions(from: string, to: string): Observable<readonly ProviderScheduleException[]> {
    const params = new HttpParams().set('from', from).set('to', to);

    return this.http
      .get<ApiResponse<readonly ProviderScheduleException[]>>(
        `${this.endpoint}/GetExceptions`,
        params,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST SetException` — creates or replaces the one row for that date. */
  setException(request: SetScheduleExceptionRequest): Observable<ProviderScheduleException> {
    return this.http
      .post<ApiResponse<ProviderScheduleException>>(
        `${this.endpoint}/SetException`,
        request,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `DELETE RemoveException/{id}`. */
  removeException(id: number): Observable<void> {
    return this.http
      .delete<ApiResponse<unknown>>(`${this.endpoint}/RemoveException/${id}`, this.silent)
      .pipe(map(() => undefined));
  }
}
