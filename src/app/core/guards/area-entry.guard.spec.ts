import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { vi } from 'vitest';

import { areaEntryGuard } from './area-entry.guard';
import { postLoginPath, sanitizeReturnUrl } from '../auth/area-entry';

describe('sanitizeReturnUrl (§25.4b)', () => {
  it('keeps internal allowlisted paths', () => {
    expect(sanitizeReturnUrl('/customer/bookings')).toBe('/customer/bookings');
    expect(sanitizeReturnUrl('/provider/bookings?page=2')).toBe('/provider/bookings?page=2');
    expect(sanitizeReturnUrl('/provider/onboarding')).toBe('/provider/onboarding');
    expect(sanitizeReturnUrl('/dashboard/users/list')).toBe('/dashboard/users/list');
    expect(sanitizeReturnUrl('/p/sara/book')).toBe('/p/sara/book');
    expect(sanitizeReturnUrl('/customer')).toBe('/customer');
    expect(sanitizeReturnUrl('  /provider  ')).toBe('/provider');
  });

  it('rejects protocol-relative, absolute and script URLs', () => {
    expect(sanitizeReturnUrl('//evil.example')).toBeNull();
    expect(sanitizeReturnUrl('///evil.example')).toBeNull();
    expect(sanitizeReturnUrl('https://evil.example/customer')).toBeNull();
    expect(sanitizeReturnUrl('javascript:alert(1)')).toBeNull();
    expect(sanitizeReturnUrl('javascript:/customer')).toBeNull();
    expect(sanitizeReturnUrl('data:text/html,<b>x</b>')).toBeNull();
  });

  it('rejects paths outside the allowlist', () => {
    expect(sanitizeReturnUrl('/admin/users')).toBeNull();
    expect(sanitizeReturnUrl('/auth/login')).toBeNull();
    expect(sanitizeReturnUrl('/')).toBeNull();
    expect(sanitizeReturnUrl('/customerx')).toBeNull();
    expect(sanitizeReturnUrl('/customer/../dashboard')).toBeNull();
  });

  it('rejects empty, malformed and control-character input', () => {
    expect(sanitizeReturnUrl(null)).toBeNull();
    expect(sanitizeReturnUrl(undefined)).toBeNull();
    expect(sanitizeReturnUrl('')).toBeNull();
    expect(sanitizeReturnUrl('customer/bookings')).toBeNull();
    expect(sanitizeReturnUrl('/customer\\bookings')).toBeNull();
    expect(sanitizeReturnUrl('/customer/\nbookings')).toBeNull();
  });
});

describe('postLoginPath (§25.4b)', () => {
  it('defaults to the customer area for every account', () => {
    expect(postLoginPath()).toBe('/customer/bookings');
    expect(postLoginPath(null)).toBe('/customer/bookings');
  });

  it('honours a validated return URL', () => {
    expect(postLoginPath('/p/sara/book')).toBe('/p/sara/book');
  });

  it('discards a hostile return URL in favour of the default', () => {
    expect(postLoginPath('//evil.example')).toBe('/customer/bookings');
    expect(postLoginPath('https://evil.example')).toBe('/customer/bookings');
    expect(postLoginPath('javascript:alert(1)')).toBe('/customer/bookings');
  });
});

describe('areaEntryGuard', () => {
  const router = { navigateByUrl: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [{ provide: Router, useValue: router }]
    });
  });

  it('sends the bare provider path to the provider index', () => {
    const result = TestBed.runInInjectionContext(() =>
      areaEntryGuard('provider')({} as never, {} as never)
    );

    expect(result).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/provider/bookings');
  });

  it('sends the bare customer path to the customer index', () => {
    const result = TestBed.runInInjectionContext(() =>
      areaEntryGuard('customer')({} as never, {} as never)
    );

    expect(result).toBe(false);
    expect(router.navigateByUrl).toHaveBeenCalledWith('/customer/bookings');
  });
});
