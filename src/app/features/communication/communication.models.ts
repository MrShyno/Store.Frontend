/**
 * Conversation, message and attachment DTOs — Slice 7.7, plan §28.1, guide §10.
 *
 * Verified read-only against `D:/work/Projects/Store` on 2026-12-17:
 *  - `Controllers/Customer/ConversationController` (nine routes)
 *  - `DTOs/Conversations/ConversationDTOs`
 *  - `Handlers/Conversations/ConversationHandlers` + `MessageHandlers`
 *  - `Validations/Conversations/ConversationValidations`
 *  - `Domain/Entities/Conversations/Message` (`MaxContentLength = 2000`)
 *  - `Commons/Conversations/MessageAttachmentSettings` (5 MiB, 4 per message)
 *
 * The list DTO carries no provider slug and no attachment flag on its preview;
 * those gaps are recorded in the plan rather than invented here.
 */

/** Maximum message text length (`Message.MaxContentLength`). */
export const MAX_MESSAGE_LENGTH = 2000;

/** `PagedResult<T>` from `Store.Application.Commons.Pagination`. */
export interface PagedResult<T> {
  readonly items: readonly T[];
  readonly page: number;
  readonly pageSize: number;
  readonly rowCount: number;
  readonly totalPages: number;
}

/** `ConversationDTO` — one row of `GET /customer/conversations`. */
export interface ConversationSummary {
  readonly id: number;
  readonly customerUserId: number;
  readonly providerUserId: number;
  readonly otherParticipantUserId: number;
  readonly otherParticipantName: string;
  readonly lastMessage: string | null;
  readonly lastMessageAt: string | null;
  readonly unreadCount: number;
  readonly createdAt: string;
}

/** `ConversationParticipantDTO`. */
export interface ConversationParticipant {
  readonly userId: number;
  readonly name: string;
}

/** `ConversationMessagePreviewDTO`. */
export interface ConversationMessagePreview {
  readonly id: number;
  readonly senderUserId: number;
  readonly content: string;
  readonly createdAt: string;
  readonly hasAttachments: boolean;
}

/** `ConversationDetailsDTO` — `GET /{id}`, also the `POST /` answer. */
export interface ConversationDetails {
  readonly id: number;
  readonly customerUserId: number;
  readonly providerUserId: number;
  readonly participants: readonly ConversationParticipant[];
  readonly lastMessage: ConversationMessagePreview | null;
  readonly unreadCount: number;
  readonly createdAt: string;
}

/** `MessageAttachmentDTO` — metadata only; bytes come from the protected endpoint. */
export interface MessageAttachment {
  readonly id: number;
  readonly originalFileName: string;
  readonly contentType: string;
  readonly fileSize: number;
}

/** `MessageDTO` — ordered chronologically inside each page. */
export interface Message {
  readonly id: number;
  readonly conversationId: number;
  readonly senderUserId: number;
  readonly content: string;
  readonly createdAt: string;
  readonly attachments: readonly MessageAttachment[];
}

/** Query shape of `GET /customer/conversations`. */
export interface ConversationQuery {
  readonly page?: number;
  readonly pageSize?: number;
}

/** Query shape of `GET /{id}/messages`; page 1 is the latest chunk. */
export interface MessageQuery {
  readonly page?: number;
  readonly pageSize?: number;
}

/** Body of `POST /customer/conversations`. */
export interface CreateConversationBody {
  readonly providerSlug: string;
}

/** Body of `POST /{id}/messages`. */
export interface SendMessageBody {
  readonly content: string;
}

/** One event from the multipart upload (`reportProgress: true`). */
export type MessageUploadEvent =
  | { readonly kind: 'progress'; readonly percent: number }
  | { readonly kind: 'done'; readonly message: Message };
