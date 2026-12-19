import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { vi } from 'vitest';

import { LandingMockup } from './booking-mockup';

describe('LandingMockup', () => {
  let fixture: ComponentFixture<LandingMockup>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingMockup],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(LandingMockup);
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
  });

  const text = (): string => fixture.nativeElement.textContent as string;

  function buttons(selector: string): HTMLButtonElement[] {
    return Array.from(fixture.nativeElement.querySelectorAll(selector)) as HTMLButtonElement[];
  }

  function summaryRows(): string {
    return (
      fixture.nativeElement.querySelector('.mockup__rows')?.textContent ?? ''
    ) as string;
  }

  it('renders the sample notice, two services, three Jalali dates and six time slots', () => {
    expect(text()).toContain('پیش‌نمایش نمونه — رزرو واقعی ثبت نمی‌شه');
    expect(buttons('.mockup__service').length).toBe(2);
    expect(buttons('.mockup__date').length).toBe(3);
    expect(buttons('.mockup__time').length).toBe(6);

    expect(text()).toContain('کوتاهی مو');
    expect(text()).toContain('اصلاح ریش و سبیل');
    expect(summaryRows()).toContain('۴۵ دقیقه');
  });

  it('updates the live summary when the service changes without any HTTP call', () => {
    const beard = buttons('.mockup__service').find((button) =>
      button.textContent?.includes('اصلاح ریش و سبیل')
    ) as HTMLButtonElement;

    expect(beard.getAttribute('aria-pressed')).toBe('false');

    beard.click();
    fixture.detectChanges();

    expect(beard.getAttribute('aria-pressed')).toBe('true');
    expect(summaryRows()).toContain('اصلاح ریش و سبیل');
    expect(summaryRows()).toContain('۳۰ دقیقه');
    expect(summaryRows()).toContain('۲۰۰٬۰۰۰ تا ۳۰۰٬۰۰۰ تومان');
  });

  it('updates the live summary when the Jalali date changes without any HTTP call', () => {
    const dates = buttons('.mockup__date');
    const initial = summaryRows();

    dates[1].click();
    fixture.detectChanges();

    expect(dates[1].getAttribute('aria-pressed')).toBe('true');
    expect(dates[0].getAttribute('aria-pressed')).toBe('false');
    expect(summaryRows()).not.toBe(initial);
    expect(summaryRows()).toContain(dates[1].querySelector('.mockup__date-day')?.textContent?.trim() ?? '');
  });

  it('updates the live summary when a time slot is picked without any HTTP call', () => {
    const times = buttons('.mockup__time');
    const target = times[1];

    target.click();
    fixture.detectChanges();

    expect(target.getAttribute('aria-pressed')).toBe('true');
    expect(times[0].getAttribute('aria-pressed')).toBe('false');
    expect(summaryRows()).toContain(target.textContent?.trim() ?? '');
  });

  it('hides the real demo link when no demo path is provided', () => {
    expect(fixture.nativeElement.querySelector('.mockup__link')).toBeNull();
  });

  it('shows the real demo link when a demo path is provided', async () => {
    fixture.componentRef.setInput('demoPath', '/p/karbon-demo');
    fixture.detectChanges();
    await fixture.whenStable();

    const link = fixture.nativeElement.querySelector('.mockup__link') as HTMLAnchorElement;

    expect(link.textContent?.trim()).toBe('دیدن صفحهٔ واقعی نمونه');
    expect(link.getAttribute('href')).toBe('/p/karbon-demo');
  });
});
