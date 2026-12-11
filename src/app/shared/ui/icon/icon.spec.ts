import { TestBed } from '@angular/core/testing';

import { Icon, IconName } from './icon';

function render(name: IconName, size?: number) {
  const fixture = TestBed.createComponent(Icon);
  fixture.componentRef.setInput('name', name);

  if (size !== undefined) {
    fixture.componentRef.setInput('size', size);
  }

  fixture.detectChanges();

  return fixture;
}

describe('app-icon', () => {
  it('renders a stroked outline svg with the named paths', () => {
    const fixture = render('plus');
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;

    expect(svg).not.toBeNull();
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.getAttribute('stroke')).toBe('currentColor');
    expect(svg.getAttribute('stroke-width')).toBe('1.75');
    expect(svg.getAttribute('stroke-linecap')).toBe('round');
    expect(svg.getAttribute('stroke-linejoin')).toBe('round');
    expect(svg.querySelectorAll('path').length).toBe(2);
  });

  it('is decorative: the glyph never carries an accessible name', () => {
    const fixture = render('user');
    const svg = fixture.nativeElement.querySelector('svg') as SVGElement;

    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('focusable')).toBe('false');
    expect(svg.hasAttribute('role')).toBe(false);
  });

  it('uses the size input for its rendered box', () => {
    const fixture = render('check', 32);

    expect((fixture.nativeElement as HTMLElement).style.fontSize).toBe('32px');
  });

  it('defaults to a 20 px box', () => {
    const fixture = render('close');

    expect((fixture.nativeElement as HTMLElement).style.fontSize).toBe('20px');
  });

  it('draws a different path per name', () => {
    const plus = render('plus');
    const close = render('close');

    const plusPath = plus.nativeElement.querySelector('path')?.getAttribute('d');
    const closePath = close.nativeElement.querySelector('path')?.getAttribute('d');

    expect(plusPath).toBeTruthy();
    expect(plusPath).not.toBe(closePath);
  });
});
