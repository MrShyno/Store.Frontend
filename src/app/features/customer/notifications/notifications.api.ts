import { HttpContext, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';

import { ApiResponse } from '../../../core/api/api-response';
import { unwrapResponse } from '../../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../../core/api/http-context';
import { HttpService } from '../../../core/api/http.service';
import { PagedResult } from '../customer-bookings/customer-bookings.models';
import { AppNotification, NotificationQuery } from './notifications.models';

/**
 * In-app notifications client — Slice 7.6, plan §28.1.
 *
 * Four routes from `Customer/NotificationController`. Every failure is a state
 * the page (or the background badge) renders itself, so all calls are silent.
 * `unread-count` and `read-all` answer with an `int` inside `ResultDTO<T>`, and
 * `{id}/read` answers with the updated `NotificationDTO`.
 */
@Injectable({ providedIn: 'root' })
export class NotificationsApi {
  private readonly http = inject(HttpService);

  private readonly endpoint = 'customer/notifications';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `GET /customer/notifications?isRead=&page=&pageSize=` — newest first. */
  getNotifications(
    query: NotificationQuery = {}
  ): Observable<PagedResult<AppNotification>> {
    let params = new HttpParams();

    if (query.isRead !== undefined) {
      params = params.set('isRead', String(query.isRead));
    }

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', String(query.pageSize));
    }

    return this.http
      .get<ApiResponse<PagedResult<AppNotification>>>(this.endpoint, params, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/notifications/unread-count` — `ResultDTO<int>`. */
  getUnreadCount(): Observable<number> {
    return this.http
      .get<ApiResponse<number>>(`${this.endpoint}/unread-count`, undefined, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/notifications/{id}/read` — empty body, idempotent. */
  markRead(notificationId: number): Observable<AppNotification> {
    return this.http
      .post<ApiResponse<AppNotification>>(
        `${this.endpoint}/${notificationId}/read`,
        {},
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /customer/notifications/read-all` — answers the changed count. */
  markAllAsRead(): Observable<number> {
    return this.http
      .post<ApiResponse<number>>(`${this.endpoint}/read-all`, {}, this.silent)
      .pipe(map(unwrapResponse));
  }
}
