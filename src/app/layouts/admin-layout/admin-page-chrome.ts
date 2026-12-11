import { Injectable, TemplateRef, signal } from '@angular/core';

export interface AdminPageChromeConfig {
  /** Router target for the app bar's back control; `null` shows the menu trigger. */
  readonly backLink?: string | null;
  /** The page's single trailing action, built from `app-icon-button`/`app-button`. */
  readonly pageAction?: TemplateRef<unknown> | null;
}

/**
 * What the current admin page may add to the shell's app bar — design system
 * §12.1/§12.3.
 *
 * The shell owns the bar, so a page cannot project into it. It registers here
 * instead: a detail page sets `backLink` (the back button replaces the drawer
 * trigger), and a list page sets `pageAction` (its one primary action, e.g.
 * «کاربر جدید»). The route's own `title` stays with the shell.
 *
 * Ownership matters: during a navigation the incoming page initialises before
 * the outgoing one is destroyed, so a plain `reset()` in the old page's
 * `ngOnDestroy` would wipe the new page's chrome. Each page therefore claims the
 * chrome with itself as the owner, and `clear(owner)` only acts while that owner
 * still holds it.
 */
@Injectable({ providedIn: 'root' })
export class AdminPageChrome {
  readonly backLink = signal<string | null>(null);
  readonly pageAction = signal<TemplateRef<unknown> | null>(null);

  private owner: object | null = null;

  /** Claims the app bar for `owner` and applies its configuration. */
  set(owner: object, config: AdminPageChromeConfig = {}): void {
    this.owner = owner;
    this.backLink.set(config.backLink ?? null);
    this.pageAction.set(config.pageAction ?? null);
  }

  /** Clears the app bar only if `owner` is still the page that claimed it. */
  clear(owner: object): void {
    if (this.owner !== owner) {
      return;
    }

    this.owner = null;
    this.backLink.set(null);
    this.pageAction.set(null);
  }
}
