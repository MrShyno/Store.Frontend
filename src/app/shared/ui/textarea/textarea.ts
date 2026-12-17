import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Field, fieldErrorId, fieldHintId } from '../field/field';

let nextTextareaId = 0;

/**
 * Multi-line input — design system §6.2/§6.4.
 *
 * Growth is handled by `field-sizing: content` between a 3-row and a 6-row
 * bound, so the control grows with its content without a JS height listener and
 * without an inline style. Browsers without `field-sizing` keep the `rows`
 * minimum and scroll internally.
 */
@Component({
  selector: 'app-textarea',
  standalone: true,
  imports: [ReactiveFormsModule, Field],
  templateUrl: './textarea.html',
  styleUrl: './textarea.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Textarea {
  readonly control = input.required<FormControl<string>>();
  readonly label = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  readonly rows = input(3);
  readonly maxlength = input<number | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly hideLabel = input(false);
  /** One-row minimum for dense contexts such as a chat composer. */
  readonly compact = input(false);

  protected readonly controlId = `app-textarea-${++nextTextareaId}`;

  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return fieldErrorId(this.controlId);
    }

    if (this.hint()) {
      return fieldHintId(this.controlId);
    }

    return null;
  });

  protected readonly classes = computed(() => {
    const classes = ['app-textarea'];

    if (this.error()) {
      classes.push('app-textarea--invalid');
    }

    if (this.compact()) {
      classes.push('app-textarea--compact');
    }

    return classes.join(' ');
  });
}
