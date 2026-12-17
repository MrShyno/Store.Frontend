import { Injectable, signal } from '@angular/core';

/** One optional app-bar refresh action a detail page can register. */
export interface PageRefreshAction {
  /** Persian accessible name, e.g. «به‌روزرسانی گفت‌وگو». */
  readonly label: string;
  readonly run: () => void;
}

/**
 * Detail-page chrome overrides — Slice 7.7, design system §7.2.
 *
 * A detail shell owns the app bar, while the page owns the data (a
 * counterparty name, a thread to refresh). This tiny core signal lets the page
 * publish a title and one refresh action for the shell's app bar without
 * either side importing the other. The page must reset it on destroy; the
 * layout falls back to its route-data title when nothing is set.
 */
@Injectable({ providedIn: 'root' })
export class PageChromeService {
  private readonly currentTitle = signal<string | null>(null);
  private readonly currentRefresh = signal<PageRefreshAction | null>(null);

  readonly title = this.currentTitle.asReadonly();
  readonly refresh = this.currentRefresh.asReadonly();

  setTitle(title: string | null): void {
    this.currentTitle.set(title);
  }

  setRefresh(action: PageRefreshAction | null): void {
    this.currentRefresh.set(action);
  }

  reset(): void {
    this.currentTitle.set(null);
    this.currentRefresh.set(null);
  }
}
