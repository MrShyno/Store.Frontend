import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Icon, IconName } from '../icon/icon';
import { Spinner } from '../spinner/spinner';

export type IconButtonVariant = 'plain' | 'tonal';
export type IconButtonSize = 'md' | 'lg';

/**
 * Single-icon action — design system §6.2/§15.4.
 *
 * `label` is required on purpose: an icon never carries meaning alone, so a
 * Persian accessible name cannot be forgotten (§19.4 #20).
 */
@Component({
  selector: 'app-icon-button',
  standalone: true,
  imports: [Icon, Spinner],
  templateUrl: './icon-button.html',
  styleUrl: './icon-button.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class IconButton {
  /** Persian accessible name — required. */
  readonly label = input.required<string>();
  /** Semantic icon name, e.g. `plus`. */
  readonly icon = input.required<IconName>();
  readonly variant = input<IconButtonVariant>('plain');
  readonly size = input<IconButtonSize>('md');
  readonly disabled = input(false);
  readonly loading = input(false);
  /** Set when the button controls an expandable region (e.g. a drawer). */
  readonly expanded = input<boolean | null>(null);
  /** Id of the region this button opens, announced with `aria-expanded`. */
  readonly controls = input<string | null>(null);

  readonly pressed = output<void>();

  protected readonly inactive = computed(() => this.disabled() || this.loading());

  protected readonly buttonClass = computed(
    () => `app-icon-button app-icon-button--${this.variant()} app-icon-button--${this.size()}`
  );
}
