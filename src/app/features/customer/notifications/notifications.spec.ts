import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { signal } from '@angular/core';
import { vi } from 'vitest';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { NotificationsPage } from './notifications';
import { NotificationsUnreadService } from './notifications-unread.service';
import { AppNotification } from './notifications.models';

@Component({ selector: 'app-blank', standalone: true, template: '' })
class BlankPage {}

const unreadOne: AppNotification = {
  id: 1,
  type: 'BookingConfirmed',
  title: 'Booking confirmed',
  message: 'English backend text',
  referenceType: 'Booking',
  referenceId: 7,
  isRead: false,
  readAt: null,
  createdAt: '2026-12-12T09:00:00'
};

const readOne: AppNotification = {
  id: 2,
  type: 'NewMessageReceived',
  title: 'New message',
  message: 'English backend text',
  referenceType: 'Conversation',
  referenceId: 5,
  isRead: true,
  readAt: '2026-12-12T09:30:00',
  createdAt: '2026-12-12T08:00:00'
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('NotificationsPage', () => {
  let fixture: ComponentFixture<NotificationsPage>;
  let http: HttpTestingController;
  let router: Router;
  let unread: { unreadCount: ReturnType<typeof signal<number>>; refresh: ReturnType<typeof vi.fn> };
  let snackbar: { show: ReturnType<typeof vi.fn> };

  async function setup(): Promise<void> {
    unread = { unreadCount: signal(2), refresh: vi.fn() };
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [NotificationsPage],
      providers: [
        provideRouter([
          { path: 'customer/bookings/:id', component: BlankPage },
          { path: 'provider/bookings/:id', component: BlankPage },
          { path: 'customer/messages/:id', component: BlankPage }
        ]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NotificationsUnreadService, useValue: unread },
        { provide: SnackbarService, useValue: snackbar },
        {
          provide: AuthenticateService,
          useValue: {
            hasPermission: (permission: string) =>
              [
                'notificationsGetMyNotifications',
                'notificationsMarkAsRead',
                'notificationsMarkAllAsRead'
              ].includes(permission)
          }
        }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(NotificationsPage);
    fixture.detectChanges();

    http
      .expectOne((request) => request.url.endsWith('/customer/notifications'))
      .flush(
        success({
          items: [unreadOne, readOne],
          page: 1,
          pageSize: 20,
          rowCount: 2,
          totalPages: 2
        })
      );
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;
  const buttons = (): HTMLButtonElement[] =>
    Array.from(fixture.nativeElement.querySelectorAll('button')) as HTMLButtonElement[];

  afterEach(() => http.verify());

  it('renders Persian type copy and never the English backend text', async () => {
    await setup();

    expect(text()).toContain('نوبت تأیید شد');
    expect(text()).toContain('پیام تازه');
    expect(text()).toContain('خوانده‌نشده');
    expect(text()).not.toContain('English backend text');
    expect(text()).toContain('به وقت شما');
  });

  it('filters unread with isRead=false and shows a no-results state', async () => {
    await setup();

    const unreadOption = Array.from(
      fixture.nativeElement.querySelectorAll('.app-segmented__option')
    ).find((option) => (option as HTMLElement).textContent?.trim() === 'خوانده‌نشده') as HTMLElement;

    unreadOption.click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/notifications')
    );

    expect(request.request.params.get('isRead')).toBe('false');
    request.flush(success({ items: [], page: 1, pageSize: 20, rowCount: 0, totalPages: 0 }));
    fixture.detectChanges();

    expect(text()).toContain('اعلانی با این فیلتر پیدا نشد.');
  });

  it('marks an unread row read and follows its booking link', async () => {
    await setup();

    (fixture.nativeElement.querySelector('.notif-item') as HTMLButtonElement).click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/notifications/1/read')
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success({ ...unreadOne, isRead: true, readAt: '2026-12-12T10:00:00' }));
    fixture.detectChanges();
    await fixture.whenStable();

    expect(unread.refresh).toHaveBeenCalled();
    expect(router.url).toBe('/customer/bookings/7');
  });

  it('deep-links a NewMessageReceived notification to the conversation thread', async () => {
    await setup();

    const rows = fixture.nativeElement.querySelectorAll(
      '.notif-item'
    ) as NodeListOf<HTMLButtonElement>;

    rows[1].click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(router.url).toBe('/customer/messages/5');
  });

  it('marks all notifications read and reloads the list and badge', async () => {
    await setup();

    const markAll = buttons().find(
      (candidate) => candidate.textContent?.trim() === 'خواندن همه'
    )!;
    markAll.click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/notifications/read-all')
    );

    expect(request.request.body).toEqual({});
    request.flush(success(2));
    fixture.detectChanges();

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications'))
      .flush(
        success({
          items: [{ ...unreadOne, isRead: true }, readOne],
          page: 1,
          pageSize: 20,
          rowCount: 2,
          totalPages: 1
        })
      );
    fixture.detectChanges();

    expect(unread.refresh).toHaveBeenCalled();
    expect(snackbar.show).toHaveBeenCalledWith('همهٔ اعلان‌ها خوانده شد.', {
      tone: 'success'
    });
    expect(text()).toContain('همهٔ اعلان‌ها نمایش داده شد.');
  });

  it('loads the next page and appends the rows', async () => {
    await setup();

    buttons()
      .find((candidate) => candidate.textContent?.trim() === 'بارگذاری بیشتر')!
      .click();
    fixture.detectChanges();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/notifications')
    );

    expect(request.request.params.get('page')).toBe('2');
    request.flush(
      success({
        items: [
          {
            ...readOne,
            id: 3,
            type: 'BookingCancelled',
            referenceType: 'Booking',
            referenceId: 9
          }
        ],
        page: 2,
        pageSize: 20,
        rowCount: 3,
        totalPages: 2
      })
    );
    fixture.detectChanges();

    expect(text()).toContain('نوبت لغو شد');
    expect(text()).toContain('همهٔ اعلان‌ها نمایش داده شد.');
  });

  it('renders the forbidden state on 403', async () => {
    TestBed.resetTestingModule();

    unread = { unreadCount: signal(0), refresh: vi.fn() };
    snackbar = { show: vi.fn() };

    await TestBed.configureTestingModule({
      imports: [NotificationsPage],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: NotificationsUnreadService, useValue: unread },
        { provide: SnackbarService, useValue: snackbar },
        {
          provide: AuthenticateService,
          useValue: { hasPermission: () => true }
        }
      ]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(NotificationsPage);
    fixture.detectChanges();

    http
      .expectOne((request) => request.url.endsWith('/customer/notifications'))
      .flush(
        { isSuccess: false, status: 'Forbidden', message: 'no', errors: [] },
        { status: 403, statusText: 'Forbidden' }
      );
    fixture.detectChanges();

    expect(text()).toContain('دسترسی به اعلان‌های این حساب مجاز نیست.');
  });
});
