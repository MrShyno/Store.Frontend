import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icon, IconName } from '../icon/icon';

export type BadgeTone = 'neutral' | 'success' | 'warning' | 'danger' | 'info' | 'primary';

/**
 * Short status/count badge — design system §6.6.
 *
 * Soft surface + ink text + optional icon. Status colour is never the only
 * signal, so a status badge always receives its Persian label (from a label map)
 * and, where it matters, an icon.
 */
@Component({
  selector: 'app-badge',
  standalone: true,
  imports: [Icon],
  templateUrl: './badge.html',
  styleUrl: './badge.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Badge {
  readonly tone = input<BadgeTone>('neutral');
  /** Semantic icon name, e.g. `check`. */
  readonly icon = input<IconName | null>(null);

  protected readonly classes = computed(() => `app-badge app-badge--${this.tone()}`);
}
