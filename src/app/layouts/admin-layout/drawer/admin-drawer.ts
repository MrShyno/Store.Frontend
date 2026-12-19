import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  model,
  output,
  viewChild
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NavigationEnd, Router, RouterLink } from '@angular/router';
import { filter, map, startWith } from 'rxjs';

import { CUSTOMER_HOME_PATH } from '../../../core/auth/area-paths';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../../core/config/app-identity';
import { EMPTY_LABEL } from '../../../shared/i18n/labels';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Icon } from '../../../shared/ui/icon/icon';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { ListItem } from '../../../shared/ui/list-item/list-item';
import { bindOverlay } from '../../../shared/ui/overlay/overlay';
import { ADMIN_MENU, AdminMenuItem } from '../admin-menu';

/** Id the app bar's menu trigger points at with `aria-controls`. */
export const ADMIN_DRAWER_ID = 'admin-drawer';

/**
 * Admin navigation drawer — design system §12.1, plan §26.7 step 13.
 *
 * A start-side sheet-style panel at `--app-z-sheet`; it never pushes content.
 * `bindOverlay` owns the overlay lifecycle: page-scroll lock and exact scroll
 * restore, initial focus, the Tab trap, Escape, and returning focus to whatever
 * opened it — which is the app bar's menu trigger. Opening it is the only way a
 * `role="dialog"` is announced, and every row is a real link, so the drawer can
 * be used with a screen reader and a keyboard alone.
 *
 * The destination list is data (`ADMIN_MENU`), not markup: the same labels,
 * URLs and `PERMISSIONS.*` checks the legacy sidebar used. The footer shows the
 * signed-in person with the avatar's initial fallback (never a Latin `'U'`) and
 * emits `logout`; the layout decides how a session ends.
 */
@Component({
  selector: 'app-admin-drawer',
  standalone: true,
  imports: [RouterLink, Avatar, Icon, IconButton, ListItem],
  templateUrl: './admin-drawer.html',
  styleUrl: './admin-drawer.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocumentKeydown($event)'
  }
})
export class AdminDrawer {
  readonly open = model(false);

  readonly logout = output<void>();

  protected readonly drawerId = ADMIN_DRAWER_ID;
  protected readonly identity = APP_IDENTITY;

  private readonly auth = inject(AuthenticateService);
  private readonly router = inject(Router);

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects),
      startWith(this.router.url)
    ),
    { initialValue: this.router.url }
  );

  protected readonly visibleItems = computed(() =>
    ADMIN_MENU.filter((item) => this.canSee(item))
  );

  /** Single permission, any-of set, or nothing: all three shapes are in the menu. */
  private canSee(item: AdminMenuItem): boolean {
    if (item.permission && !this.auth.hasPermission(item.permission)) {
      return false;
    }

    if (item.permissions?.length) {
      return item.permissions.some((permission) => this.auth.hasPermission(permission));
    }

    return true;
  }

  /** The person's own name, empty when the session carries none. */
  private readonly personName = computed(() => {
    const user = this.auth.getCurrentUser();

    return [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();
  });

  /** Visible name, or the shared em-dash placeholder. */
  protected readonly displayName = computed(() => this.personName() || EMPTY_LABEL);

  /**
   * The avatar gets the name itself, never the placeholder: with no name it
   * shows its neutral person glyph, and with a name the Persian initials.
   */
  protected readonly avatarName = computed(() => this.personName() || null);

  private readonly overlay = bindOverlay({
    open: this.open,
    panel: () => this.panel()?.nativeElement ?? null,
    onEscape: () => this.close()
  });

  constructor() {
    // A route change is the last word: the drawer never survives navigation.
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => this.open.set(false));
  }

  protected isActive(item: AdminMenuItem): boolean {
    return this.currentUrl().startsWith(item.matchPrefix);
  }

  protected close(): void {
    this.open.set(false);
  }

  protected goToCustomerArea(): void {
    this.open.set(false);
    void this.router.navigateByUrl(CUSTOMER_HOME_PATH);
  }

  protected requestLogout(): void {
    this.open.set(false);
    this.logout.emit();
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    this.overlay.handleKeydown(event);
  }
}
