import { TestBed } from '@angular/core/testing';

import { Button } from './button/button';
import { IconButton } from './icon-button/icon-button';

function buttonElement(fixture: { nativeElement: HTMLElement }): HTMLButtonElement {
  const element = fixture.nativeElement.querySelector('button');

  if (!element) {
    throw new Error('button not rendered');
  }

  return element as HTMLButtonElement;
}

describe('app-button', () => {
  it('applies the variant, size and block classes', () => {
    const fixture = TestBed.createComponent(Button);
    fixture.componentRef.setInput('variant', 'danger');
    fixture.componentRef.setInput('size', 'sm');
    fixture.componentRef.setInput('block', true);
    fixture.detectChanges();

    const button = buttonElement(fixture);

    expect(button.className).toContain('app-button--danger');
    expect(button.className).toContain('app-button--sm');
    expect(button.className).toContain('app-button--block');
    expect(button.getAttribute('type')).toBe('button');
    expect((fixture.nativeElement as HTMLElement).className).toContain(
      'app-button-host--block'
    );
  });

  it('emits pressed for an enabled button', () => {
    const fixture = TestBed.createComponent(Button);
    fixture.detectChanges();

    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => (presses += 1));

    buttonElement(fixture).click();

    expect(presses).toBe(1);
  });

  it('keeps the label box, sets aria-busy and blocks presses while loading', () => {
    const fixture = TestBed.createComponent(Button);
    fixture.detectChanges();

    const label = fixture.nativeElement.querySelector('.app-button__label');

    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => (presses += 1));

    fixture.componentRef.setInput('loading', true);
    fixture.detectChanges();

    const button = buttonElement(fixture);
    const loadingLabel = fixture.nativeElement.querySelector('.app-button__label');

    button.click();

    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.disabled).toBe(true);
    // Same node, still holding the label: the spinner shares its grid cell.
    expect(loadingLabel).toBe(label);
    expect(loadingLabel.className).toContain('app-button__label--loading');
    expect(fixture.nativeElement.querySelector('app-spinner')).not.toBeNull();
    expect(presses).toBe(0);
  });

  it('is disabled and stays silent when disabled', () => {
    const fixture = TestBed.createComponent(Button);
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => (presses += 1));

    const button = buttonElement(fixture);
    button.click();

    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBeNull();
    expect(presses).toBe(0);
  });
});

describe('app-icon-button', () => {
  it('exposes the Persian label as the accessible name', () => {
    const fixture = TestBed.createComponent(IconButton);
    fixture.componentRef.setInput('label', 'بستن');
    fixture.componentRef.setInput('icon', 'close');
    fixture.componentRef.setInput('variant', 'tonal');
    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();

    const button = buttonElement(fixture);

    expect(button.getAttribute('aria-label')).toBe('بستن');
    expect(button.className).toContain('app-icon-button--tonal');
    expect(button.className).toContain('app-icon-button--lg');
    expect(button.getAttribute('type')).toBe('button');
  });

  it('requires an aria-label (rendering without one throws)', () => {
    const fixture = TestBed.createComponent(IconButton);
    fixture.componentRef.setInput('icon', 'close');

    expect(() => fixture.detectChanges()).toThrow();
  });

  it('emits pressed, and stops emitting while disabled', () => {
    const fixture = TestBed.createComponent(IconButton);
    fixture.componentRef.setInput('label', 'افزودن');
    fixture.componentRef.setInput('icon', 'plus');
    fixture.detectChanges();

    let presses = 0;
    fixture.componentInstance.pressed.subscribe(() => (presses += 1));

    buttonElement(fixture).click();
    expect(presses).toBe(1);

    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();
    buttonElement(fixture).click();

    expect(presses).toBe(1);
  });

  it('reports an expandable state only when asked to', () => {
    const fixture = TestBed.createComponent(IconButton);
    fixture.componentRef.setInput('label', 'منو');
    fixture.componentRef.setInput('icon', 'grid');
    fixture.detectChanges();

    expect(buttonElement(fixture).getAttribute('aria-expanded')).toBeNull();

    fixture.componentRef.setInput('expanded', false);
    fixture.detectChanges();

    expect(buttonElement(fixture).getAttribute('aria-expanded')).toBe('false');
  });
});
