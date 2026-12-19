import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { LandingFaq, LANDING_FAQ_ITEMS } from './landing-faq';

describe('LandingFaq', () => {
  let fixture: ComponentFixture<LandingFaq>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [LandingFaq]
    }).compileComponents();

    fixture = TestBed.createComponent(LandingFaq);
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  function triggers(): HTMLButtonElement[] {
    return Array.from(
      fixture.nativeElement.querySelectorAll('.landing-faq__trigger')
    ) as HTMLButtonElement[];
  }

  it('renders five honest questions with the first one expanded', () => {
    const buttons = triggers();

    expect(LANDING_FAQ_ITEMS.length).toBe(5);
    expect(buttons.length).toBe(5);
    expect(buttons[0].getAttribute('aria-expanded')).toBe('true');
    expect(buttons[1].getAttribute('aria-expanded')).toBe('false');
    expect(fixture.nativeElement.textContent).toContain('هزینهٔ ثابت رزرو پلتفرم');
  });

  it('wires aria-controls to the matching panel and toggles aria-expanded', () => {
    const buttons = triggers();
    const panels = Array.from(
      fixture.nativeElement.querySelectorAll('.landing-faq__panel')
    ) as HTMLElement[];

    buttons.forEach((button, index) => {
      expect(button.getAttribute('aria-controls')).toBe(panels[index].id);
      expect(panels[index].getAttribute('aria-labelledby')).toBe(button.id);
    });

    expect(panels[0].hasAttribute('inert')).toBe(false);
    expect(panels[1].hasAttribute('inert')).toBe(true);
    expect(panels[1].getAttribute('aria-hidden')).toBe('true');

    buttons[1].click();
    fixture.detectChanges();

    expect(buttons[0].getAttribute('aria-expanded')).toBe('false');
    expect(buttons[1].getAttribute('aria-expanded')).toBe('true');
    expect(panels[0].hasAttribute('inert')).toBe(true);
    expect(panels[1].hasAttribute('inert')).toBe(false);
    expect(panels[1].getAttribute('aria-hidden')).toBeNull();
  });

  it('closes the open item when its trigger is clicked again', () => {
    const buttons = triggers();

    buttons[0].click();
    fixture.detectChanges();

    expect(buttons[0].getAttribute('aria-expanded')).toBe('false');
    expect(
      fixture.nativeElement.querySelectorAll('.landing-faq__item--open').length
    ).toBe(0);
  });

  it('supports ArrowDown, ArrowUp, Home and End keyboard navigation', () => {
    const buttons = triggers();

    buttons[0].focus();
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(buttons[1]);

    buttons[1].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    expect(document.activeElement).toBe(buttons[4]);

    buttons[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);

    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'End', bubbles: true }));
    expect(document.activeElement).toBe(buttons[4]);

    buttons[4].dispatchEvent(new KeyboardEvent('keydown', { key: 'Home', bubbles: true }));
    expect(document.activeElement).toBe(buttons[0]);
  });

  it('ignores unrelated keys', () => {
    const buttons = triggers();

    buttons[0].focus();
    buttons[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }));

    expect(document.activeElement).toBe(buttons[0]);
  });
});
