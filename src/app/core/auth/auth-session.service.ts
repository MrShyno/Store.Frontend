import { Injectable, signal, inject } from '@angular/core';
import { BehaviorSubject, Observable, tap, of, switchMap } from 'rxjs';
import { HttpService } from '../api/http.service';
import { TokenStorageService } from './token-storage.service';
import {
  CaptchaResponse,
  LoginResponse,
  RefreshTokenResponse,
  UserFullData,
  UserFullDataResponse,
  UserInfo
} from './auth.models';

@Injectable({
  providedIn: 'root'
})
export class AuthenticateService {
  private httpService = inject(HttpService);
  private tokenStorage = inject(TokenStorageService);

  private currentUserSubject = new BehaviorSubject<UserFullData | null>(null);
  public currentUser$ = this.currentUserSubject.asObservable();

  private currentUser = signal<UserInfo | null>(null);
  public userName = signal('');

  private userPermissions = signal<string[]>([]);
  constructor() {
    this.loadUserFromStorage();
  }
  private loadUserFromStorage(): void {
    const storedUser = sessionStorage.getItem('user_info');
    if (storedUser) {
      try {
        const userInfo: UserInfo = JSON.parse(storedUser);
        this.currentUser.set(userInfo);
        this.userName.set(`${userInfo.firstName} ${userInfo.lastName}`);
      } catch {
        sessionStorage.removeItem('user_info');
      }
    }
  }

  generateCaptcha(): Observable<CaptchaResponse> {
    return this.httpService.post<CaptchaResponse>(
      'admin/Authentication/GenerateCaptcha', null
    );
  }
  register(
    firstName: string,
    lastName: string,
    phone: string,
    password: string,
    captchaId: string,
    captchaAnswer: string
  ) {
    return this.httpService.post<any>(
      "admin/Authentication/Register",
      {
        firstName,
        lastName,
        phone,
        password,
        captchaId,
        captchaAnswer
      }
    );
  }
  login
    (
      phone: string,
      password: string,
      rememberMe: boolean,
      captchaId: string,
      captchaAnswer: string
    ): Observable<UserFullDataResponse> {

    return this.httpService
      .post<LoginResponse>(
        'admin/Authentication/LoginWithPassword',
        {
          phone,
          password,
          rememberMe,
          captchaId,
          captchaAnswer
        }
      )
      .pipe(
        switchMap(response => {

          if (response.isSuccess && response.data) {

            this.tokenStorage.setTokens(
              response.data.accessToken,
              response.data.refreshToken
            );

            return this.fetchUserWithRolePermissions();
          }

          throw new Error('Login failed');
        })
      );
  }

  fetchUserWithRolePermissions(): Observable<UserFullDataResponse> {
    return this.httpService
      .get<UserFullDataResponse>('admin/Users/GetUserWithRolePermissions')
      .pipe(
        tap(response => {
          if (response.isSuccess && response.data) {
            const userData = response.data;

            this.currentUserSubject.next(userData);

            const userInfo: UserInfo = {
              userId: userData.id,
              firstName: userData.firstName,
              lastName: userData.lastName
            };

            this.currentUser.set(userInfo);
            this.userName.set(`${userInfo.firstName} ${userInfo.lastName}`);

            const rolePermissions = userData.roles.flatMap(role => role.permissions ?? []);
            const directPermissions = (userData.permissions ?? []).map(permission => permission.name);

            this.userPermissions.set(
              Array.from(new Set([...rolePermissions, ...directPermissions]))
            );

            sessionStorage.setItem('user_info', JSON.stringify(userInfo));
          }
        })
      );
  }

  hasPermission(permission: string): boolean {
    return this.userPermissions().includes(permission);
  }

  hasAnyPermission(permissions: string[]): boolean {
    return permissions.some(p => this.hasPermission(p));
  }

  hasAllPermissions(permissions: string[]): boolean {
    return permissions.every(p => this.hasPermission(p));
  }

  isLoggedIn(): boolean {
    return this.currentUserSubject.value !== null;
  }

  restoreSession(): Observable<UserFullDataResponse> {
    if (this.currentUserSubject.value) {
      return of(this.currentUserSubject.value as unknown as UserFullDataResponse);
    }

    return this.fetchUserWithRolePermissions();
  }

  logout(): Observable<any> {
    sessionStorage.removeItem('user_info');
    this.currentUserSubject.next(null);
    this.currentUser.set(null);
    this.userName.set('');
    this.userPermissions.set([]);
    this.tokenStorage.clearTokens();
    return this.httpService.post('admin/Authentication/Logout', {});
  }

  refreshToken(): Observable<RefreshTokenResponse> {
    return this.httpService.post<RefreshTokenResponse>('admin/Authentication/RefreshToken', {});
  }

  getCurrentUser(): UserFullData | null {
    return this.currentUserSubject.value;
  }
}
