import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';

import { SILENT_HTTP_ERRORS } from '../../../core/api/http-context';
import { NotificationsApi } from './notifications.api';
import { AppNotification } from './notifications.models';

const notification: AppNotification = {
  id: 9,
  type: 'BookingConfirmed',
  title: 'Booking confirmed',
  message: 'Your booking is confirmed.',
  referenceType: 'Booking',
  referenceId: 7,
  isRead: false,
  readAt: null,
  createdAt: '2026-12-12T09:00:00'
};

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('NotificationsApi', () => {
  let service: NotificationsApi;
  let http: HttpTestingController;

  const BASE = '/customer/notifications';

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [NotificationsApi, provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(NotificationsApi);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('sends only the filter and paging parameters it was given', () => {
    let items: readonly AppNotification[] = [];

    service
      .getNotifications({ isRead: false, page: 2, pageSize: 20 })
      .subscribe((result) => (items = result.items));

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('isRead')).toBe('false');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('20');
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(
      success({ items: [notification], page: 2, pageSize: 20, rowCount: 21, totalPages: 2 })
    );

    expect(items).toEqual([notification]);
  });

  it('omits isRead when the filter is "all"', () => {
    service.getNotifications({ page: 1, pageSize: 20 }).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(BASE));

    expect(request.request.params.has('isRead')).toBe(false);
    request.flush(success({ items: [], page: 1, pageSize: 20, rowCount: 0, totalPages: 0 }));
  });

  it('reads the unread count as a bare number', () => {
    let count = -1;

    service.getUnreadCount().subscribe((value) => (count = value));

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith(`${BASE}/unread-count`)
    );

    expect(request.request.method).toBe('GET');
    request.flush(success(4));

    expect(count).toBe(4);
  });

  it('marks one notification read with an empty body', () => {
    service.markRead(9).subscribe();

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/9/read`));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success({ ...notification, isRead: true, readAt: '2026-12-12T10:00:00' }));
  });

  it('marks all notifications read and reads the changed count', () => {
    let changed = -1;

    service.markAllAsRead().subscribe((value) => (changed = value));

    const request = http.expectOne((candidate) => candidate.url.endsWith(`${BASE}/read-all`));

    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({});
    request.flush(success(3));

    expect(changed).toBe(3);
  });
});
