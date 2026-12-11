import { TestBed } from '@angular/core/testing';

import { Amount } from './amount/amount';
import { Avatar, initialsOf } from './avatar/avatar';
import { Badge } from './badge/badge';
import { Card } from './card/card';
import { Chip } from './chip/chip';
import { ListItem } from './list-item/list-item';
import { Segmented } from './segmented/segmented';

function query<T extends Element>(fixture: { nativeElement: HTMLElement }, selector: string): T {
  const element = fixture.nativeElement.querySelector(selector);

  if (!element) {
    throw new Error(`${selector} not rendered`);
  }

  return element as T;
}

describe('app-card', () => {
  it('applies the variant and grouped classes on the host', () => {
    const fixture = TestBed.createComponent(Card);
    fixture.componentRef.setInput('variant', 'raised');
    fixture.detectChanges();

    const host = fixture.nativeElement as HTMLElement;

    expect(host.className).toContain('app-card--raised');
    expect(host.className).not.toContain('app-card--flat');

    fixture.componentRef.setInput('grouped', true);
    fixture.detectChanges();

    expect(host.className).toContain('app-card--grouped');
  });
});

describe('app-badge', () => {
  it('applies the tone and renders an optional icon', () => {
    const fixture = TestBed.createComponent(Badge);
    fixture.componentRef.setInput('tone', 'success');
    fixture.componentRef.setInput('icon', 'check');
    fixture.detectChanges();

    const badge = query<HTMLElement>(fixture, '.app-badge');

    expect(badge.className).toContain('app-badge--success');
    const glyph = badge.querySelector('app-icon');

    expect(glyph?.getAttribute('data-icon')).toBe('check');
    expect(glyph?.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('app-list-item', () => {
  it('renders a navigation row as a button with a trailing chevron', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'سارا احمدی');
    fixture.componentRef.setInput('subtitle', '۰۹۱۲۰۰۰۰۰۰۰');
    fixture.componentRef.setInput('meta', '۱۴ آذر ۱۴۰۵');
    fixture.detectChanges();

    const row = query<HTMLButtonElement>(fixture, 'button');

    expect(row.getAttribute('type')).toBe('button');
    expect(row.textContent).toContain('سارا احمدی');
    expect(row.textContent).toContain('۱۴ آذر ۱۴۰۵');
    expect(row.querySelector('.app-list-item__chevron')).not.toBeNull();
  });

  it('renders a static row without a button', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'وضعیت');
    fixture.componentRef.setInput('variant', 'static');
    fixture.componentRef.setInput('trailing', 'none');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('button')).toBeNull();
    expect(query<HTMLElement>(fixture, '.app-list-item__row')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.app-list-item__chevron')).toBeNull();
  });

  it('shows a status badge instead of a chevron when asked', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'نوبت');
    fixture.componentRef.setInput('trailing', 'badge');
    fixture.componentRef.setInput('badge', 'پرداخت‌شده');
    fixture.componentRef.setInput('badgeTone', 'success');
    fixture.detectChanges();

    const badge = query<HTMLElement>(fixture, 'app-badge');

    expect(badge.textContent).toContain('پرداخت‌شده');
    expect(fixture.nativeElement.querySelector('.app-list-item__chevron')).toBeNull();
  });

  it('marks a destructive row and emits activated on press', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'حذف');
    fixture.componentRef.setInput('variant', 'action');
    fixture.componentRef.setInput('destructive', true);
    fixture.detectChanges();

    let activations = 0;
    fixture.componentInstance.activated.subscribe(() => (activations += 1));

    expect(query<HTMLElement>(fixture, '.app-list-item__row').className).toContain(
      'app-list-item__row--destructive'
    );

    query<HTMLButtonElement>(fixture, 'button').click();

    expect(activations).toBe(1);
  });

  it('does not activate while disabled', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'نوبت');
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    let activations = 0;
    fixture.componentInstance.activated.subscribe(() => (activations += 1));

    query<HTMLButtonElement>(fixture, 'button').click();

    expect(activations).toBe(0);
  });

  it('replaces the chevron with an accent check when selected', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'انتخاب‌شده');
    fixture.componentRef.setInput('selected', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-list-item__check')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.app-list-item__chevron')).toBeNull();
  });

  it('renders Persian avatar initials when an avatar name is given', () => {
    const fixture = TestBed.createComponent(ListItem);
    fixture.componentRef.setInput('title', 'سارا احمدی');
    fixture.componentRef.setInput('avatarText', 'سارا احمدی');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).className).toContain(
      'app-list-item--leading'
    );
    expect(query<HTMLElement>(fixture, '.app-avatar__initials').textContent).toBe('سا');
  });
});

describe('app-chip', () => {
  it('toggles a filter chip and reports aria-pressed', () => {
    const fixture = TestBed.createComponent(Chip);
    fixture.componentRef.setInput('label', 'فعال');
    fixture.detectChanges();

    const body = query<HTMLButtonElement>(fixture, '.app-chip__body');

    expect(body.getAttribute('aria-pressed')).toBe('false');

    body.click();
    fixture.detectChanges();

    expect(query<HTMLButtonElement>(fixture, '.app-chip__body').getAttribute('aria-pressed')).toBe(
      'true'
    );
    expect(fixture.componentInstance.selected()).toBe(true);
  });

  it('removes a removable chip with a Persian accessible name', () => {
    const fixture = TestBed.createComponent(Chip);
    fixture.componentRef.setInput('label', 'تهران');
    fixture.componentRef.setInput('variant', 'input');
    fixture.componentRef.setInput('removable', true);
    fixture.detectChanges();

    let removals = 0;
    fixture.componentInstance.removed.subscribe(() => (removals += 1));

    const remove = query<HTMLButtonElement>(fixture, '.app-chip__remove');

    expect(remove.getAttribute('aria-label')).toBe('حذف تهران');

    remove.click();

    expect(removals).toBe(1);
  });
});

