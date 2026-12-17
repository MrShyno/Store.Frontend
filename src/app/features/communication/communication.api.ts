import {
  HttpClient,
  HttpContext,
  HttpEvent,
  HttpEventType,
  HttpParams,
  HttpResponse
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';

import { ApiResponse } from '../../core/api/api-response';
import { unwrapResponse } from '../../core/api/envelope';
import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { HttpService } from '../../core/api/http.service';
import { API_CONFIG } from '../../core/config/api.config';
import {
  ConversationDetails,
  ConversationQuery,
  ConversationSummary,
  CreateConversationBody,
  Message,
  MessageQuery,
  MessageUploadEvent,
  PagedResult,
  SendMessageBody
} from './communication.models';

/**
 * Conversations, messages and attachments client — Slice 7.7, plan ADR-10,
 * guide §10.
 *
 * **Why `/customer/conversations` from the provider mount is intentional:**
 * the backend exposes exactly one participant-scoped controller
 * (`Customer/ConversationController`) for both sides of a conversation. There
 * is no provider-side controller and the permission policies are identical,
 * so the `/provider/messages` screens call the same routes as
 * `/customer/messages` (guide §10.2, plan §28.2 #2). Do not "fix" this path
 * or duplicate the client per area.
 *
 * Every failure is a state the page renders itself (not-found, forbidden,
 * inline error, attachment retry), so every request carries
 * `SILENT_HTTP_ERRORS`. The multipart upload uses `HttpClient` directly only
 * because `HttpService` does not expose `reportProgress`/`observe: 'events'`;
 * the attachment download likewise needs `responseType: 'blob'`.
 */
@Injectable({ providedIn: 'root' })
export class CommunicationApi {
  private readonly http = inject(HttpService);
  private readonly httpClient = inject(HttpClient);

  private readonly endpoint = 'customer/conversations';

  private readonly silent = new HttpContext().set(SILENT_HTTP_ERRORS, true);

  /** `POST /customer/conversations` — creates or returns the direct conversation. */
  createConversation(providerSlug: string): Observable<ConversationDetails> {
    const body: CreateConversationBody = { providerSlug };

    return this.http
      .post<ApiResponse<ConversationDetails>>(this.endpoint, body, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/conversations?page&pageSize` — newest activity first. */
  getConversations(query: ConversationQuery = {}): Observable<PagedResult<ConversationSummary>> {
    let params = new HttpParams();

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', String(query.pageSize));
    }

    return this.http
      .get<ApiResponse<PagedResult<ConversationSummary>>>(this.endpoint, params, this.silent)
      .pipe(map(unwrapResponse));
  }

  /** `GET /customer/conversations/{id}` — participant-only details (`404` otherwise). */
  getConversation(conversationId: number): Observable<ConversationDetails> {
    return this.http
      .get<ApiResponse<ConversationDetails>>(
        `${this.endpoint}/${conversationId}`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET /{id}/messages?page&pageSize` — page 1 is the latest chunk, chronological. */
  getMessages(
    conversationId: number,
    query: MessageQuery = {}
  ): Observable<PagedResult<Message>> {
    let params = new HttpParams();

    if (query.page !== undefined) {
      params = params.set('page', String(query.page));
    }

    if (query.pageSize !== undefined) {
      params = params.set('pageSize', String(query.pageSize));
    }

    return this.http
      .get<ApiResponse<PagedResult<Message>>>(
        `${this.endpoint}/${conversationId}/messages`,
        params,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `POST /{id}/messages` — text-only message. */
  sendMessage(conversationId: number, content: string): Observable<Message> {
    const body: SendMessageBody = { content };

    return this.http
      .post<ApiResponse<Message>>(
        `${this.endpoint}/${conversationId}/messages`,
        body,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `POST /{id}/messages/attachments` — multipart form fields `content`
   * (optional) and repeated `attachments` files (verified in
   * `ConversationController.SendMessageWithAttachments`). Emits progress
   * events and one final `done` event with the created message.
   */
  sendMessageWithAttachments(
    conversationId: number,
    content: string,
    files: readonly File[]
  ): Observable<MessageUploadEvent> {
    const form = new FormData();
    const trimmed = content.trim();

    if (trimmed.length > 0) {
      form.append('content', trimmed);
    }

    for (const file of files) {
      form.append('attachments', file, file.name);
    }

    const url = `${API_CONFIG.apiUrl}/${this.endpoint}/${conversationId}/messages/attachments`;

    return this.httpClient
      .post<ApiResponse<Message>>(url, form, {
        withCredentials: true,
        reportProgress: true,
        observe: 'events',
        context: this.silent
      })
      .pipe(
        filter(
          (event: HttpEvent<ApiResponse<Message>>) =>
            event.type === HttpEventType.UploadProgress ||
            event.type === HttpEventType.Response
        ),
        map((event: HttpEvent<ApiResponse<Message>>): MessageUploadEvent => {
          if (event.type === HttpEventType.UploadProgress) {
            const total = event.total ?? 0;

            return {
              kind: 'progress',
              percent:
                total > 0 ? Math.min(100, Math.round((event.loaded / total) * 100)) : 0
            };
          }

          const response = (event as HttpResponse<ApiResponse<Message>>).body;

          return { kind: 'done', message: unwrapResponse(response) };
        })
      );
  }

  /** `POST /{id}/read` — returns the server's `readAt` instant. */
  markRead(conversationId: number): Observable<string> {
    return this.http
      .post<ApiResponse<string>>(
        `${this.endpoint}/${conversationId}/read`,
        {},
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /** `GET /{id}/unread-count` — `ResultDTO<int>`. */
  getUnreadCount(conversationId: number): Observable<number> {
    return this.http
      .get<ApiResponse<number>>(
        `${this.endpoint}/${conversationId}/unread-count`,
        undefined,
        this.silent
      )
      .pipe(map(unwrapResponse));
  }

  /**
   * `GET /attachments/{attachmentId}` — participant-only bytes. Never a raw
   * `<img src>` to storage: the download carries the session cookie and gets
   * back a `Blob` the component exposes through an object URL it revokes.
   */
  downloadAttachment(attachmentId: number): Observable<Blob> {
    const url = `${API_CONFIG.apiUrl}/${this.endpoint}/attachments/${attachmentId}`;

    return this.httpClient.get(url, {
      responseType: 'blob',
      withCredentials: true,
      context: this.silent
    });
  }
}
