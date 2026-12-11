import { TestBed } from '@angular/core/testing';

import { EmptyState } from './empty-state/empty-state';
import { ErrorState } from './error-state/error-state';
import { ForbiddenState } from './forbidden-state/forbidden-state';

function text(fixture: { nativeElement: HTMLElement }, selector: string): string {
  return fixture.nativeElement.querySelector(selector)?.textContent?.trim() ?? '';
}

describe('app-empty-state', () => {
  it('uses the first-use copy and offers no action until one is given', () => {
    const fixture = TestBed.createComponent(EmptyState);
    fixture.detectChanges();

    expect(text(fixture, '.app-empty-state__title')).toBe('هنوز چیزی ثبت نشده است.');
    expect(
      fixture.nativeElement.querySelector('.app-empty-state__icon')?.getAttribute('data-icon')
    ).toBe('inbox');
    expect(fixture.nativeElement.querySelector('app-button')).toBeNull();
  });

  it('uses the no-results copy and emits its action', () => {
    const fixture = TestBed.createComponent(EmptyState);
    fixture.componentRef.setInput('variant', 'no-results');
    fixture.componentRef.setInput('description', 'فیلترها را تغییر دهید.');
    fixture.componentRef.setInput('actionLabel', 'حذف فیلتر‌ها');
    fixture.detectChanges();

    let actions = 0;
    fixture.componentInstance.action.subscribe(() => (actions += 1));

    expect(text(fixture, '.app-empty-state__title')).toBe('نتیجه‌ای پیدا نشد.');
    expect(text(fixture, '.app-empty-state__description')).toBe('فیلترها را تغییر دهید.');
    expect(
      fixture.nativeElement.querySelector('.app-empty-state__icon')?.getAttribute('data-icon')
    ).toBe('search');

    (fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement).click();

    expect(actions).toBe(1);
  });
});

describe('app-error-state', () => {
  it('renders the Persian fallback copy and a retry action', () => {
    const fixture = TestBed.createComponent(ErrorState);
    fixture.detectChanges();

    let retries = 0;
    fixture.componentInstance.retry.subscribe(() => (retries += 1));

    expect(text(fixture, '.app-error-state__title')).toBe('مشکلی پیش آمد');
    expect(text(fixture, '.app-error-state__description')).toBe(
      'دریافت اطلاعات ناموفق بود. دوباره تلاش کنید.'
    );
    expect(text(fixture, 'app-button')).toBe('تلاش دوباره');

    (fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement).click();

    expect(retries).toBe(1);
  });

  it('disables and marks the retry button busy while retrying', () => {
    const fixture = TestBed.createComponent(ErrorState);
    fixture.componentRef.setInput('retrying', true);
    fixture.detectChanges();

    const button = fixture.nativeElement.querySelector('app-button button') as HTMLButtonElement;

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(fixture.nativeElement.querySelector('app-spinner')).not.toBeNull();
  });

  it('shows a technical code small, muted and LTR — never as the headline', () => {
    const fixture = TestBed.createComponent(ErrorState);
    fixture.componentRef.setInput('code', 'E-BOOKING-503');
    fixture.detectChanges();

    const code = fixture.nativeElement.querySelector('.app-error-state__code') as HTMLElement;

    expect(code.getAttribute('dir')).toBe('ltr');
    expect(code.textContent).toBe('E-BOOKING-503');
    expect(text(fixture, '.app-error-state__title')).toBe('مشکلی پیش آمد');
  });

  it('uses the page rhythm for the page variant', () => {
    const fixture = TestBed.createComponent(ErrorState);
    fixture.componentRef.setInput('variant', 'page');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).className).toContain(
      'app-error-state--page'
    );
  });
});

describe('app-forbidden-state', () => {
  it('states the refusal and offers no retry', () => {
    const fixture = TestBed.createComponent(ForbiddenState);
    fixture.detectChanges();

    expect(text(fixture, '.app-forbidden-state__message')).toBe(
      'دسترسی به این بخش برای شما مجاز نیست.'
    );

    const buttons = fixture.nativeElement.querySelectorAll('button');

    expect(buttons.length).toBe(1);
    expect(buttons[0].textContent.trim()).toBe('بازگشت به صفحهٔ اصلی');
    expect(fixture.nativeElement.querySelector('app-spinner')).toBeNull();
  });

  it('emits its single navigation action', () => {
    const fixture = TestBed.createComponent(ForbiddenState);
    fixture.detectChanges();

    let actions = 0;
    fixture.componentInstance.action.subscribe(() => (actions += 1));

    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();

    expect(actions).toBe(1);
  });
});
