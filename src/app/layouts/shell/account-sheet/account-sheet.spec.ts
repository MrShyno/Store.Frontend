import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';

import { AccountSheet } from './account-sheet';
import { AreaAccessService } from '../../../core/auth/area-access.service';
import { AreaAccessState } from '../../../core/auth/area-access.models';
import { AuthenticateService } from '../../../core/auth/auth-session.service';

@Component({ selector: 'app-blank-page', standalone: true, template: '' })
class BlankPage {}

describe('AccountSheet', () => {
  const accessState = signal<AreaAccessState>('provider');
  const access = {
    providerProfileState: accessState,
    ensureLoaded: vi.fn(),
    switchTo: vi.fn()
  };
  const user$ = new BehaviorSubject({
    id: 7,
    firstName: 'سارا',
    lastName: 'احمدی',
    phone: '09121234567',
    roles: [] as { name: string }[]
  });
  const auth = {
    currentUser$: user$.asObservable(),
    getCurrentUser: () => null,
    hasAnyPermission: vi.fn(),
    logout: vi.fn()
  };

  const buttonWithText = (fixture: { nativeElement: HTMLElement }, text: string) =>
    Array.from(fixture.nativeElement.querySelectorAll('button')).find((button) =>
      button.textContent?.includes(text)
    );

  const createSheet = async (area: 'customer' | 'provider') => {
    const fixture = TestBed.createComponent(AccountSheet);
    fixture.componentRef.setInput('area', area);
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    return fixture;
  };

  beforeEach(() => {
    vi.clearAllMocks();
    accessState.set('provider');
    user$.next({
      id: 7,
      firstName: 'سارا',
      lastName: 'احمدی',
      phone: '09121234567',
      roles: []
    });
    access.ensureLoaded.mockReturnValue(of('unknown'));
    access.switchTo.mockResolvedValue(true);
    auth.hasAnyPermission.mockReturnValue(false);
    auth.logout.mockReturnValue(of({ isSuccess: true }));

    TestBed.configureTestingModule({
      imports: [AccountSheet],
      providers: [
        provideRouter([
          { path: 'auth/login', component: BlankPage },
          { path: 'provider/onboarding', component: BlankPage },
          { path: 'dashboard/index', component: BlankPage }
        ]),
        { provide: AreaAccessService, useValue: access },
        { provide: AuthenticateService, useValue: auth }
      ]
    });
  });

  it('shows the identity block and the provider switch for a provider', async () => {
    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.textContent).toContain('سارا احمدی');
    expect(fixture.nativeElement.textContent).toContain('۰۹۱۲۱۲۳۴۵۶۷');
    expect(fixture.nativeElement.textContent).toContain('رفتن به بخش ارائه‌دهنده');
  });

  it('switches to the provider area and closes the sheet', async () => {
    const fixture = await createSheet('customer');

    (buttonWithText(fixture, 'رفتن به بخش ارائه‌دهنده') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(access.switchTo).toHaveBeenCalledWith('provider');
    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('mirrors the switch inside the provider area', async () => {
    const fixture = await createSheet('provider');

    expect(fixture.nativeElement.textContent).toContain('رفتن به بخش خریدار');

    (buttonWithText(fixture, 'رفتن به بخش خریدار') as HTMLButtonElement).click();

    expect(access.switchTo).toHaveBeenCalledWith('customer');
  });

  it('offers onboarding to a customer-only account', async () => {
    accessState.set('customer-only');

    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.textContent).toContain('ارائه‌دهنده شوید');
    expect(fixture.nativeElement.textContent).not.toContain('رفتن به بخش ارائه‌دهنده');
  });

  it('shows one skeleton row while the probe is unresolved', async () => {
    accessState.set('unknown');

    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.querySelector('app-skeleton')).not.toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('رفتن به بخش ارائه‌دهنده');
  });

  it('starts the provider probe when opened unresolved', async () => {
    accessState.set('unknown');

    const fixture = TestBed.createComponent(AccountSheet);
    fixture.componentRef.setInput('area', 'customer');
    fixture.detectChanges();

    expect(access.ensureLoaded).not.toHaveBeenCalled();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();

    expect(access.ensureLoaded).toHaveBeenCalledWith();
  });

  it('shows a compact retry row after a failed probe and retries on demand', async () => {
    accessState.set('error');

    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.textContent).toContain('وضعیت حساب ارائه‌دهنده دریافت نشد.');

    (buttonWithText(fixture, 'تلاش دوباره') as HTMLButtonElement).click();

    expect(access.ensureLoaded).toHaveBeenCalledWith(true);
  });

  it('hides the admin panel row for a non-admin account', async () => {
    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.textContent).not.toContain('پنل مدیریت');
  });

  it.each(['usersGetAllUsers', 'platformBookingFeeGet'])(
    'shows the admin panel row when %s is held and opens /dashboard/index',
    async (permission) => {
      auth.hasAnyPermission.mockImplementation((permissions: string[]) =>
        permissions.includes(permission)
      );

      const fixture = await createSheet('customer');
      const navigate = vi
        .spyOn(TestBed.inject(Router), 'navigateByUrl')
        .mockResolvedValue(true);

      expect(fixture.nativeElement.textContent).toContain('پنل مدیریت');

      (buttonWithText(fixture, 'پنل مدیریت') as HTMLButtonElement).click();
      fixture.detectChanges();

      expect(navigate).toHaveBeenCalledWith('/dashboard/index');
      expect(fixture.componentInstance.open()).toBe(false);
    }
  );

  it('shows the admin panel row for the SuperAdmin role', async () => {
    user$.next({
      id: 7,
      firstName: 'سارا',
      lastName: 'احمدی',
      phone: '09121234567',
      roles: [{ name: 'SuperAdmin' }]
    });

    const fixture = await createSheet('customer');

    expect(fixture.nativeElement.textContent).toContain('پنل مدیریت');
  });

  it('logs out with the existing session semantics', async () => {
    const fixture = await createSheet('customer');

    (buttonWithText(fixture, 'خروج از حساب') as HTMLButtonElement).click();

    expect(auth.logout).toHaveBeenCalledTimes(1);
    expect(fixture.componentInstance.open()).toBe(false);
  });
});
