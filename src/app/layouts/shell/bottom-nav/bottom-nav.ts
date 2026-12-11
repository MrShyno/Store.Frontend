import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { Icon, IconName } from '../../../shared/ui/icon/icon';

export interface BottomNavItem {
  /** One Persian word where possible (§7.5). */
  readonly label: string;
  /** Semantic icon name, e.g. `calendar`. */
  readonly icon: IconName;
  readonly route: string;
  /** Optional permission name; an item without it is always visible. */
  readonly permission?: string;
}

/**
 * Fixed bottom navigation — design system §7.2, §7.5, §5.8.
 *
 * Rendered from the layout's item array (3–4 items, never more): it renders
 * nothing at all for an empty array, so a layout opts out without template
 * conditionals. The same frosted recipe as the app bar with the hairline on the
 * block start; the active item is accent ink at weight 500.
 */
@Component({
  selector: 'app-bottom-nav',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, Icon],
  templateUrl: './bottom-nav.html',
  styleUrl: './bottom-nav.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BottomNav {
  readonly items = input.required<readonly BottomNavItem[]>();
  readonly label = input('ناوبری اصلی');

  private readonly auth = inject(AuthenticateService);

  protected readonly visibleItems = computed(() =>
    this.items().filter(
      (item) => !item.permission || this.auth.hasPermission(item.permission)
    )
  );
}
