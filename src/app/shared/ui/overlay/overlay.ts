/**
 * Overlay helpers — design system §6.1, §8, §19.4 #24.
 *
 * Sheet and dialog share one implementation of the four things an overlay must
 * do: lock the page without losing its scroll position, focus the panel on
 * open, keep Tab inside it, and give focus back to the trigger on close.
 * `bindOverlay` owns that lifecycle so neither component repeats it.
 */

import { DestroyRef, Signal, effect, inject } from '@angular/core';

export interface PageScrollLock {
  readonly body: HTMLElement;
  readonly overflow: string;
  readonly scrollY: number;
}

const FOCUSABLE_SELECTOR = [
  'button',
  '[href]',
  'input',
  'select',
  'textarea',
  '[tabindex]:not([tabindex="-1"])'
].join(',');

/** Locks body scroll and remembers where the page was. */
export function lockPageScroll(
  body: HTMLElement = document.body,
  view: Window = window
): PageScrollLock {
  const lock: PageScrollLock = {
    body,
    overflow: body.style.overflow,
    scrollY: view.scrollY
  };

  body.style.overflow = 'hidden';

  return lock;
}

/** Restores the previous overflow and the exact scroll position. */
export function unlockPageScroll(lock: PageScrollLock, view: Window = window): void {
  lock.body.style.overflow = lock.overflow;

  if (view.scrollY !== lock.scrollY) {
    view.scrollTo(0, lock.scrollY);
  }
}

/** Visible, enabled, tab-reachable elements inside a panel. */
export function focusableWithin(root: HTMLElement): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (element) =>
      !element.hasAttribute('disabled') &&
      element.getAttribute('aria-hidden') !== 'true' &&
      element.getAttribute('tabindex') !== '-1'
  );
}

/**
 * Keeps Tab/Shift+Tab inside `root`. When focus is on the panel itself (or has
 * escaped), the first (or last, for Shift+Tab) control is focused instead.
 */
export function trapTab(event: KeyboardEvent, root: HTMLElement): void {
  const focusables = focusableWithin(root);

  if (focusables.length === 0) {
    event.preventDefault();
    root.focus();
    return;
  }

  const first = focusables[0];
  const last = focusables[focusables.length - 1];
  const active = root.ownerDocument.activeElement as HTMLElement | null;

  if (!active || active === root || !root.contains(active)) {
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
    return;
  }

  if (event.shiftKey && active === first) {
    event.preventDefault();
    last.focus();
    return;
  }

  if (!event.shiftKey && active === last) {
    event.preventDefault();
    first.focus();
  }
}

/** Returns focus to the element that opened the overlay, if it still exists. */
export function restoreFocus(element: HTMLElement | null): void {
  if (element && typeof element.focus === 'function' && element.isConnected) {
    element.focus();
  }
}

export interface OverlayBinding {
  /** The overlay's open model. */
  readonly open: Signal<boolean>;
  /** The panel element, or `null` while it is not rendered. */
  readonly panel: () => HTMLElement | null;
  /** Escape was pressed; the overlay decides whether it may actually close. */
  readonly onEscape: () => void;
  /** Where focus lands on open; the panel itself by default. */
  readonly initialFocus?: (panel: HTMLElement) => HTMLElement;
}

export interface OverlayControl {
  /** Call from the component's document `keydown` host listener. */
  readonly handleKeydown: (event: KeyboardEvent) => void;
}

/**
 * Wires an overlay's open state to page-scroll locking, focus management and
 * the Escape/Tab keyboard contract. Must be called in an injection context
 * (a component field initializer or constructor); the effect and the destroy
 * hook are registered there.
 */
export function bindOverlay(binding: OverlayBinding): OverlayControl {
  const destroyRef = inject(DestroyRef);

  let previousFocus: HTMLElement | null = null;
  let scrollLock: PageScrollLock | null = null;

  const release = (): void => {
    if (!scrollLock) {
      return;
    }

    unlockPageScroll(scrollLock);
    scrollLock = null;
    restoreFocus(previousFocus);
    previousFocus = null;
  };

  effect(() => {
    const open = binding.open();
    const panel = binding.panel();

    if (open && panel && !scrollLock) {
      previousFocus =
        document.activeElement instanceof HTMLElement ? document.activeElement : null;
      scrollLock = lockPageScroll();
      (binding.initialFocus?.(panel) ?? panel).focus();
      return;
    }

    if (!open && scrollLock) {
      release();
    }
  });

  destroyRef.onDestroy(release);

  return {
    handleKeydown: (event: KeyboardEvent): void => {
      if (!binding.open()) {
        return;
      }

      if (event.key === 'Escape') {
        event.preventDefault();
        binding.onEscape();
        return;
      }

      if (event.key === 'Tab') {
        const panel = binding.panel();

        if (panel) {
          trapTab(event, panel);
        }
      }
    }
  };
}