describe('app-segmented', () => {
  const options = [
    { value: 'all', label: 'همه' },
    { value: 'open', label: 'باز' },
    { value: 'done', label: 'انجام‌شده' }
  ] as const;

  function createSegmented() {
    const fixture = TestBed.createComponent(Segmented);
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('value', 'all');
    fixture.detectChanges();

    return fixture;
  }

  it('exposes radiogroup semantics when it filters', () => {
    const fixture = TestBed.createComponent(Segmented);
    fixture.componentRef.setInput('options', options);
    fixture.componentRef.setInput('value', 'open');
    fixture.componentRef.setInput('mode', 'radio');
    fixture.componentRef.setInput('label', 'وضعیت');
    fixture.detectChanges();

    const track = query<HTMLElement>(fixture, '.app-segmented');
    const radios = fixture.nativeElement.querySelectorAll('[role="radio"]');

    expect(track.getAttribute('role')).toBe('radiogroup');
    expect(track.getAttribute('aria-label')).toBe('وضعیت');
    expect(radios.length).toBe(3);
    expect(radios[1].getAttribute('aria-checked')).toBe('true');
    expect(radios[0].getAttribute('aria-checked')).toBe('false');
  });

  it('selects an option and ignores a re-tap on the selected one', () => {
    const fixture = createSegmented();
    const track = query<HTMLElement>(fixture, '.app-segmented');

    expect(track.getAttribute('role')).toBe('tablist');

    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');

    expect(tabs[0].getAttribute('aria-selected')).toBe('true');

    (tabs[1] as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('open');

    query<HTMLButtonElement>(fixture, '.app-segmented__option--selected').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('open');
  });

  it('moves the selection with the keyboard', () => {
    const fixture = createSegmented();
    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');

    (tabs[0] as HTMLButtonElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('open');
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelectorAll('[role="tab"]')[1]
    );
  });

  it('ignores selection and keyboard input while disabled', () => {
    const fixture = createSegmented();
    fixture.componentRef.setInput('disabled', true);
    fixture.detectChanges();

    const tabs = fixture.nativeElement.querySelectorAll('[role="tab"]');

    (tabs[1] as HTMLButtonElement).click();
    (tabs[0] as HTMLButtonElement).dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true })
    );
    fixture.detectChanges();

    expect(fixture.componentInstance.value()).toBe('all');
  });
});

describe('app-avatar', () => {
  it('falls back to Persian initials instead of a Latin placeholder', () => {
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('name', 'سارا احمدی');
    fixture.detectChanges();

    const initials = query<HTMLElement>(fixture, '.app-avatar__initials');

    expect(initials.textContent).toBe('سا');
    expect(initials.getAttribute('role')).toBe('img');
    expect(initials.getAttribute('aria-label')).toBe('سارا احمدی');
  });

  it('renders the image with its alt text when a source is given', () => {
    const fixture = TestBed.createComponent(Avatar);
    fixture.componentRef.setInput('src', '/assets/avatar.jpg');
    fixture.componentRef.setInput('alt', 'تصویر سارا');
    fixture.componentRef.setInput('size', 'lg');
    fixture.detectChanges();

    const image = query<HTMLImageElement>(fixture, 'img');

    expect(image.getAttribute('src')).toBe('/assets/avatar.jpg');
    expect(image.getAttribute('alt')).toBe('تصویر سارا');
    expect((fixture.nativeElement as HTMLElement).className).toContain('app-avatar--lg');
  });

  it('shows a neutral glyph when there is neither image nor name', () => {
    const fixture = TestBed.createComponent(Avatar);
    fixture.detectChanges();

    const glyph = query<HTMLElement>(fixture, '.app-avatar__glyph');

    expect(glyph.getAttribute('data-icon')).toBe('user');
    expect(glyph.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('U');
  });

  it('derives initials from one or two words', () => {
    expect(initialsOf('سارا')).toBe('س');
    expect(initialsOf('سارا احمدی')).toBe('سا');
    expect(initialsOf('  ')).toBe('');
    expect(initialsOf(null)).toBe('');
  });
});

describe('app-amount', () => {
  function renderAmount(amount: number | null, currency: string | null) {
    const fixture = TestBed.createComponent(Amount);
    fixture.componentRef.setInput('amount', amount);
    fixture.componentRef.setInput('currency', currency);
    fixture.detectChanges();

    return fixture.nativeElement.textContent?.trim();
  }

  it('renders whole units of the record currency, never a conversion', () => {
    expect(renderAmount(1000, 'IRR')).toBe('۱٬۰۰۰ ریال');
    expect(renderAmount(1000, 'IRT')).toBe('۱٬۰۰۰ تومان');
    expect(renderAmount(1000, 'irr')).toBe('۱٬۰۰۰ ریال');
  });

  it('shows no unit for a null currency and an em dash for a null amount', () => {
    expect(renderAmount(1000, null)).toBe('۱٬۰۰۰');
    expect(renderAmount(null, 'IRR')).toBe('—');
  });

  it('shows an unknown currency code verbatim', () => {
    expect(renderAmount(1000, 'USD')).toBe('۱٬۰۰۰ USD');
  });

  it('applies the size variant on the host', () => {
    const fixture = TestBed.createComponent(Amount);
    fixture.componentRef.setInput('amount', 2500);
    fixture.componentRef.setInput('currency', 'IRR');
    fixture.componentRef.setInput('size', 'display');
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).className).toContain(
      'app-amount--display'
    );
  });
});
