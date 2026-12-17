import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter, Router, convertToParamMap } from '@angular/router';
import { vi } from 'vitest';

import { ConversationListPage } from './conversation-list';
import { ConversationSummary } from '../communication.models';

const first: ConversationSummary = {
  id: 5,
  customerUserId: 1,
  providerUserId: 2,
  otherParticipantUserId: 2,
  otherParticipantName: 'دکتر احمدی',
  lastMessage: 'سلام، وقت بخیر',
  lastMessageAt: '2026-12-17T09:00:00',
  unreadCount: 2,
  createdAt: '2026-12-17T08:00:00'
};

const second: ConversationSummary = {
  id: 6,
  customerUserId: 1,
  providerUserId: 3,
  otherParticipantUserId: 3,
  otherParticipantName: 'کلینیک مهر',
  lastMessage: '',
  lastMessageAt: '2026-12-16T08:00:00',
  unreadCount: 0,
  createdAt: '2026-12-16T07:00:00'
};

const third: ConversationSummary = {
  id: 7,
  customerUserId: 1,
  providerUserId: 4,
  otherParticipantUserId: 4,
  otherParticipantName: 'مرکز سلامت',
  lastMessage: null,
  lastMessageAt: null,
  unreadCount: 0,
  createdAt: '2026-12-15T07:00:00'
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('ConversationListPage', () => {
  let fixture: ComponentFixture<ConversationListPage>;
  let http: HttpTestingController;
  let router: Router;

  const text = (): string => fixture.nativeElement.textContent as string;

  async function setup(
    messagesBase = '/customer/messages',
    homePath = '/customer/bookings'
  ): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [ConversationListPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap({}),
              data: { messagesBase, homePath }
            }
          }
        }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    vi.spyOn(router, 'navigate').mockResolvedValue(true);
    vi.spyOn(router, 'navigateByUrl').mockResolvedValue(true);
    fixture = TestBed.createComponent(ConversationListPage);
    fixture.detectChanges();
  }

  function flushPage(items: readonly ConversationSummary[], totalPages: number, page = 1): void {
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations')
    );

    expect(request.request.params.get('page')).toBe(String(page));
    expect(request.request.params.get('pageSize')).toBe('20');

    request.flush(
      success({
        items,
        page,
        pageSize: 20,
        rowCount: items.length + (totalPages - page) * 20,
        totalPages
      })
    );
    fixture.detectChanges();
  }

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  it('renders server order, previews, the attachment-only indicator and unread badges', async () => {
    await setup();
    flushPage([first, second, third], 2);

    const rows = Array.from(
      fixture.nativeElement.querySelectorAll('.conv-row') as NodeListOf<HTMLButtonElement>
    );

    expect(rows).toHaveLength(3);
    expect(rows[0].textContent).toContain('دکتر احمدی');
    expect(rows[0].textContent).toContain('سلام، وقت بخیر');
    expect(rows[0].textContent).toContain('به وقت شما');
    expect(rows[0].querySelector('app-badge')?.textContent?.trim()).toBe('۲');

    expect(rows[1].textContent).toContain('کلینیک مهر');
    expect(rows[1].textContent).toContain('تصویر');
    expect(rows[1].querySelector('app-badge')).toBeNull();

    expect(rows[2].textContent).toContain('مرکز سلامت');
    expect(rows[2].textContent).toContain('هنوز پیامی نیست.');
  });

  it('navigates to the conversation in the active area mount', async () => {
    await setup();
    flushPage([first], 1);

    (fixture.nativeElement.querySelector('.conv-row') as HTMLButtonElement).click();

    expect(router.navigate).toHaveBeenCalledWith(['/customer/messages', 5]);
  });

  it('uses the provider mount paths when mounted under /provider', async () => {
    await setup('/provider/messages', '/provider/bookings');
    flushPage([first], 1);

    (fixture.nativeElement.querySelector('.conv-row') as HTMLButtonElement).click();

    expect(router.navigate).toHaveBeenCalledWith(['/provider/messages', 5]);
  });

  it('loads more rows and shows the explicit end state', async () => {
    await setup();
    flushPage([first, second, third], 2);

    const loadMore = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('بارگذاری بیشتر'))!;

    loadMore.click();
    fixture.detectChanges();
    flushPage([{ ...third, id: 8, otherParticipantName: 'مطب دوم' }], 2, 2);

    const rows = fixture.nativeElement.querySelectorAll('.conv-row') as NodeListOf<HTMLElement>;

    expect(rows).toHaveLength(4);
    expect(text()).toContain('مطب دوم');
    expect(text()).toContain('همهٔ گفت‌وگوها نمایش داده شد.');
    expect(
      Array.from(fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>)
        .some((button) => button.textContent?.includes('بارگذاری بیشتر'))
    ).toBe(false);
  });

  it('refreshes on the explicit action and on window focus', async () => {
    await setup();
    flushPage([first], 1);

    const refresh = fixture.nativeElement.querySelector(
      'button[aria-label="به‌روزرسانی پیام‌ها"]'
    ) as HTMLButtonElement;

    refresh.click();
    fixture.detectChanges();
    flushPage([{ ...first, unreadCount: 0, lastMessage: 'پیام تازه' }], 1);

    expect(text()).toContain('پیام تازه');
    expect(fixture.nativeElement.querySelector('app-badge')).toBeNull();

    window.dispatchEvent(new Event('focus'));
    flushPage([{ ...first, unreadCount: 1 }], 1);

    expect(fixture.nativeElement.querySelector('app-badge')?.textContent?.trim()).toBe('۱');
  });

  it('shows the empty state when there are no conversations', async () => {
    await setup();
    flushPage([], 0);

    expect(text()).toContain('هنوز گفت‌وگویی ندارید.');
  });

  it('shows the error state and retries the load', async () => {
    await setup();

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/conversations'))
      .flush(
        { isSuccess: false, status: 'Error', message: 'no', errors: [] },
        { status: 500, statusText: 'Server Error' }
      );
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('تلاش دوباره'))!;

    retry.click();
    fixture.detectChanges();
    flushPage([first], 1);

    expect(text()).toContain('دکتر احمدی');
  });

  it('renders the forbidden state on 403', async () => {
    await setup();

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/conversations'))
      .flush(
        { isSuccess: false, status: 'Forbidden', message: 'no', errors: [] },
        { status: 403, statusText: 'Forbidden' }
      );
    fixture.detectChanges();

    expect(text()).toContain('دسترسی به پیام‌های این حساب مجاز نیست.');
  });
});
