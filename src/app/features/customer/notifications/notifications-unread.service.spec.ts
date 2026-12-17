import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BehaviorSubject } from 'rxjs';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { NotificationsUnreadService } from './notifications-unread.service';

const success = <T>(data: T) => ({
  isSuccess: true,
  status: 'Success',
  message: 'ok',
  errors: [],
  data
});

describe('NotificationsUnreadService', () => {
  let service: NotificationsUnreadService;
  let http: HttpTestingController;
  let user$: BehaviorSubject<unknown>;
  let loggedIn: boolean;

  beforeEach(() => {
    user$ = new BehaviorSubject<unknown>({ id: 1 });
    loggedIn = true;

    TestBed.configureTestingModule({
      providers: [
        NotificationsUnreadService,
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: AuthenticateService,
          useValue: {
            currentUser$: user$.asObservable(),
            isLoggedIn: () => loggedIn,
            hasPermission: () => true
          }
        }
      ]
    });

    service = TestBed.inject(NotificationsUnreadService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('reads the server count on session start', () => {
    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/notifications/unread-count')
    );

    request.flush(success(3));

    expect(service.unreadCount()).toBe(3);
  });

  it('refreshes on window focus', () => {
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications/unread-count'))
      .flush(success(3));

    window.dispatchEvent(new Event('focus'));

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications/unread-count'))
      .flush(success(0));

    expect(service.unreadCount()).toBe(0);
  });

  it('keeps the last count when the background read fails', () => {
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications/unread-count'))
      .flush(success(5));

    window.dispatchEvent(new Event('focus'));

    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications/unread-count'))
      .flush('boom', { status: 500, statusText: 'Server Error' });

    expect(service.unreadCount()).toBe(5);
  });

  it('clears the count on logout', () => {
    http
      .expectOne((candidate) => candidate.url.endsWith('/customer/notifications/unread-count'))
      .flush(success(7));

    expect(service.unreadCount()).toBe(7);

    loggedIn = false;
    user$.next(null);

    expect(service.unreadCount()).toBe(0);
  });
});
