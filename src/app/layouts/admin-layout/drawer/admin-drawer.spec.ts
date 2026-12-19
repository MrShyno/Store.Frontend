import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { ADMIN_DRAWER_ID, AdminDrawer } from './admin-drawer';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../../core/config/app-identity';

@Component({
  selector: 'app-drawer-host',
  standalone: true,
  imports: [AdminDrawer],
  template: `
    <app-admin-drawer
      [open]="open()"
      (openChange)="open.set($event)"
      (logout)="logoutCount.set(logoutCount() + 1)"
    />
  `
})
class DrawerHost {
  readonly open = signal(false);
  readonly logoutCount = signal(0);
}

@Component({ selector: 'app-drawer-stub', standalone: true, template: '' })
class StubRoute {}

describe('AdminDrawer', () => {
  async function setup(url = '/'): Promise<ComponentFixture<DrawerHost>> {
    await TestBed.configureTestingModule({
      imports: [DrawerHost],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([{ path: 'dashboard/index', component: StubRoute }])
      ]
    }).compileComponents();

    await TestBed.inject(Router).navigateByUrl(url);

    const fixture = TestBed.createComponent(DrawerHost);
    fixture.detectChanges();

    return fixture;
  }

  function mount(): ComponentFixture<DrawerHost> {
    return TestBed.createComponent(DrawerHost);
  }

  afterEach(() => {
    document.body.style.overflow = '';
  });

  it('renders nothing while closed', async () => {
    await setup();

    expect(document.querySelector('#admin-drawer')).toBeNull();
    expect(document.querySelector('.app-drawer__backdrop')).toBeNull();
  });

  it('renders a modal dialog with the fixed id the trigger controls', async () => {
    const fixture = await setup();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const panel = document.querySelector<HTMLElement>(`#${ADMIN_DRAWER_ID}`)!;

    expect(panel).toBeTruthy();
    expect(panel.getAttribute('role')).toBe('dialog');
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.getAttribute('aria-labelledby')).toBe('admin-drawer-title');
  });

  it('shows the product name from the identity constant', async () => {
    const fixture = await setup();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    expect(document.querySelector('.app-drawer__brand')?.textContent?.trim()).toBe(
      APP_IDENTITY.displayName
    );
  });

  it('filters destinations by permission, sessions included', async () => {
    const fixture = await setup();

    vi.spyOn(TestBed.inject(AuthenticateService), 'hasPermission').mockImplementation(
      (permission: string) => permission === 'usersGetAllUsers'
    );

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const labels = Array.from(document.querySelectorAll('.app-drawer__label')).map((label) =>
      label.textContent?.trim()
    );

    expect(labels).toEqual(['داشبورد', 'کاربران']);
  });

  it('shows the platform-fee row when either fee permission is held', async () => {
    const fixture = await setup();

    vi.spyOn(TestBed.inject(AuthenticateService), 'hasPermission').mockImplementation(
      (permission: string) => permission === 'platformBookingFeeUpdate'
    );

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    expect(
      Array.from(document.querySelectorAll('.app-drawer__label')).map((label) =>
        label.textContent?.trim()
      )
    ).toContain('کارمزد رزرو');
  });

  it('hides the platform-fee row without either fee permission', async () => {
    const fixture = await setup();

    vi.spyOn(TestBed.inject(AuthenticateService), 'hasPermission').mockImplementation(
      (permission: string) => permission === 'usersGetAllUsers'
    );

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    expect(
      Array.from(document.querySelectorAll('.app-drawer__label')).map((label) =>
        label.textContent?.trim()
      )
    ).not.toContain('کارمزد رزرو');
  });

  it('marks the active destination', async () => {
    const fixture = await setup('/dashboard/index');
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const active = document.querySelector('.app-drawer__link--active');

    expect(active?.getAttribute('href')).toBe('/dashboard/index');
    expect(active?.getAttribute('aria-current')).toBe('page');
  });

  it('lets an admin jump to the customer area from the footer', async () => {
    const fixture = await setup();
    const navigate = vi
      .spyOn(TestBed.inject(Router), 'navigateByUrl')
      .mockResolvedValue(true);

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const row = Array.from(
      document.querySelectorAll<HTMLElement>('.app-list-item__row')
    ).find((candidate) => candidate.textContent?.includes('رفتن به بخش خریدار'))!;

    row.click();
    fixture.detectChanges();

    expect(navigate).toHaveBeenCalledWith('/customer/bookings');
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.querySelector('#admin-drawer')).toBeNull();
  });

  it('emits logout and closes when the footer row is used', async () => {
    const fixture = await setup();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const row = Array.from(
      document.querySelectorAll<HTMLElement>('.app-list-item__row')
    ).find((candidate) => candidate.textContent?.includes('خروج از حساب'))!;

    row.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.logoutCount()).toBe(1);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.querySelector('#admin-drawer')).toBeNull();
  });

  it('locks page scroll only while open', async () => {
    const fixture = await setup();

    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('hidden');

    fixture.componentInstance.open.set(false);
    fixture.detectChanges();
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps Tab inside the panel', async () => {
    const fixture = await setup();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    const panel = document.querySelector<HTMLElement>(`#${ADMIN_DRAWER_ID}`)!;
    const focusable = panel.querySelectorAll<HTMLElement>('a, button');

    focusable[focusable.length - 1].focus();

    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true }));

    expect(document.activeElement).toBe(focusable[0]);
  });

  it('is a plain component: mounting it closed has no side effects', async () => {
    const fixture = mount();
    fixture.detectChanges();

    expect(document.body.style.overflow).toBe('');
  });
});
