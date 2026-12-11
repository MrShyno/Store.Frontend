import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { formatAmount } from '../../utils/money';

export type AmountSize = 'body' | 'title' | 'headline' | 'display';

/**
 * Read-only money display — design system §16.4.
 *
 * Presentation only: `formatAmount(amount, currency)` is the single formatter,
 * the unit always comes from the record, and nothing is converted between `IRT`
 * and `IRR`. `null` currency renders the grouped number with no unit; `null`
 * amount renders `—`.
 */
@Component({
  selector: 'app-amount',
  standalone: true,
  template: '<span class="app-amount__value">{{ text() }}</span>',
  styleUrl: './amount.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-amount--body]': "size() === 'body'",
    '[class.app-amount--title]': "size() === 'title'",
    '[class.app-amount--headline]': "size() === 'headline'",
    '[class.app-amount--display]': "size() === 'display'"
  }
})
export class Amount {
  readonly amount = input<number | string | null | undefined>(null);
  readonly currency = input<string | null | undefined>(null);
  readonly size = input<AmountSize>('body');

  protected readonly text = computed(() => formatAmount(this.amount(), this.currency()));
}
