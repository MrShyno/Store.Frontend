import {
  ChangeDetectionStrategy,
  Component,
  Signal,
  computed,
  inject,
  input
} from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';

import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { Icon, IconName } from '../../../shared/ui/icon/icon';

export interface BottomNavItem {
  /** One Persian word where possible (§7.5). */
  readonly label: string;
  /** Semantic icon name, e.g. `calendar`. */
  readonly icon: IconName;
  readonly route: string;
  /** Optional permission name; an item without it is always visible. */
  readonly permission?: string;
  /**
   * Optional live count badge, e.g. unread notifications. The layout owns the
   * value; the nav only renders it, so no request starts here.
   */
  readonly badge?: Signal<number>;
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

  protected badgeValue(item: BottomNavItem): number {
    const count = item.badge?.() ?? 0;

    return count > 0 ? count : 0;
  }

  /** `۹۹+` above the cap; the badge itself is hidden at zero. */
  protected badgeText(item: BottomNavItem): string {
    const count = this.badgeValue(item);

    return toPersianDigits(count > 99 ? '۹۹+' : count);
  }

  /** The count is read as text, never as a colour-only signal. */
  protected navAriaLabel(item: BottomNavItem): string | null {
    const count = this.badgeValue(item);

    return count > 0
      ? `${item.label}، ${this.badgeText(item)} اعلان خوانده‌نشده`
      : null;
  }
}
