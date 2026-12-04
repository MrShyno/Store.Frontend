import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { AuthenticateService } from './auth-session.service';
import { TokenStorageService } from './token-storage.service';
import { API_CONFIG } from '../config/api.config';

const base = API_CONFIG.apiUrl;

const loginResponse = {
  data: {
    userId: 7,
    firstName: 'سارا',
    lastName: 'احمدی',
    accessToken: 'access-token-1',
    refreshToken: 'refresh-token-1',
    accessTokenExpiresAt: '2026-11-18T00:00:00Z'
  },
  isSuccess: true,
  status: 'Success',
  message: '',
  errors: []
};

const userWithRolesResponse = {
  data: {
    id: 7,
    firstName: 'سارا',
    lastName: 'احمدی',
    phone: '09120000000',
    email: 'sara@example.com',
    nationalCode: '0012345678',
    createdAt: '2026-01-01T00:00:00Z',
    roles: [
      {
        id: 2,
        name: 'User',
        disabled: false,
        description: '',
        permissions: ['bookingsCreateBooking', 'bookingsGetCustomerBookings']
      },
      {
        id: 3,
        name: 'SuperAdmin',
        disabled: false,
        description: '',
        permissions: ['usersGetAllUsers']
      }
    ],
    permissions: [{ id: 11, name: 'directOnlyPermission', description: '' }]
  },
  isSuccess: true,
  status: 'Success',
  message: '',
  errors: []
};

describe('AuthenticateService (characterization)', () => {
  let service: AuthenticateService;
  let tokenStorage: TokenStorageService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    sessionStorage.clear();

    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(AuthenticateService);
    tokenStorage = TestBed.inject(TokenStorageService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    sessionStorage.clear();
  });

  it('posts the login payload to the password endpoint', () => {
    service
      .login('09120000000', 'secret123', true, 'captcha-id', '1234')
      .subscribe();

    const request = httpMock.expectOne(
      `${base}/admin/Authentication/LoginWithPassword`
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({
      phone: '09120000000',
      password: 'secret123',
      rememberMe: true,
      captchaId: 'captcha-id',
      captchaAnswer: '1234'
    });

    request.flush(loginResponse);
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);
  });

  it('stores access and refresh tokens after a successful login', () => {
    service
      .login('09120000000', 'secret123', true, 'captcha-id', '1234')
      .subscribe();

    httpMock
      .expectOne(`${base}/admin/Authentication/LoginWithPassword`)
      .flush(loginResponse);

    expect(tokenStorage.getAccessToken()).toBe('access-token-1');
    expect(tokenStorage.getRefreshToken()).toBe('refresh-token-1');

    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);
  });

  it('fails the login observable when the backend reports isSuccess=false', () => {
    let failed = false;

    service
      .login('09120000000', 'secret123', true, 'captcha-id', '1234')
      .subscribe({ error: () => (failed = true) });

    httpMock
      .expectOne(`${base}/admin/Authentication/LoginWithPassword`)
      .flush({ data: null, isSuccess: false, status: 'Error', message: 'bad', errors: [] });

    expect(failed).toBe(true);
    expect(tokenStorage.hasTokens()).toBe(false);
  });

  it('loads the current user and derives permissions from roles', () => {
    service.fetchUserWithRolePermissions().subscribe();

    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    expect(service.getCurrentUser()?.id).toBe(7);
    expect(service.hasPermission('bookingsCreateBooking')).toBe(true);
    expect(service.hasPermission('usersGetAllUsers')).toBe(true);
    expect(service.hasPermission('platformBookingFeeUpdate')).toBe(false);
  });

  it('supports any/all permission checks', () => {
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    expect(service.hasAnyPermission(['missing', 'usersGetAllUsers'])).toBe(true);
    expect(service.hasAnyPermission(['missing', 'alsoMissing'])).toBe(false);
    expect(
      service.hasAllPermissions(['usersGetAllUsers', 'bookingsCreateBooking'])
    ).toBe(true);
    expect(
      service.hasAllPermissions(['usersGetAllUsers', 'platformBookingFeeUpdate'])
    ).toBe(false);
  });

  it('unions role permissions with direct user permissions', () => {
    // UserFullData.permissions carries direct grants (UserPermission join),
    // disjoint from roles[].permissions; both must be honoured (§25.4).
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    expect(service.hasPermission('directOnlyPermission')).toBe(true);
    expect(service.hasPermission('usersGetAllUsers')).toBe(true);
    expect(service.hasPermission('missingPermission')).toBe(false);
  });

  it('collapses duplicate permissions from roles and direct grants', () => {
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush({
        ...userWithRolesResponse,
        data: {
          ...userWithRolesResponse.data,
          permissions: [
            { id: 12, name: 'usersGetAllUsers', description: '' },
            { id: 12, name: 'usersGetAllUsers', description: '' }
          ]
        }
      });

    expect(service.hasPermission('usersGetAllUsers')).toBe(true);
    expect(service.hasAnyPermission(['usersGetAllUsers', 'usersGetAllUsers'])).toBe(true);
  });

  it('allows a direct-grant-only permission to satisfy any/all checks', () => {
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush({
        ...userWithRolesResponse,
        data: {
          ...userWithRolesResponse.data,
          roles: [],
          permissions: [{ id: 13, name: 'directOnlyPermission', description: '' }]
        }
      });

    expect(service.hasPermission('directOnlyPermission')).toBe(true);
    expect(service.hasPermission('usersGetAllUsers')).toBe(false);
    expect(service.hasAllPermissions(['directOnlyPermission'])).toBe(true);
  });

  it('persists only non-sensitive identity in sessionStorage', () => {
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    const stored = sessionStorage.getItem('user_info');

    expect(stored).not.toBeNull();
    expect(JSON.parse(stored as string)).toEqual({
      userId: 7,
      firstName: 'سارا',
      lastName: 'احمدی'
    });
    expect(stored).not.toContain('access-token-1');
    expect(stored).not.toContain('refresh-token-1');
  });

  it('reports the logged-in state through the current-user subject', () => {
    expect(service.isLoggedIn()).toBe(false);

    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    expect(service.isLoggedIn()).toBe(true);
  });

  it('clears tokens, current user, permissions and stored identity on logout', () => {
    service.fetchUserWithRolePermissions().subscribe();
    httpMock
      .expectOne(`${base}/admin/Users/GetUserWithRolePermissions`)
      .flush(userWithRolesResponse);

    tokenStorage.setTokens('access-token-1', 'refresh-token-1');

    service.logout().subscribe();

    expect(httpMock.expectOne(`${base}/admin/Authentication/Logout`).request.method)
      .toBe('POST');

    expect(tokenStorage.hasTokens()).toBe(false);
    expect(service.isLoggedIn()).toBe(false);
    expect(service.getCurrentUser()).toBeNull();
    expect(service.hasPermission('usersGetAllUsers')).toBe(false);
    expect(sessionStorage.getItem('user_info')).toBeNull();
  });

  it('posts to the refresh endpoint without a body', () => {
    service.refreshToken().subscribe();

    const request = httpMock.expectOne(
      `${base}/admin/Authentication/RefreshToken`
    );

    expect(request.request.method).toBe('POST');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.body).toEqual({});

    request.flush({ isSuccess: true });
  });
});
