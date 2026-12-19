import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { vi } from 'vitest';

import { AreaAccessService } from '../../core/auth/area-access.service';
import { AreaAccessState } from '../../core/auth/area-access.models';
import { AuthenticateService } from '../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../core/config/app-identity';
import { LandingPage } from './landing';

interface FakeUser {
  readonly id: number;
  readonly firstName: string;
  readonly lastName: string;
  readonly phone: string;
  readonly roles: readonly { readonly name: string }[];
}

const appName = APP_IDENTITY.displayName;

describe('LandingPage', () => {
  let fixture: ComponentFixture<LandingPage>;
  let accessState: ReturnType<typeof vi.fn>;
  let ensureLoaded: ReturnType<typeof vi.fn>;
  let user$: BehaviorSubject<FakeUser | null>;

  async function setup(options: {
    user?: FakeUser | null;
    providerState?: AreaAccessState;
    slug?: string | null;
  } = {}): Promise<void> {
    user$ = new BehaviorSubject<FakeUser | null>(options.user ?? null);
    const state = options.providerState ?? 'unknown';

    accessState = vi.fn(() => state);
    ensureLoaded = vi.fn(() => of(state));

    await TestBed.configureTestingModule({
      imports: [LandingPage],
      providers: [
        provideRouter([]),
        {
          provide: AuthenticateService,
          useValue: {
            currentUser$: user$.asObservable(),
            getCurrentUser: () => user$.value
          }
        },
        {
          provide: AreaAccessService,
          useValue: {
            providerProfileState: accessState,
            ensureLoaded
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingPage);

    if (options.slug !== undefined) {
      fixture.componentRef.setInput('demoProviderSlug', options.slug);
    }

    fixture.detectChanges();
    await fixture.whenStable();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  const linkByText = (label: string): HTMLAnchorElement | undefined =>
    Array.from(
      fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>
    ).find((anchor) => anchor.textContent?.replace(/\s+/g, ' ').trim() === label);

  it('renders the editorial sections with the sticky header and the exact hero headline', async () => {
    await setup();

    expect(text()).toContain('تجربهٔ رزرو');
    expect(text()).toContain('امکانات');
    expect(text()).toContain('نوبت‌هات رو بسپار به کاربن، با خیال راحت به کارت برس.');
    expect(text()).toContain(`${appName} رو از نگاه مشتری ببین`);
    expect(text()).toContain('از ثبت‌نام تا اولین نوبت، سه قدم');
    expect(text()).toContain('امکاناتی که کار روزانه‌ت رو راحت می‌کنه');
    expect(text()).toContain('سؤالات متداول');
    expect(text()).toContain('اولین قدم برای نوبت‌دهی مرتب‌تر رو بردار.');
    expect(text()).toContain(`©`);

    expect(fixture.nativeElement.querySelector('#demo-experience')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#customer-experience')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#features')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('#faq')).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('app-landing-faq').length).toBe(1);
    expect(fixture.nativeElement.querySelectorAll('app-landing-mockup').length).toBe(1);
  });

  it('uses APP_IDENTITY.displayName everywhere and ships no English filler copy', async () => {
    await setup();

    expect(text()).toContain(appName);
    expect(text()).not.toContain('Store');
    expect(text()).not.toContain('Lorem ipsum');
    expect(text()).not.toContain('SMS');
    expect(text()).not.toContain('ایمیل');
    expect(text()).not.toContain('پیامک');
  });

  it('shows guest links, primary CTA and no provider probe for anonymous visitors', async () => {
    await setup();

    expect(ensureLoaded).not.toHaveBeenCalled();
    expect(accessState).not.toHaveBeenCalled();
    expect(linkByText('ورود')?.getAttribute('href')).toBe('/auth/login');

    const start = linkByText('شروع کن');
    expect(start?.getAttribute('href')).toContain('/auth/register');
    expect(decodeURIComponent(start?.getAttribute('href') ?? '')).toContain(
      'returnUrl=/provider/onboarding'
    );

    const primary = linkByText('صفحه نوبت‌دهی خودت رو بساز');
    expect(primary?.getAttribute('href')).toContain('/auth/register');
    expect(decodeURIComponent(primary?.getAttribute('href') ?? '')).toContain(
      'returnUrl=/provider/onboarding'
    );

    expect(linkByText('دیدن نمونهٔ زنده')?.getAttribute('href')).toBe('/p/karbon-demo');
    expect(linkByText('باز کردن صفحهٔ نمونهٔ واقعی')?.getAttribute('href')).toBe('/p/karbon-demo');
    expect(linkByText('صفحهٔ نمونه')?.getAttribute('href')).toBe('/p/karbon-demo');
    expect(linkByText('ورود به حساب')?.getAttribute('href')).toBe('/auth/login');
  });

  it('sends a signed-in customer-only account to provider onboarding', async () => {
    await setup({
      user: {
        id: 7,
        firstName: 'سارا',
        lastName: 'احمدی',
        phone: '09121234567',
        roles: []
      },
      providerState: 'customer-only'
    });

    expect(ensureLoaded).not.toHaveBeenCalled();
    expect(linkByText('رفتن به حساب من')?.getAttribute('href')).toBe('/customer/bookings');

    const header = fixture.nativeElement.querySelector('.landing-header') as HTMLElement;

    expect(header.textContent).not.toContain('ورود');
    expect(header.textContent).not.toContain('شروع کن');

    const primary = linkByText('صفحه نوبت‌دهی خودت رو بساز');
    expect(primary?.getAttribute('href')).toBe('/provider/onboarding');
    expect(primary?.getAttribute('href')).not.toContain('returnUrl');
  });

  it('sends a signed-in provider to the provider panel with the provider label', async () => {
    await setup({
      user: {
        id: 7,
        firstName: 'سارا',
        lastName: 'احمدی',
        phone: '09121234567',
        roles: []
      },
      providerState: 'provider'
    });

    expect(ensureLoaded).not.toHaveBeenCalled();

    const providerLinks = Array.from(
      fixture.nativeElement.querySelectorAll('a') as NodeListOf<HTMLAnchorElement>
    ).filter((a) => a.textContent?.includes('رفتن به پنل ارائه‌دهنده'));

    expect(providerLinks.length).toBeGreaterThan(0);
    expect(providerLinks.every((a) => a.getAttribute('href') === '/provider/bookings')).toBe(true);
    expect(linkByText('صفحه نوبت‌دهی خودت رو بساز')).toBeUndefined();
  });

  it('starts the single provider probe only for a signed-in unresolved account', async () => {
    await setup({
      user: {
        id: 7,
        firstName: 'سارا',
        lastName: 'احمدی',
        phone: '09121234567',
        roles: []
      },
      providerState: 'unknown'
    });

    expect(ensureLoaded).toHaveBeenCalledTimes(1);
    expect(ensureLoaded).toHaveBeenCalledWith();
  });

  it('falls back to the customer-experience anchor when no demo slug is configured', async () => {
    await setup({ slug: null });

    expect(text()).not.toContain('/p/karbon-demo');
    expect(linkByText('دیدن نمونهٔ زنده')?.getAttribute('href')).toBe('#customer-experience');
    expect(linkByText('باز کردن صفحهٔ نمونهٔ واقعی')?.getAttribute('href')).toBe('#customer-experience');
    expect(linkByText('صفحهٔ نمونه')?.getAttribute('href')).toBe('#customer-experience');
  });

  it('treats a blank demo slug as unconfigured', async () => {
    await setup({ slug: '   ' });

    expect(text()).not.toContain('/p/');
    expect(linkByText('باز کردن صفحهٔ نمونهٔ واقعی')?.getAttribute('href')).toBe('#customer-experience');
  });

  it('renders the demo path bar with dir="ltr" and the configured slug', async () => {
    await setup({ slug: 'karbon-demo' });

    const path = fixture.nativeElement.querySelector('.landing-demo__path') as HTMLElement;

    expect(path.getAttribute('dir')).toBe('ltr');
    expect(path.textContent?.trim()).toBe('/p/karbon-demo');
  });

  it('lists all six implemented Why Karbon features', async () => {
    await setup();

    for (const title of [
      'لینک نوبت‌دهی اختصاصی',
      'برنامه کاری انعطاف‌پذیر',
      'جلوگیری از تداخل نوبت‌ها',
      'مدیریت شفاف نوبت‌ها و تاریخچه تغییرات',
      'گفت‌وگوی مستقیم با مشتری و ارسال تصویر',
      'اعلان‌های درون‌برنامه‌ای'
    ]) {
      expect(text()).toContain(title);
    }
  });

  it('renders the Jalali copyright year in Persian digits', async () => {
    await setup();

    expect(text()).toMatch(/©\s*[۰-۹]{4}\s*کاربن/);
  });

  describe('motion lifecycle', () => {
    const originalMatchMedia = window.matchMedia;

    afterEach(() => {
      vi.unstubAllGlobals();
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia
      });
    });

    function stubMatchMedia(reduced: boolean): void {
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: vi.fn(() => ({ matches: reduced }))
      });
    }

    it('observes reveal elements once, unobserves on reveal and disconnects on destroy', async () => {
      stubMatchMedia(false);

      const observed: Element[] = [];
      const unobserve = vi.fn();
      const disconnect = vi.fn();
      let callback: IntersectionObserverCallback = () => undefined;

      const observe = vi.fn((element: Element) => observed.push(element));

      class MockIntersectionObserver {
        constructor(cb: IntersectionObserverCallback) {
          callback = cb;
        }
        observe = observe;
        unobserve = unobserve;
        disconnect = disconnect;
      }

      vi.stubGlobal('IntersectionObserver', MockIntersectionObserver);

      const addSpy = vi.spyOn(window, 'addEventListener');
      const removeSpy = vi.spyOn(window, 'removeEventListener');

      await setup();

      expect(observe).toHaveBeenCalled();
      expect(observed.length).toBeGreaterThan(0);

      const scrollAdd = addSpy.mock.calls.find(([type]) => type === 'scroll');
      expect(scrollAdd?.[1]).toBeTypeOf('function');
      expect(scrollAdd?.[2]).toEqual({ passive: true });

      const target = observed[0];
      callback(
        [{ isIntersecting: true, target } as unknown as IntersectionObserverEntry],
        {} as IntersectionObserver
      );

      expect(target.classList.contains('is-visible')).toBe(true);
      expect(unobserve).toHaveBeenCalledWith(target);
      expect(disconnect).not.toHaveBeenCalled();

      const scrollHandler = scrollAdd?.[1];
      const instance = fixture.componentInstance as unknown as {
        observer?: { unobserve: (...args: unknown[]) => void; disconnect: () => void } | null;
      };

      fixture.destroy();

      expect(instance.observer).toBeNull();
      expect(removeSpy).toHaveBeenCalledWith('scroll', scrollHandler);
      expect(disconnect).toHaveBeenCalledTimes(1);
    });

    it('shows all content immediately and skips observers and parallax under reduced motion', async () => {
      stubMatchMedia(true);

      const observerSpy = vi.fn();
      vi.stubGlobal('IntersectionObserver', observerSpy);

      const addSpy = vi.spyOn(window, 'addEventListener');

      await setup();

      expect(observerSpy).not.toHaveBeenCalled();

      const page = fixture.componentInstance as unknown as { onScroll: EventListener };
      expect(
        addSpy.mock.calls.some(
          ([type, handler]) => type === 'scroll' && handler === page.onScroll
        )
      ).toBe(false);

      const reveals = Array.from(
        fixture.nativeElement.querySelectorAll('.landing-reveal')
      ) as HTMLElement[];

      expect(reveals.length).toBeGreaterThan(0);
      expect(reveals.every((element) => element.classList.contains('is-visible'))).toBe(true);
    });

    it('reveals everything when IntersectionObserver is unavailable', async () => {
      stubMatchMedia(false);
      vi.stubGlobal('IntersectionObserver', undefined);

      await setup();

      const reveals = Array.from(
        fixture.nativeElement.querySelectorAll('.landing-reveal')
      ) as HTMLElement[];

      expect(reveals.every((element) => element.classList.contains('is-visible'))).toBe(true);
    });
  });
});
