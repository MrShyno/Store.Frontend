import { ChangeDetectionStrategy, Component, computed, input, model, output } from '@angular/core';

import { Icon } from '../icon/icon';

export type ChipVariant = 'filter' | 'input';

/**
 * Filter token or removable selection — design system §6.2.
 *
 * `filter` chips toggle their own `selected` state; `input` chips represent a
 * chosen value and are usually removable. The remove button carries a Persian
 * accessible name built from the chip label, so it is never an icon-only
 * control with no name (§19.4 #20).
 */
@Component({
  selector: 'app-chip',
  standalone: true,
  imports: [Icon],
  templateUrl: './chip.html',
  styleUrl: './chip.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Chip {
  readonly label = input.required<string>();
  readonly variant = input<ChipVariant>('filter');
  readonly selected = model(false);
  readonly removable = input(false);
  readonly disabled = input(false);

  readonly removed = output<void>();

  protected readonly hostClass = computed(() => {
    const classes = ['app-chip', `app-chip--${this.variant()}`];

    if (this.selected()) {
      classes.push('app-chip--selected');
    }

    if (this.disabled()) {
      classes.push('app-chip--disabled');
    }

    return classes.join(' ');
  });

  protected readonly removeLabel = computed(() => `حذف ${this.label()}`);

  protected toggle(): void {
    if (this.disabled()) {
      return;
    }

    this.selected.update((selected) => !selected);
  }

  protected remove(): void {
    if (this.disabled()) {
      return;
    }

    this.removed.emit();
  }
}
