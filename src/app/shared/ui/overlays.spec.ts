import { TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { Dialog } from './dialog/dialog';
import { focusableWithin, trapTab } from './overlay/overlay';
import { Sheet } from './sheet/sheet';
import { Snackbar } from './snackbar/snackbar';
import { SnackbarService } from './snackbar/snackbar.service';

function buildPanel(): HTMLElement {
  const panel = document.createElement('section');
  panel.tabIndex = -1;
  panel.innerHTML = '<button type="button">اول</button><button type="button">دوم</button>';
  document.body.appendChild(panel);

  return panel;
}

function pressEscape(): void {
  document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
}

describe('overlay focus helpers', () => {
  it('lists the tab-reachable controls of a panel', () => {
    const panel = buildPanel();

    expect(focusableWithin(panel).length).toBe(2);

    panel.remove();
  });

  it('wraps Tab from the last control to the first', () => {
    const panel = buildPanel();
    const buttons = panel.querySelectorAll('button');

    buttons[1].focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    trapTab(event, panel);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(buttons[0]);

    panel.remove();
  });

  it('wraps Shift+Tab from the first control to the last', () => {
    const panel = buildPanel();
    const buttons = panel.querySelectorAll('button');

    buttons[0].focus();

    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      shiftKey: true,
      bubbles: true,
      cancelable: true
    });
    trapTab(event, panel);

    expect(document.activeElement).toBe(buttons[1]);

    panel.remove();
  });

  it('pulls focus into the panel when it sits on the panel itself', () => {
    const panel = buildPanel();
    const buttons = panel.querySelectorAll('button');

    panel.focus();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
    trapTab(event, panel);

    expect(document.activeElement).toBe(buttons[0]);

    panel.remove();
  });
});

describe('app-sheet', () => {
  it('renders nothing while closed', () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.querySelector('.app-sheet__backdrop')).toBeNull();
  });

  it('opens as a modal dialog, locks page scroll and takes focus', async () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;

    expect(panel).not.toBeNull();
    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.getAttribute('aria-labelledby')).toBeTruthy();
    expect(panel.textContent).toContain('فیلترها');
    expect(fixture.nativeElement.querySelector('.app-sheet__handle')).not.toBeNull();
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.activeElement).toBe(panel);
  });

  it('closes on Escape and unlocks the page', async () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    let dismissals = 0;
    fixture.componentInstance.dismissed.subscribe(() => (dismissals += 1));

    pressEscape();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(false);
    expect(dismissals).toBe(1);
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes on a backdrop tap', async () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    (fixture.nativeElement.querySelector('.app-sheet__backdrop') as HTMLElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('stays open and hides the close button when not dismissible', async () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'تأیید');
    fixture.componentRef.setInput('dismissible', false);
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    pressEscape();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.open()).toBe(true);
    expect(fixture.nativeElement.querySelector('.app-sheet__header app-icon-button')).toBeNull();
  });

  it('returns focus to the trigger on close', async () => {
    const trigger = document.createElement('button');
    trigger.textContent = 'باز کردن';
    document.body.appendChild(trigger);
    trigger.focus();

    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement).not.toBe(trigger);

    fixture.componentRef.setInput('open', false);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(document.activeElement).toBe(trigger);

    trigger.remove();
  });

  it('keeps Tab inside the panel', async () => {
    const fixture = TestBed.createComponent(Sheet);
    fixture.componentRef.setInput('title', 'فیلترها');
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const event = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });

    document.dispatchEvent(event);

    expect(event.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('.app-sheet__header button')
    );
  });
});

