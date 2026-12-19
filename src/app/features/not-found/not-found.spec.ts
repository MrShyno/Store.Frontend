import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { NotFound } from './not-found';

describe('NotFound', () => {
  it('links back to the public landing page at /', async () => {
    await TestBed.configureTestingModule({
      imports: [NotFound],
      providers: [provideRouter([])]
    }).compileComponents();

    const fixture = TestBed.createComponent(NotFound);
    fixture.detectChanges();
    await fixture.whenStable();

    const text = fixture.nativeElement.textContent as string;
    const link = fixture.nativeElement.querySelector('a') as HTMLAnchorElement;

    expect(text).toContain('صفحه پیدا نشد');
    expect(link.textContent?.trim()).toBe('بازگشت به صفحهٔ اصلی');
    expect(link.getAttribute('href')).toBe('/');
    expect(text).not.toContain('بازگشت به داشبورد');
  });
});
