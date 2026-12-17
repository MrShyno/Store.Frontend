import { HttpEventType } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../core/api/http-context';
import { CommunicationApi } from './communication.api';
import {
  ConversationDetails,
  ConversationSummary,
  Message,
  MessageUploadEvent
} from './communication.models';

const summary: ConversationSummary = {
  id: 5,
  customerUserId: 1,
  providerUserId: 2,
  otherParticipantUserId: 2,
  otherParticipantName: 'دکتر احمدی',
  lastMessage: 'سلام',
  lastMessageAt: '2026-12-17T09:00:00',
  unreadCount: 2,
  createdAt: '2026-12-17T08:00:00'
};

const details: ConversationDetails = {
  id: 5,
  customerUserId: 1,
  providerUserId: 2,
  participants: [
    { userId: 1, name: 'من' },
    { userId: 2, name: 'دکتر احمدی' }
  ],
  lastMessage: {
    id: 10,
    senderUserId: 2,
    content: 'سلام',
    createdAt: '2026-12-17T09:00:00',
    hasAttachments: false
  },
  unreadCount: 1,
  createdAt: '2026-12-17T08:00:00'
};

const message: Message = {
  id: 11,
  conversationId: 5,
  senderUserId: 1,
  content: 'پاسخ',
  createdAt: '2026-12-17T09:05:00',
  attachments: [
    { id: 9, originalFileName: 'photo.png', contentType: 'image/png', fileSize: 1234 }
  ]
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('CommunicationApi', () => {
  let service: CommunicationApi;
  let http: HttpTestingController;

  const BASE = '/customer/conversations';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [CommunicationApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(CommunicationApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('creates a conversation by providerSlug with credentials and a silent context', () => {
    let result: ConversationDetails | null = null;

    service.createConversation('karbon-demo-2').subscribe((value) => (result = value));

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ providerSlug: 'karbon-demo-2' });
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(success(details));

    expect(result).toEqual(details);
  });

  it('lists conversations with only the paging parameters it was given', () => {
    let items: readonly ConversationSummary[] = [];

    service
      .getConversations({ page: 2, pageSize: 20 })
      .subscribe((result) => (items = result.items));

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(success({ items: [summary], page: 2, pageSize: 20, rowCount: 21, totalPages: 2 }));

    expect(items).toEqual([summary]);
  });

  it('reads one conversation and one page of messages', () => {
    let conversation: ConversationDetails | null = null;
    let page = 0;

    service.getConversation(5).subscribe((value) => (conversation = value));
    service.getMessages(5, { page: 1, pageSize: 50 }).subscribe((value) => (page = value.page));

    const detailRequest = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5`)
    );

    expect(detailRequest.request.method).toBe('GET');
    detailRequest.flush(success(details));

    const messagesRequest = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/messages`)
    );

    expect(messagesRequest.request.params.get('page')).toBe('1');
    expect(messagesRequest.request.params.get('pageSize')).toBe('50');
    messagesRequest.flush(
      success({ items: [message], page: 1, pageSize: 50, rowCount: 1, totalPages: 1 })
    );

    expect(conversation).toEqual(details);
    expect(page).toBe(1);
  });

  it('sends a text message as { content }', () => {
    let sent: Message | null = null;

    service.sendMessage(5, 'پیام من').subscribe((value) => (sent = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/messages`)
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ content: 'پیام من' });
    request.flush(success(message));

    expect(sent).toEqual(message);
  });

  it('uploads attachments as multipart fields content + attachments and forwards progress', () => {
    const events: MessageUploadEvent[] = [];
    const files = [
      new File(['png'], 'one.png', { type: 'image/png' }),
      new File(['jpg'], 'two.jpg', { type: 'image/jpeg' })
    ];

    service.sendMessageWithAttachments(5, 'با تصویر', files).subscribe((event) => events.push(event));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/messages/attachments`)
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toBeInstanceOf(FormData);
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    const body = request.request.body as FormData;

    expect(body.get('content')).toBe('با تصویر');
    expect(body.getAll('attachments')).toHaveLength(2);
    expect((body.getAll('attachments')[0] as File).name).toBe('one.png');

    request.event({ type: HttpEventType.UploadProgress, loaded: 50, total: 100 });
    request.event({ type: HttpEventType.UploadProgress, loaded: 100, total: 100 });
    request.flush(success(message));

    expect(events).toEqual([
      { kind: 'progress', percent: 50 },
      { kind: 'progress', percent: 100 },
      { kind: 'done', message }
    ]);
  });

  it('omits content from the multipart body when only files are sent', () => {
    const file = new File(['png'], 'one.png', { type: 'image/png' });

    service.sendMessageWithAttachments(5, '   ', [file]).subscribe();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/messages/attachments`)
    );
    const body = request.request.body as FormData;

    expect(body.has('content')).toBe(false);
    expect(body.getAll('attachments')).toHaveLength(1);
    request.flush(success(message));
  });

  it('marks a conversation read with an empty body', () => {
    let readAt = '';

    service.markRead(5).subscribe((value) => (readAt = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/read`)
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success('2026-12-17T10:00:00'));

    expect(readAt).toBe('2026-12-17T10:00:00');
  });

  it('reads the unread count as a bare number', () => {
    let count = -1;

    service.getUnreadCount(5).subscribe((value) => (count = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/5/unread-count`)
    );

    expect(request.request.method).toBe('GET');
    request.flush(success(3));

    expect(count).toBe(3);
  });

  it('downloads an attachment as a Blob with credentials, never a raw image URL', () => {
    let blob: Blob | null = null;

    service.downloadAttachment(9).subscribe((value) => (blob = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/attachments/9`)
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(new Blob(['png'], { type: 'image/png' }));

    expect(blob).toBeInstanceOf(Blob);
  });
});
