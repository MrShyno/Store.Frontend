import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { BottomNav, BottomNavItem } from './bottom-nav';
import { AuthenticateService } from '../../../core/auth/auth-session.service';

@Component({ selector: 'app-blank-page', standalone: true, template: '' })
class BlankPage {}

describe('BottomNav', () => {
  const auth = { hasPermission: vi.fn() };

  const items: readonly BottomNavItem[] = [
    { label: 'نوبت‌ها', icon: 'calendar', route: '/customer/bookings' },
    { label: 'اعلان‌ها', icon: 'bell', route: '/customer/notifications' },
    { label: 'پیام‌ها', icon: 'message', route: '/customer/messages' },
    { label: 'برنامه', icon: 'clock', route: '/provider/schedule' }
  ];

  beforeEach(() => {
    vi.clearAllMocks();
    auth.hasPermission.mockReturnValue(true);

    TestBed.configureTestingModule({
      imports: [BottomNav],
      providers: [
        provideRouter([
          { path: 'customer/bookings', component: BlankPage },
          { path: 'customer/notifications', component: BlankPage },
          { path: 'customer/messages', component: BlankPage },
          { path: 'provider/schedule', component: BlankPage },
          { path: 'sessions', component: BlankPage }
        ]),
        { provide: AuthenticateService, useValue: auth }
      ]
    });
  });

  it('renders nothing for an empty item array', () => {
    const fixture = TestBed.createComponent(BottomNav);
    fixture.componentRef.setInput('items', []);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });

  it('renders one link per item with a Persian accessible name', () => {
    const fixture = TestBed.createComponent(BottomNav);
    fixture.componentRef.setInput('items', items);
    fixture.detectChanges();

    const nav = fixture.nativeElement.querySelector('nav') as HTMLElement;
    const links = fixture.nativeElement.querySelectorAll('.app-bottom-nav__item');

    expect(nav.getAttribute('aria-label')).toBe('ناوبری اصلی');
    expect(links.length).toBe(4);
    expect(links[0].textContent).toContain('نوبت‌ها');
    expect(links[0].getAttribute('href')).toBe('/customer/bookings');
  });

  it('hides an item whose permission is missing', () => {
    auth.hasPermission.mockImplementation((permission: string) => permission !== 'sessionsRead');

    const fixture = TestBed.createComponent(BottomNav);
    fixture.componentRef.setInput('items', [
      ...items,
      { label: 'نشست‌ها', icon: 'lock', route: '/sessions', permission: 'sessionsRead' }
    ]);
    fixture.detectChanges();

    const labels = Array.from(
      fixture.nativeElement.querySelectorAll('.app-bottom-nav__label')
    ).map((label) => (label as HTMLElement).textContent?.trim());

    expect(labels).toEqual(['نوبت‌ها', 'اعلان‌ها', 'پیام‌ها', 'برنامه']);
    expect(fixture.nativeElement.querySelector('nav')).not.toBeNull();
  });

  it('renders a capped Persian unread badge and hides it at zero', () => {
    const badge = signal(120);
    const fixture = TestBed.createComponent(BottomNav);
    fixture.componentRef.setInput('items', [
      { ...items[1], badge }
    ]);
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('.app-bottom-nav__item') as HTMLElement;
    const count = fixture.nativeElement.querySelector('.app-bottom-nav__badge') as HTMLElement;

    expect(count.textContent?.trim()).toBe('۹۹+');
    expect(link.getAttribute('aria-label')).toContain('۹۹+ اعلان خوانده‌نشده');

    badge.set(0);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-bottom-nav__badge')).toBeNull();
    expect(link.getAttribute('aria-label')).toBeNull();
  });

  it('renders nothing when every item is permission-gated and denied', () => {
    auth.hasPermission.mockReturnValue(false);

    const fixture = TestBed.createComponent(BottomNav);
    fixture.componentRef.setInput('items', [
      { label: 'نشست‌ها', icon: 'lock', route: '/sessions', permission: 'sessionsRead' }
    ]);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('nav')).toBeNull();
  });
});
