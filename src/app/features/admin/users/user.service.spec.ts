import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';

import { UserService } from './user.service';
import { API_CONFIG } from '../../../core/config/api.config';

const base = API_CONFIG.apiUrl;

describe('UserService (characterization)', () => {
  let service: UserService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });

    service = TestBed.inject(UserService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('lists users with paging, filtering and ordering query parameters', () => {
    service
      .getAllUsers({ filter: 'firstName=*سارا', orderBy: 'createdAt desc', page: 1, pageSize: 10 })
      .subscribe();

    const request = httpMock.expectOne(
      req => req.url === `${base}/admin/Users/GetAllUsers`
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.params.get('filter')).toBe('firstName=*سارا');
    expect(request.request.params.get('orderBy')).toBe('createdAt desc');
    expect(request.request.params.get('page')).toBe('1');
    expect(request.request.params.get('pageSize')).toBe('10');

    request.flush({ data: { items: [], page: 1, pageSize: 10, rowCount: 0, totalPages: 1 } });
  });

  it('reads a single user by id', () => {
    service.getUserById(4).subscribe();

    const request = httpMock.expectOne(`${base}/admin/Users/GetUserById/4`);
    expect(request.request.method).toBe('GET');
    request.flush({ data: { id: 4 } });
  });

  it('creates a user with a POST to CreateUser', () => {
    const payload = {
      firstName: 'علی',
      lastName: 'رضایی',
      password: 'secret123',
      phone: '09120000001',
      email: 'ali@example.com',
      meliCode: '0012345678'
    };

    service.createUser(payload).subscribe();

    const request = httpMock.expectOne(`${base}/admin/Users/CreateUser`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(payload);
    request.flush({ isSuccess: true });
  });

  it('updates a user with a PUT to UpdateUser', () => {
    const payload = {
      id: 4,
      firstName: 'علی',
      lastName: 'رضایی',
      phone: '09120000001'
    };

    service.updateUser(payload).subscribe();

    const request = httpMock.expectOne(`${base}/admin/Users/UpdateUser`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual(payload);
    request.flush({ isSuccess: true });
  });

  it('soft-deletes and revokes users through their existing routes', () => {
    service.removeUser(9).subscribe();
    const remove = httpMock.expectOne(`${base}/admin/Users/RemoveUser/9`);
    expect(remove.request.method).toBe('DELETE');
    remove.flush({ isSuccess: true });

    service.revokeUser(9).subscribe();
    const revoke = httpMock.expectOne(`${base}/admin/Users/RevokeUser/9`);
    expect(revoke.request.method).toBe('GET');
    revoke.flush({ isSuccess: true });
  });

  it('disables and enables a user with the userId body contract', () => {
    service.disableUser(9).subscribe();
    const disable = httpMock.expectOne(`${base}/admin/Users/DisableUserById`);
    expect(disable.request.method).toBe('POST');
    expect(disable.request.body).toEqual({ userId: 9 });
    disable.flush({ isSuccess: true });

    service.enableUser(9).subscribe();
    const enable = httpMock.expectOne(`${base}/admin/Users/EnableUserById`);
    expect(enable.request.method).toBe('POST');
    expect(enable.request.body).toEqual({ userId: 9 });
    enable.flush({ isSuccess: true });
  });

  it('reads the current user with roles and permissions from the admin user controller', () => {
    service.getUserWithRolePermissions().subscribe();

    const request = httpMock.expectOne(
      `${base}/admin/Users/GetUserWithRolePermissions`
    );
    expect(request.request.method).toBe('GET');
    request.flush({ data: {} });
  });

  it('manages sessions through the UserSessions controller', () => {
    service.getUserSessionsByUserId(4).subscribe();
    const sessions = httpMock.expectOne(
      `${base}/admin/UserSessions/GetUserSessionsByUserId/4`
    );
    expect(sessions.request.method).toBe('GET');
    sessions.flush({ data: [] });

    service.revokeSession('refresh-token').subscribe();
    const revoke = httpMock.expectOne(
      `${base}/admin/UserSessions/RevokeSessionByRefreshToken`
    );
    expect(revoke.request.method).toBe('POST');
    expect(revoke.request.body).toEqual({ refreshToken: 'refresh-token' });
    revoke.flush({ isSuccess: true });
  });
});
