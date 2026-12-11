import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { Icon } from '../icon/icon';

/**
 * Checkbox — design system §6.2.
 *
 * The native input stays the control (keyboard, label association, form
 * semantics); the visible box is its sibling and mirrors `:checked` /
 * `:indeterminate`. The native input is visually hidden but focusable, and its
 * focus ring is drawn on the box, so focus is never lost.
 */
@Component({
  selector: 'app-checkbox',
  standalone: true,
  imports: [Icon],
  templateUrl: './checkbox.html',
  styleUrl: './checkbox.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Checkbox {
  readonly label = input.required<string>();
  readonly checked = model(false);
  readonly indeterminate = input(false);
  readonly invalid = input(false);
  readonly disabled = input(false);

  protected readonly classes = computed(() => {
    const classes = ['app-checkbox'];

    if (this.checked()) {
      classes.push('app-checkbox--checked');
    }

    if (this.indeterminate()) {
      classes.push('app-checkbox--indeterminate');
    }

    if (this.invalid()) {
      classes.push('app-checkbox--invalid');
    }

    if (this.disabled()) {
      classes.push('app-checkbox--disabled');
    }

    return classes.join(' ');
  });

  protected onChange(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
