import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Button } from '../button/button';
import { Icon, IconName } from '../icon/icon';

export type EmptyStateVariant = 'first-use' | 'no-results';

const EMPTY_DEFAULTS: Record<EmptyStateVariant, { icon: IconName; title: string }> = {
  'first-use': { icon: 'inbox', title: 'هنوز چیزی ثبت نشده است.' },
  'no-results': { icon: 'search', title: 'نتیجه‌ای پیدا نشد.' }
};

/**
 * Empty state — design system §8.2, copy from §17.1.
 *
 * Two variants that are never merged: `first-use` (nothing exists yet) and
 * `no-results` (a search/filter matched nothing, so the active filters are
 * projected as chips). An action renders only when its label is supplied — an
 * empty state never shows a button that cannot work.
 */
@Component({
  selector: 'app-empty-state',
  standalone: true,
  imports: [Button, Icon],
  templateUrl: './empty-state.html',
  styleUrl: './empty-state.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EmptyState {
  readonly variant = input<EmptyStateVariant>('first-use');
  readonly icon = input<IconName | null>(null);
  readonly title = input<string | null>(null);
  readonly description = input<string | null>(null);
  /** Renders the primary action only when set. */
  readonly actionLabel = input<string | null>(null);

  readonly action = output<void>();

  protected readonly resolvedIcon = computed(
    () => this.icon() ?? EMPTY_DEFAULTS[this.variant()].icon
  );

  protected readonly resolvedTitle = computed(
    () => this.title() ?? EMPTY_DEFAULTS[this.variant()].title
  );
}
