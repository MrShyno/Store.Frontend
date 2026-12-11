import { TestBed } from '@angular/core/testing';

import { Skeleton } from './skeleton/skeleton';
import { Spinner } from './spinner/spinner';

describe('app-spinner', () => {
  it('is decorative by default and has no status role', () => {
    const fixture = TestBed.createComponent(Spinner);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const ring = host.querySelector('.app-spinner__ring');

    expect(host.getAttribute('role')).toBeNull();
    expect(host.className).toContain('app-spinner--md');
    expect(ring?.getAttribute('aria-hidden')).toBe('true');
    expect(host.querySelector('.app-spinner__label')).toBeNull();
  });

  it('announces itself when given a Persian label', () => {
    const fixture = TestBed.createComponent(Spinner);
    fixture.componentRef.setInput('size', 'sm');
    fixture.componentRef.setInput('label', 'در حال بارگذاری…');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    expect(host.className).toContain('app-spinner--sm');
    expect(host.getAttribute('role')).toBe('status');
    expect(host.textContent).toContain('در حال بارگذاری…');
  });
});

describe('app-skeleton', () => {
  it('is a busy region with one hidden Persian announcement', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;
    const label = host.querySelector('.app-skeleton__label');

    expect(host.getAttribute('aria-busy')).toBe('true');
    expect(host.className).toContain('app-skeleton--text');
    expect(label?.textContent).toContain('در حال بارگذاری…');
    expect(host.querySelectorAll('.app-skeleton__line').length).toBe(3);
  });

  it('stops announcing once the region is no longer busy', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('busy', false);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    expect(host.getAttribute('aria-busy')).toBeNull();
    expect(host.querySelector('.app-skeleton__label')).toBeNull();
  });

  it('repeats as many rows as asked for', () => {
    const fixture = TestBed.createComponent(Skeleton);
    fixture.componentRef.setInput('variant', 'row');
    fixture.componentRef.setInput('rows', 4);
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    expect(host.className).toContain('app-skeleton--row');
    expect(host.querySelectorAll('.app-skeleton__row').length).toBe(4);
    expect(host.querySelectorAll('.app-skeleton__avatar').length).toBe(4);
  });

  it('renders card and chart structures', () => {
    const card = TestBed.createComponent(Skeleton);
    card.componentRef.setInput('variant', 'card');
    card.detectChanges();

    expect(card.nativeElement.querySelector('.app-skeleton__media')).not.toBeNull();

    const chart = TestBed.createComponent(Skeleton);
    chart.componentRef.setInput('variant', 'chart');
    chart.detectChanges();

    expect(chart.nativeElement.querySelectorAll('.app-skeleton__bar').length).toBe(5);
  });
});
