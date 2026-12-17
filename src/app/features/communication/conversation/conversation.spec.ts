import { HttpEventType, provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PageChromeService, PageRefreshAction } from '../../../core/ui/page-chrome.service';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { ConversationPage } from './conversation';
import {
  ConversationDetails,
  Message,
  PagedResult
} from '../communication.models';

const conversation: ConversationDetails = {
  id: 5,
  customerUserId: 1,
  providerUserId: 2,
  participants: [
    { userId: 1, name: 'من' },
    { userId: 2, name: 'دکتر احمدی' }
  ],
  lastMessage: {
    id: 11,
    senderUserId: 1,
    content: 'پاسخ',
    createdAt: '2026-12-17T09:05:00',
    hasAttachments: false
  },
  unreadCount: 1,
  createdAt: '2026-12-17T08:00:00'
};

const fromOther: Message = {
  id: 10,
  conversationId: 5,
  senderUserId: 2,
  content: 'سلام',
  createdAt: '2026-12-17T09:00:00',
  attachments: []
};

const own: Message = {
  id: 11,
  conversationId: 5,
  senderUserId: 1,
  content: 'پاسخ',
  createdAt: '2026-12-17T09:05:00',
  attachments: []
};

const pageOne: PagedResult<Message> = {
  items: [fromOther, own],
  page: 1,
  pageSize: 50,
  rowCount: 60,
  totalPages: 2
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

const permissions = [
  'messagesGetConversationMessages',
  'messagesSendMessage',
  'messagesMarkConversationAsRead',
  'messagesDownloadAttachment'
];

describe('ConversationPage', () => {
  let fixture: ComponentFixture<ConversationPage>;
  let http: HttpTestingController;
  let router: Router;
  let chrome: {
    title: ReturnType<typeof signal<string | null>>;
    refresh: ReturnType<typeof signal<PageRefreshAction | null>>;
    setTitle: ReturnType<typeof vi.fn>;
    setRefresh: ReturnType<typeof vi.fn>;
    reset: ReturnType<typeof vi.fn>;
  };
  let snackbar: { show: ReturnType<typeof vi.fn> };
  let allowed: string[];

  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    allowed = [...permissions];
    URL.createObjectURL = vi.fn(() => 'blob:mock-url') as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
  });

  afterEach(() => {
    http.verify();
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.restoreAllMocks();
  });

  async function setup(): Promise<void> {
    chrome = {
      title: signal<string | null>(null),
      refresh: signal<PageRefreshAction | null>(null),
      setTitle: vi.fn(),
      setRefresh: vi.fn(),
      reset: vi.fn()
    };
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [ConversationPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthenticateService,
          useValue: {
            getCurrentUser: () => ({ id: 1 }),
            hasPermission: (permission: string) => allowed.includes(permission)
          }
        },
        { provide: PageChromeService, useValue: chrome },
        { provide: SnackbarService, useValue: snackbar },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({ id: '5' }),
              data: { messagesBase: '/customer/messages', homePath: '/customer/bookings' }
            }
          }
        }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ConversationPage);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const messageTexts = (): string[] =>
    Array.from(
      fixture.nativeElement.querySelectorAll('.conv__text') as NodeListOf<HTMLElement>
    ).map((element) => element.textContent?.trim() ?? '');

  function flushThread(
    details: ConversationDetails = conversation,
    page: PagedResult<Message> = pageOne
  ): void {
    const requests = http.match((candidate) =>
      candidate.url.includes('/customer/conversations/5')
    );
    const detailsRequest = requests.find((candidate) =>
      candidate.request.url.endsWith('/customer/conversations/5')
    );
    const messagesRequest = requests.find((candidate) =>
      candidate.request.url.endsWith('/customer/conversations/5/messages')
    );

    expect(detailsRequest).toBeTruthy();
    expect(messagesRequest).toBeTruthy();

    detailsRequest!.flush(success(details));
    messagesRequest!.flush(success(page));
  }

  function flushRead(): void {
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/read')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success('2026-12-17T10:00:00'));
  }

  function setComposer(value: string): void {
    const textarea = fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement;

    textarea.value = value;
    textarea.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function sendButton(): HTMLButtonElement {
    return fixture.nativeElement.querySelector(
      'button[aria-label="ارسال پیام"]'
    ) as HTMLButtonElement;
  }

  function selectFiles(files: File[]): void {
    const input = fixture.nativeElement.querySelector('input[type="file"]') as HTMLInputElement;

    Object.defineProperty(input, 'files', { value: files, configurable: true });
    input.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('loads details and page 1, sets the app-bar title, marks unread read, and renders chronologically', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    expect(chrome.setTitle).toHaveBeenCalledWith('دکتر احمدی');
    expect(chrome.setRefresh).toHaveBeenCalled();
    expect(chrome.setRefresh.mock.calls[0][0].label).toBe('به‌روزرسانی گفت‌وگو');

    expect(messageTexts()).toEqual(['سلام', 'پاسخ']);
    expect(text()).toContain('به وقت شما');

    const rows = Array.from(
      fixture.nativeElement.querySelectorAll('.conv__row') as NodeListOf<HTMLElement>
    );

    expect(rows[0].classList.contains('conv__row--own')).toBe(false);
    expect(rows[1].classList.contains('conv__row--own')).toBe(true);
  });

  it('does not call read when the account lacks messagesMarkConversationAsRead', async () => {
    await setup();
    allowed = allowed.filter((permission) => permission !== 'messagesMarkConversationAsRead');

    flushThread();
    fixture.detectChanges();

    http.expectNone((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/read')
    );

    expect(messageTexts()).toEqual(['سلام', 'پاسخ']);
  });

  it('prepends older pages in chronological order', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    const older = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('بارگذاری پیام‌های قدیمی‌تر'))!;

    older.click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/messages')
    );

    expect(request.request.params.get('page')).toBe('2');
    request.flush(
      success({
        items: [
          { ...fromOther, id: 8, content: 'قدیمی ۱' },
          { ...fromOther, id: 9, content: 'قدیمی ۲' }
        ],
        page: 2,
        pageSize: 50,
        rowCount: 60,
        totalPages: 2
      })
    );
    fixture.detectChanges();

    expect(messageTexts()).toEqual(['قدیمی ۱', 'قدیمی ۲', 'سلام', 'پاسخ']);
    expect(text()).toContain('ابتدای گفت‌وگو');
  });

  it('marks read again when a refresh brings a newer message from the other party', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    const action = chrome.setRefresh.mock.calls[0][0] as PageRefreshAction;

    action.run();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/messages')
    );

    expect(request.request.params.get('page')).toBe('1');
    request.flush(
      success({
        items: [
          fromOther,
          own,
          {
            ...fromOther,
            id: 12,
            content: 'پیام تازه',
            createdAt: '2026-12-17T10:00:00'
          }
        ],
        page: 1,
        pageSize: 50,
        rowCount: 61,
        totalPages: 2
      })
    );
    flushRead();
    fixture.detectChanges();

    expect(messageTexts()).toEqual(['سلام', 'پاسخ', 'پیام تازه']);
  });

  it('renders the not-found state for a non-participant 404 without a forbidden leak', async () => {
    await setup();

    const requests = http.match((candidate) =>
      candidate.url.includes('/customer/conversations/5')
    );
    const detailsRequest = requests.find((candidate) =>
      candidate.request.url.endsWith('/customer/conversations/5')
    )!;

    // `forkJoin` errors on the first failure and cancels the sibling request.
    detailsRequest.flush(
      { isSuccess: false, status: 'NotFound', message: 'Conversation not found.', errors: [] },
      { status: 404, statusText: 'Not Found' }
    );
    fixture.detectChanges();

    expect(text()).toContain('این گفت‌وگو یافت نشد.');
    expect(text()).not.toContain('دسترسی');
    expect(fixture.nativeElement.querySelector('textarea')).toBeNull();
  });

  it('validates the 2000-character limit, keeps the draft on relative flow, and refetches after a text send', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    setComposer('a'.repeat(2001));
    expect(text()).toContain('۲۰۰۱ / ۲۰۰۰');

    sendButton().click();
    fixture.detectChanges();

    expect(text()).toContain('متن پیام نباید بیشتر از ۲۰۰۰ نویسه باشد.');
    http.expectNone(
      (candidate) =>
        candidate.url.endsWith('/customer/conversations/5/messages') &&
        candidate.method === 'POST'
    );

    setComposer('سلام تازه');
    sendButton().click();
    fixture.detectChanges();

    const send = http.expectOne(
      (candidate) =>
        candidate.url.endsWith('/customer/conversations/5/messages') &&
        candidate.method === 'POST'
    );

    expect(send.request.body).toEqual({ content: 'سلام تازه' });
    send.flush(
      success({
        id: 12,
        conversationId: 5,
        senderUserId: 1,
        content: 'سلام تازه',
        createdAt: '2026-12-17T10:00:00',
        attachments: []
      })
    );
    fixture.detectChanges();

    const refetch = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/messages')
    );

    expect(refetch.request.params.get('page')).toBe('1');
    refetch.flush(
      success({
        items: [
          fromOther,
          own,
          {
            id: 12,
            conversationId: 5,
            senderUserId: 1,
            content: 'سلام تازه',
            createdAt: '2026-12-17T10:00:00',
            attachments: []
          }
        ],
        page: 1,
        pageSize: 50,
        rowCount: 61,
        totalPages: 2
      })
    );
    fixture.detectChanges();

    expect(messageTexts()).toEqual(['سلام', 'پاسخ', 'سلام تازه']);
    expect((fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement).value).toBe('');
  });

  it('rejects more than four files, oversize files and unsupported types', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    const png = (name: string) => new File(['png'], name, { type: 'image/png' });

    selectFiles([png('1.png'), png('2.png'), png('3.png'), png('4.png'), png('5.png')]);
    expect(text()).toContain('حداکثر ۴ تصویر در هر پیام می‌توانید بفرستید.');
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(0);

    const big = png('big.png');

    Object.defineProperty(big, 'size', { value: 5 * 1024 * 1024 + 1 });
    selectFiles([big]);
    expect(text()).toContain('حجم هر تصویر نباید بیشتر از ۵ مگابایت باشد.');
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(0);

    selectFiles([new File(['gif'], 'anim.gif', { type: 'image/gif' })]);
    expect(text()).toContain('فقط تصویر JPEG، PNG یا WebP پشتیبانی می‌شود.');
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(0);

    selectFiles([png('photo.png')]);
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(1);
    expect(fixture.nativeElement.querySelector('.conv__selected-thumb')).toBeTruthy();

    (fixture.nativeElement.querySelector('button[aria-label="حذف تصویر"]') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(0);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('uploads with attachments, shows progress, keeps the draft on failure, and clears + refetches on success', async () => {
    await setup();
    flushThread();
    flushRead();
    fixture.detectChanges();

    selectFiles([new File(['png'], 'photo.png', { type: 'image/png' })]);
    setComposer('با تصویر');
    sendButton().click();
    fixture.detectChanges();

    const upload = http.expectOne(
      (candidate) =>
        candidate.url.endsWith('/customer/conversations/5/messages/attachments')
    );

    expect(upload.request.method).toBe('POST');
    expect(upload.request.body).toBeInstanceOf(FormData);

    const body = upload.request.body as FormData;

    expect(body.get('content')).toBe('با تصویر');
    expect(body.getAll('attachments')).toHaveLength(1);

    upload.event({ type: HttpEventType.UploadProgress, loaded: 30, total: 100 });
    fixture.detectChanges();

    expect(text()).toContain('در حال ارسال… ۳۰٪');

    upload.flush(
      { isSuccess: false, status: 'Error', message: 'The message could not be sent.', errors: [] },
      { status: 500, statusText: 'Server Error' }
    );
    fixture.detectChanges();

    expect(text()).toContain('ارسال پیام ناموفق بود؛ دوباره تلاش کنید.');
    expect((fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement).value).toBe(
      'با تصویر'
    );
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(1);
    expect(snackbar.show).toHaveBeenCalled();
    http.expectNone(
      (candidate) =>
        candidate.url.endsWith('/customer/conversations/5/messages') &&
        candidate.method === 'GET'
    );

    sendButton().click();
    fixture.detectChanges();

    const retry = http.expectOne(
      (candidate) =>
        candidate.url.endsWith('/customer/conversations/5/messages/attachments')
    );

    retry.flush(
      success({
        id: 12,
        conversationId: 5,
        senderUserId: 1,
        content: 'با تصویر',
        createdAt: '2026-12-17T10:00:00',
        attachments: []
      })
    );
    fixture.detectChanges();

    const refetch = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/5/messages')
    );

    refetch.flush(
      success({
        items: [
          fromOther,
          own,
          {
            id: 12,
            conversationId: 5,
            senderUserId: 1,
            content: 'با تصویر',
            createdAt: '2026-12-17T10:00:00',
            attachments: []
          }
        ],
        page: 1,
        pageSize: 50,
        rowCount: 61,
        totalPages: 2
      })
    );
    fixture.detectChanges();

    expect(messageTexts()).toEqual(['سلام', 'پاسخ', 'با تصویر']);
    expect((fixture.nativeElement.querySelector('textarea') as HTMLTextAreaElement).value).toBe('');
    expect(fixture.nativeElement.querySelectorAll('.conv__selected-item')).toHaveLength(0);
  });

  it('creates a Blob object URL for an attachment and revokes it on destroy', async () => {
    await setup();
    flushThread(conversation, {
      ...pageOne,
      items: [
        fromOther,
        {
          ...own,
          content: 'عکس',
          attachments: [
            { id: 9, originalFileName: 'photo.png', contentType: 'image/png', fileSize: 1234 }
          ]
        }
      ]
    });
    flushRead();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/attachments/9')
    );

    expect(request.request.responseType).toBe('blob');
    expect(request.request.withCredentials).toBe(true);
    request.flush(new Blob(['png'], { type: 'image/png' }));
    fixture.detectChanges();

    expect(URL.createObjectURL).toHaveBeenCalled();
    const image = fixture.nativeElement.querySelector('.att-image__img') as HTMLImageElement;

    expect(image.getAttribute('src')).toBe('blob:mock-url');

    fixture.destroy();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });
});
