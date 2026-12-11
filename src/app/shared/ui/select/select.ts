import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Field, fieldErrorId, fieldHintId } from '../field/field';
import { Icon } from '../icon/icon';

export interface SelectOption {
  /** Raw wire value — submitted unchanged. */
  readonly value: string;
  /** Already-Persian label. */
  readonly label: string;
}

let nextSelectId = 0;

/**
 * Native `<select>` — design system §6.2.
 *
 * Mobile platforms give the native picker the best behaviour, so the control
 * stays a real `<select>` and only its surface is tokenised. The chevron is a
 * non-directional icon, so it does not mirror in RTL.
 */
@Component({
  selector: 'app-select',
  standalone: true,
  imports: [ReactiveFormsModule, Field, Icon],
  templateUrl: './select.html',
  styleUrl: './select.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Select {
  readonly control = input.required<FormControl<string>>();
  readonly label = input.required<string>();
  readonly options = input.required<readonly SelectOption[]>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly placeholder = input<string | null>(null);

  protected readonly controlId = `app-select-${++nextSelectId}`;

  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return fieldErrorId(this.controlId);
    }

    if (this.hint()) {
      return fieldHintId(this.controlId);
    }

    return null;
  });

  protected readonly classes = computed(
    () => `app-select__control${this.error() ? ' app-select__control--invalid' : ''}`
  );
}
