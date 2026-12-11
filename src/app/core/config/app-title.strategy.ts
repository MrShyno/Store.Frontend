import { Injectable, inject } from '@angular/core';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';

import { APP_IDENTITY } from './app-identity';

/**
 * Browser title from the route's `title` — design system §18.1.
 *
 * Inner pages read «{page} | کاربن»; a route with no title (the auth funnel and
 * the public landing) reads exactly «کاربن». The brand always comes from
 * `APP_IDENTITY`, so no route file needs the literal name.
 */
export function formatDocumentTitle(page?: string | null): string {
  const trimmed = page?.trim();

  return trimmed
    ? `${trimmed} | ${APP_IDENTITY.documentTitleSuffix}`
    : APP_IDENTITY.displayName;
}

@Injectable({ providedIn: 'root' })
export class AppTitleStrategy extends TitleStrategy {
  private readonly title = inject(Title);

  override updateTitle(snapshot: RouterStateSnapshot): void {
    this.title.setTitle(formatDocumentTitle(this.buildTitle(snapshot)));
  }
}
