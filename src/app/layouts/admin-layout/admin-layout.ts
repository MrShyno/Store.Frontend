import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  ActivatedRouteSnapshot,
  NavigationEnd,
  Router,
  RouterOutlet
} from '@angular/router';
import { filter } from 'rxjs';

import { AuthenticateService } from '../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../core/config/app-identity';
import { NotificationSignalRService } from '../../core/services/notification-signalr.service';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { ShellFrame } from '../shell/shell-frame/shell-frame';
import { AdminPageChrome } from './admin-page-chrome';
import { ADMIN_DRAWER_ID, AdminDrawer } from './drawer/admin-drawer';

/**
 * Admin area shell — design system §12.1, plan §26.7/§31.3 step 13.
 *
 * The same mobile shell the customer and provider areas use: a frosted app bar
 * with the current route's title, a start-side drawer for the admin
 * destinations, and one scroll region. The legacy desktop `Sidebar` + `Header`
 * chrome is gone, and so are the template screens and their vendor stylesheet
 * (step 16): every destination inside `<router-outlet>` is a design-system
 * screen.
 *
 * Nothing about the area's contracts changed: the same routes and guards, the
 * same `PERMISSIONS.*` checks (now in the drawer), SignalR started on an
 * authenticated init and stopped before the logout request — exactly the
 * previous behaviour.
 */
@Component({
  selector: 'app-admin-layout',
  standalone: true,
  imports: [RouterOutlet, ShellFrame, IconButton, AdminDrawer],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminLayout implements OnInit {
  private readonly notificationSignalRService = inject(NotificationSignalRService);
  private readonly authenticateService = inject(AuthenticateService);
  private readonly router = inject(Router);

  /** Detail pages supply the back link; list pages supply one action (§12.3). */
  protected readonly chrome = inject(AdminPageChrome);

  protected readonly drawerOpen = signal(false);
  protected readonly drawerId = ADMIN_DRAWER_ID;
  protected readonly menuLabel = 'منوی مدیریت';

  /** App-bar title: the active route's `title`, never a hardcoded label. */
  protected readonly routeTitle = signal<string | null>(
    readTitle(this.router.routerState.snapshot.root)
  );

  /** Falls back to the product name when a route declares no title. */
  protected readonly title = computed(
    () => this.routeTitle() ?? APP_IDENTITY.displayName
  );

  constructor() {
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed()
      )
      .subscribe(() => {
        // A new screen owns the viewport: the drawer never survives navigation.
        this.drawerOpen.set(false);
        this.routeTitle.set(readTitle(this.router.routerState.snapshot.root));
      });
  }

  async ngOnInit(): Promise<void> {
    if (this.authenticateService.isLoggedIn()) {
      await this.notificationSignalRService.start();
    }
  }

  /**
   * Same semantics as before: a failed hub stop must not block the logout, and
   * either way local state and the server session end and the user returns to
   * the login screen.
   */
  protected logoutAndRedirect(): void {
    this.drawerOpen.set(false);

    void this.notificationSignalRService
      .stop()
      .catch(() => undefined)
      .then(() => this.finishLogout());
  }

  private finishLogout(): void {
    // Subscribing is what actually sends the request.
    this.authenticateService.logout().subscribe({
      next: () => void this.router.navigate(['/auth/login']),
      error: () => void this.router.navigate(['/auth/login'])
    });
  }
}

/** Deepest declared title on the activated route tree, so nested pages name themselves. */
function readTitle(root: ActivatedRouteSnapshot): string | null {
  let node: ActivatedRouteSnapshot | null = root;
  let title: string | null = null;

  while (node) {
    title = node.title ?? title;
    node = node.firstChild;
  }

  return title;
}
