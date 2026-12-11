import { NgTemplateOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Avatar } from '../avatar/avatar';
import { Badge, BadgeTone } from '../badge/badge';
import { Icon, IconName } from '../icon/icon';

export type ListItemVariant = 'navigation' | 'static' | 'action';
export type ListItemTrailing = 'chevron' | 'badge' | 'none';

/**
 * One row in a mobile list — design system §6.5.
 *
 * `navigation` and `action` rows are real buttons that emit `activated`; a
 * `static` row is not interactive. Everything shown is already formatted: the
 * meta line receives Jalali dates or label-mapped status text, never a raw wire
 * value. A row is an inset list row by default (no outer edge, inset hairline
 * separator, none on the last row); `standalone` turns it into a white card
 * with its own hairline and radius for a lone row on a plain page.
 *
 * Grouping is explicit rather than CSS ancestry: under Angular's emulated
 * encapsulation `:host-context()` compiles to `selector[host-attr]`, which only
 * matches when the host itself carries the selector, so a card's class on an
 * ancestor never reached this component.
 */
@Component({
  selector: 'app-list-item',
  standalone: true,
  imports: [NgTemplateOutlet, Avatar, Badge, Icon],
  templateUrl: './list-item.html',
  styleUrl: './list-item.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-list-item--leading]': 'hasLeading()',
    '[class.app-list-item--standalone]': 'standalone()'
  }
})
export class ListItem {
  readonly title = input.required<string>();
  readonly subtitle = input<string | null>(null);
  /** Already formatted secondary text (date, amount, status label). */
  readonly meta = input<string | null>(null);
  readonly leadingIcon = input<IconName | null>(null);
  readonly avatarUrl = input<string | null>(null);
  /** Name used for the avatar initials fallback. */
  readonly avatarText = input<string | null>(null);
  readonly trailing = input<ListItemTrailing>('chevron');
  readonly variant = input<ListItemVariant>('navigation');
  /** A lone row on a plain page: white card with its own hairline and radius. */
  readonly standalone = input(false);
  readonly badge = input<string | null>(null);
  readonly badgeTone = input<BadgeTone>('neutral');
  readonly destructive = input(false);
  readonly selected = input(false);
  readonly disabled = input(false);
  /** Required only when the row has no visible title text. */
  readonly ariaLabel = input<string | null>(null);

  readonly activated = output<void>();

  protected readonly hasLeading = computed(
    () => !!(this.avatarUrl() || this.avatarText() || this.leadingIcon())
  );

  protected readonly rowClass = computed(() => {
    const classes = ['app-list-item__row'];

    if (this.destructive()) {
      classes.push('app-list-item__row--destructive');
    }

    if (this.selected()) {
      classes.push('app-list-item__row--selected');
    }

    if (this.disabled()) {
      classes.push('app-list-item__row--disabled');
    }

    return classes.join(' ');
  });

  protected activate(): void {
    if (this.disabled() || this.variant() === 'static') {
      return;
    }

    this.activated.emit();
  }
}
