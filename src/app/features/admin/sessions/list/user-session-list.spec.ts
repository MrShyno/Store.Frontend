import { HttpErrorResponse } from '@angular/common/http';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { vi } from 'vitest';

import { UserSessionList, describeDevice } from './user-session-list';
import { UserService } from '../../users/user.service';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';

const session = (overrides: Record<string, unknown> = {}) => ({
  id: 11,
  userAgent:
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
  refreshToken: 'token-abc',
  location: '192.168.1.20',
  loginDate: '2025-01-05T10:30:00Z',
  ...overrides
});

const list = (...items: unknown[]) => of({ isSuccess: true, data: items });

describe('UserSessionList (mobile)', () => {
  let fixture: ComponentFixture<UserSessionList>;
  let service: {
    getUserSessionsByUserId: ReturnType<typeof vi.fn>;
    revokeSession: ReturnType<typeof vi.fn>;
  };

  async function setup(response = list(session())): Promise<void> {
    service = {
      getUserSessionsByUserId: vi.fn(() => response),
      revokeSession: vi.fn(() => of({ isSuccess: true }))
    };

    await TestBed.configureTestingModule({
      imports: [UserSessionList],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: UserService, useValue: service },
        {
          provide: AuthenticateService,
          useValue: {
            getCurrentUser: () => ({ id: 7 }),
            hasPermission: () => true
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(UserSessionList);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  function row(): HTMLElement {
    return fixture.nativeElement.querySelector('.app-list-item__row') as HTMLElement;
  }

  afterEach(() => {
    vi.restoreAllMocks();
    document.body.style.overflow = '';
  });

  it('loads the current user sessions and renders device, origin and a Jalali time', async () => {
    await setup();

    expect(service.getUserSessionsByUserId).toHaveBeenCalledWith(7);

    const first = row();

    expect(first.textContent).toContain('کروم · ویندوز');
    expect(first.textContent).toContain('۱۹۲.۱۶۸.۱.۲۰');
    expect(first.textContent).toMatch(/[۰-۹]{4}/);
    expect(first.textContent).not.toContain('2025');
  });

  it('renders the empty state for the backend 404 (no active sessions)', async () => {
    await setup(
      throwError(() => new HttpErrorResponse({ status: 404, error: { isSuccess: false } }))
    );

    expect(text()).toContain('نشست فعالی وجود ندارد.');
    expect(fixture.nativeElement.querySelector('app-error-state')).toBeNull();
  });

  it('renders the error state with retry for any other failure', async () => {
    await setup(
      throwError(() => new HttpErrorResponse({ status: 500, error: { isSuccess: false } }))
    );

    expect(fixture.nativeElement.querySelector('app-error-state')).toBeTruthy();

    service.getUserSessionsByUserId.mockReturnValue(list(session()));
    (fixture.nativeElement.querySelector('app-error-state button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(service.getUserSessionsByUserId).toHaveBeenCalledTimes(2);
    expect(text()).toContain('کروم · ویندوز');
  });

  it('renders the forbidden state on 403', async () => {
    await setup(
      throwError(() => new HttpErrorResponse({ status: 403, error: { isSuccess: false } }))
    );

    expect(fixture.nativeElement.querySelector('app-forbidden-state')).toBeTruthy();
  });

  it('opens the action sheet from a row and cancels without revoking', async () => {
    const confirmSpy = vi.spyOn(window, 'confirm');

    await setup();

    row().click();
    fixture.detectChanges();

    expect(document.querySelector('.app-sheet__title')?.textContent).toContain('کروم · ویندوز');

    const revoke = Array.from(
      document.querySelectorAll<HTMLElement>('app-sheet .app-list-item__row')
    ).find((candidate) => candidate.textContent?.includes('پایان دادن به این نشست'))!;

    revoke.click();
    fixture.detectChanges();

    const dialog = document.querySelector('app-dialog')!;
    expect(dialog.textContent).toContain('این دستگاه از حساب شما خارج می‌شود.');
    expect(dialog.textContent).toContain('پایان نشست');

    (document.querySelector('.app-dialog__cancel button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(service.revokeSession).not.toHaveBeenCalled();
    expect(confirmSpy).not.toHaveBeenCalled();
  });

  it('revokes from the destructive dialog, refetches and reports success', async () => {
    await setup();

    row().click();
    fixture.detectChanges();

    Array.from(document.querySelectorAll<HTMLElement>('app-sheet .app-list-item__row'))
      .find((candidate) => candidate.textContent?.includes('پایان دادن به این نشست'))!
      .click();
    fixture.detectChanges();

    (document.querySelector('.app-dialog__confirm button') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(service.revokeSession).toHaveBeenCalledWith('token-abc');
    expect(service.getUserSessionsByUserId).toHaveBeenCalledTimes(2);
  });

  it('describes known user agents in Persian and falls back neutrally', () => {
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/605.1')).toBe(
      'سافاری · آی‌اواس'
    );
    expect(describeDevice(null)).toBe('دستگاه ناشناس');
    expect(describeDevice('curl/8.4.0')).toBe('مرورگر ناشناس');
  });
});