describe('app-dialog', () => {
  it('opens as a dialog and focuses the confirm action by default', async () => {
    const fixture = TestBed.createComponent(Dialog);
    fixture.componentRef.setInput('title', 'حذف مورد');
    fixture.componentRef.setInput('message', 'این کار قابل بازگشت نیست.');
    fixture.detectChanges();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;

    expect(panel.getAttribute('aria-modal')).toBe('true');
    expect(panel.textContent).toContain('این کار قابل بازگشت نیست.');
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('.app-dialog__confirm button')
    );
  });

  it('never starts focus on the destructive confirmation', async () => {
    const fixture = TestBed.createComponent(Dialog);
    fixture.componentRef.setInput('title', 'حذف مورد');
    fixture.componentRef.setInput('variant', 'destructive');
    fixture.componentRef.setInput('confirmLabel', 'حذف');
    fixture.detectChanges();

    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    const panel = fixture.nativeElement.querySelector('[role="alertdialog"]') as HTMLElement;
    const confirm = fixture.nativeElement.querySelector(
      '.app-dialog__confirm button'
    ) as HTMLButtonElement;

    expect(panel).not.toBeNull();
    expect(confirm.className).toContain('app-button--danger');
    expect(document.activeElement).toBe(
      fixture.nativeElement.querySelector('.app-dialog__cancel button')
    );
    expect(document.activeElement).not.toBe(confirm);
  });

  it('confirms once and closes', async () => {
    const fixture = TestBed.createComponent(Dialog);
    fixture.componentRef.setInput('title', 'تأیید');
    fixture.detectChanges();
    fixture.componentRef.setInput('open', true);
    fixture.detectChanges();
    await fixture.whenStable();

    let confirmations = 0;
    fixture.componentInstance.confirmed.subscribe(() => (confirmations += 1));

    (fixture.nativeElement.querySelector('.app-dialog__confirm button') as HTMLButtonElement).click();
    fixture.detectChanges();
    await fixture.whenStable();

    expect(confirmations).toBe(1);
    expect(fixture.componentInstance.open()).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('cancels on Escape, on the backdrop and on the cancel action', async () => {
    for (const close of ['escape', 'backdrop', 'cancel'] as const) {
      const fixture = TestBed.createComponent(Dialog);
      fixture.componentRef.setInput('title', 'تأیید');
      fixture.detectChanges();
      fixture.componentRef.setInput('open', true);
      fixture.detectChanges();
      await fixture.whenStable();

      let cancellations = 0;
      fixture.componentInstance.cancelled.subscribe(() => (cancellations += 1));

      if (close === 'escape') {
        pressEscape();
      } else if (close === 'backdrop') {
        (fixture.nativeElement.querySelector('.app-dialog__layer') as HTMLElement).click();
      } else {
        (
          fixture.nativeElement.querySelector('.app-dialog__cancel button') as HTMLButtonElement
        ).click();
      }

      fixture.detectChanges();
      await fixture.whenStable();

      expect(cancellations).toBe(1);
      expect(fixture.componentInstance.open()).toBe(false);

      fixture.destroy();
    }
  });
});

describe('SnackbarService', () => {
  let service: SnackbarService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = TestBed.inject(SnackbarService);
  });

  afterEach(() => {
    service.dismiss();
    vi.useRealTimers();
  });

  it('shows one message at a time and queues the rest', () => {
    service.show('تغییرات ذخیره شد.', { tone: 'success' });
    service.show('حذف شد.', { tone: 'neutral' });

    expect(service.current()?.message).toBe('تغییرات ذخیره شد.');
    expect(service.pending()).toBe(2);

    service.dismiss();

    expect(service.current()?.message).toBe('حذف شد.');
    expect(service.pending()).toBe(1);
  });

  it('auto-dismisses after the default duration and promotes the next message', () => {
    service.show('اول');
    service.show('دوم');

    vi.advanceTimersByTime(3000);

    expect(service.current()?.message).toBe('دوم');

    vi.advanceTimersByTime(3000);

    expect(service.current()).toBeNull();
  });

  it('keeps a zero-duration message until it is dismissed', () => {
    service.show('پایدار', { duration: 0 });

    vi.advanceTimersByTime(10000);

    expect(service.current()?.message).toBe('پایدار');
  });

  it('removes a queued message by id without touching the current one', () => {
    service.show('اول');
    const second = service.show('دوم');
    service.show('سوم');

    service.dismiss(second);

    expect(service.current()?.message).toBe('اول');
    expect(service.pending()).toBe(2);

    service.dismiss();

    expect(service.current()?.message).toBe('سوم');
  });
});

describe('app-snackbar host', () => {
  it('renders nothing while the queue is empty', () => {
    const fixture = TestBed.createComponent(Snackbar);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-snackbar')).toBeNull();
  });

  it('announces a success politely and dismisses from its close button', () => {
    const service = TestBed.inject(SnackbarService);
    const fixture = TestBed.createComponent(Snackbar);
    fixture.detectChanges();

    service.show('تغییرات ذخیره شد.', { tone: 'success', duration: 0 });
    fixture.detectChanges();

    const bar = fixture.nativeElement.querySelector('.app-snackbar') as HTMLElement;

    expect(bar.getAttribute('role')).toBe('status');
    expect(bar.getAttribute('aria-live')).toBe('polite');
    expect(bar.className).toContain('app-snackbar--success');
    expect(bar.textContent).toContain('تغییرات ذخیره شد.');

    (fixture.nativeElement.querySelector('.app-snackbar__close') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(service.current()).toBeNull();
    expect(fixture.nativeElement.querySelector('.app-snackbar')).toBeNull();
  });

  it('announces an error assertively', () => {
    const service = TestBed.inject(SnackbarService);
    const fixture = TestBed.createComponent(Snackbar);
    fixture.detectChanges();

    service.show('خطایی رخ داد؛ دوباره تلاش کنید.', { tone: 'error', duration: 0 });
    fixture.detectChanges();

    const bar = fixture.nativeElement.querySelector('.app-snackbar') as HTMLElement;

    expect(bar.getAttribute('role')).toBe('alert');
    expect(bar.getAttribute('aria-live')).toBe('assertive');

    service.dismiss();
  });
});
