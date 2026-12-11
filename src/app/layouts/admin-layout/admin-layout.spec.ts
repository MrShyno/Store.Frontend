import { Component } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { vi } from 'vitest';

import { AdminLayout } from './admin-layout';
import { AuthenticateService } from '../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../core/config/app-identity';
import { NotificationSignalRService } from '../../core/services/notification-signalr.service';

@Component({
  selector: 'app-stub-page',
  standalone: true,
  template: '<p data-testid="stub-page">صفحه</p>'
})
class StubPage {}

@Component({
  selector: 'app-stub-root',
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />'
})
class StubRoot {}

const ROUTES = [
  {
    path: 'dashboard',
    component: AdminLayout,
    children: [
      { path: 'index', title: 'داشبورد', component: StubPage },
      { path: 'users/list', title: 'کاربران', component: StubPage },
      { path: 'user/sessions', title: 'نشست‌های کاربر', component: StubPage },
      { path: '', redirectTo: 'index', pathMatch: 'full' as const }
    ]
  },
  { path: 'auth/login', component: StubPage }
];

describe('AdminLayout', () => {
  function trigger(): HTMLButtonElement {
    return document.querySelector<HTMLButtonElement>('app-app-bar app-icon-button button')!;
  }

  function openDrawer(fixture: ComponentFixture<StubRoot>): HTMLElement {
    trigger().click();
    fixture.detectChanges();

    return document.querySelector<HTMLElement>('#admin-drawer')!;
  }

  async function mount(url = '/dashboard/index'): Promise<ComponentFixture<StubRoot>> {
    const fixture = TestBed.createComponent(StubRoot);

    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();

    return fixture;
  }

  async function configure(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [StubRoot],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter(ROUTES)]
    }).compileComponents();
  }

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('renders the mobile shell instead of the legacy sidebar and header', async () => {
    await configure();
    await mount();

    expect(document.querySelector('app-shell-frame')).toBeTruthy();
    expect(document.querySelector('app-app-bar')).toBeTruthy();
    expect(document.querySelector('app-sidebar')).toBeNull();
    expect(document.querySelector('app-header')).toBeNull();
  });

  it('shows the active route title in the app bar', async () => {
    await configure();
    await mount('/dashboard/users/list');

    expect(document.querySelector('.app-app-bar__title')?.textContent?.trim()).toBe('کاربران');
  });

  it('labels the menu trigger and reports the drawer state', async () => {
    await configure();
    const fixture = await mount();

    expect(trigger().getAttribute('aria-label')).toBe('منوی مدیریت');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().getAttribute('aria-controls')).toBe('admin-drawer');

    const panel = openDrawer(fixture);

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
  });

  it('focuses the drawer and restores focus to the trigger on Escape', async () => {
    await configure();
    const fixture = await mount();

    trigger().focus();

    const panel = openDrawer(fixture);

    expect(document.activeElement).toBe(panel);

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();

    expect(document.querySelector('#admin-drawer')).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(document.body.style.overflow).toBe('');
  });

  it('closes the drawer on a backdrop tap', async () => {
    await configure();
    const fixture = await mount();

    openDrawer(fixture);
    document.querySelector<HTMLElement>('.app-drawer__backdrop')!.click();
    fixture.detectChanges();

    expect(document.querySelector('#admin-drawer')).toBeNull();
  });

  it('closes the drawer when the route changes', async () => {
    await configure();
    const fixture = await mount();

    openDrawer(fixture);

    await TestBed.inject(Router).navigateByUrl('/dashboard/users/list');
    fixture.detectChanges();

    expect(document.querySelector('#admin-drawer')).toBeNull();
  });

  it('renders the brand from the identity constant, never a template name', async () => {
    await configure();
    const fixture = await mount();

    const panel = openDrawer(fixture);

    expect(panel.querySelector('.app-drawer__brand')?.textContent?.trim()).toBe(
      APP_IDENTITY.displayName
    );
    expect(panel.textContent).not.toMatch(/store/i);
    expect(panel.querySelector('.app-drawer__footer')?.textContent).toContain('خروج از حساب');
  });

  it('uses avatar initials instead of a Latin U fallback', async () => {
    await configure();
    const fixture = await mount();

    vi.spyOn(TestBed.inject(AuthenticateService), 'getCurrentUser').mockReturnValue({
      firstName: 'سارا',
      lastName: 'کاظمی'
    } as never);

    const panel = openDrawer(fixture);

    expect(panel.textContent).toContain('سارا کاظمی');
    expect(panel.textContent).not.toContain('U');
    expect(panel.querySelector('app-avatar')?.textContent?.trim()).toBe('سک');
  });

  it('keeps the existing destinations and their permission checks', async () => {
    await configure();
    const fixture = await mount();

    vi.spyOn(TestBed.inject(AuthenticateService), 'hasPermission').mockImplementation(
      (permission: string) => permission === 'userSessionGetUserSessionsByUserId'
    );

    const panel = openDrawer(fixture);
    const links = Array.from(panel.querySelectorAll<HTMLAnchorElement>('.app-drawer__link'));

    expect(links.map((link) => link.textContent?.trim())).toEqual(['داشبورد', 'نشست‌ها']);
    expect(links.map((link) => link.getAttribute('href'))).toEqual([
      '/dashboard/index',
      '/dashboard/user/sessions'
    ]);
    expect(panel.textContent).not.toContain('platform-fee');
  });

  it('hides every permission-gated destination for a user without permissions', async () => {
    await configure();
    const fixture = await mount();

    vi.spyOn(TestBed.inject(AuthenticateService), 'hasPermission').mockReturnValue(false);

    const panel = openDrawer(fixture);

    expect(panel.querySelectorAll('.app-drawer__link')).toHaveLength(1);
  });

  it('starts SignalR on an authenticated init', async () => {
    await configure();

    const auth = TestBed.inject(AuthenticateService);
    vi.spyOn(auth, 'isLoggedIn').mockReturnValue(true);

    const start = vi
      .spyOn(TestBed.inject(NotificationSignalRService), 'start')
      .mockResolvedValue(undefined);

    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(start).toHaveBeenCalledTimes(1);
  });

  it('does not start SignalR while signed out', async () => {
    await configure();

    const start = vi
      .spyOn(TestBed.inject(NotificationSignalRService), 'start')
      .mockResolvedValue(undefined);

    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(start).not.toHaveBeenCalled();
  });

  it('stops SignalR, logs out and redirects from the drawer footer', async () => {
    await configure();
    const fixture = await mount();

    const auth = TestBed.inject(AuthenticateService);
    const stop = vi
      .spyOn(TestBed.inject(NotificationSignalRService), 'stop')
      .mockResolvedValue(undefined);
    const logout = vi.spyOn(auth, 'logout').mockReturnValue(of({ isSuccess: true }));
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const panel = openDrawer(fixture);
    const logoutRow = Array.from(
      panel.querySelectorAll<HTMLElement>('.app-list-item__row')
    ).find((row) => row.textContent?.includes('خروج از حساب'))!;

    logoutRow.click();
    fixture.detectChanges();

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(stop).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
    expect(document.querySelector('#admin-drawer')).toBeNull();
  });

  it('logs out locally even when the hub stop rejects', async () => {
    await configure();
    const fixture = await mount();

    const auth = TestBed.inject(AuthenticateService);

    vi.spyOn(TestBed.inject(NotificationSignalRService), 'stop').mockRejectedValue(
      new Error('offline')
    );
    const logout = vi.spyOn(auth, 'logout').mockReturnValue(of({ isSuccess: true }));
    vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);

    const panel = openDrawer(fixture);
    Array.from(panel.querySelectorAll<HTMLElement>('.app-list-item__row'))
      .find((row) => row.textContent?.includes('خروج از حساب'))!
      .click();

    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(logout).toHaveBeenCalledTimes(1);
  });

  it.each(['/dashboard/index', '/dashboard/users/list', '/dashboard/user/sessions'])(
    'still resolves %s inside the new shell',
    async (url) => {
      await configure();
      await mount(url);

      expect(document.querySelector('[data-testid="stub-page"]')).toBeTruthy();
      expect(document.querySelector('app-admin-layout')).toBeTruthy();
    }
  );
});
