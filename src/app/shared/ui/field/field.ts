import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/** `id` of the hint paragraph rendered by `app-field`. */
export function fieldHintId(controlId: string): string {
  return `${controlId}-hint`;
}

/** `id` of the error paragraph rendered by `app-field`. */
export function fieldErrorId(controlId: string): string {
  return `${controlId}-error`;
}

/**
 * Label + hint + error wrapper — design system §6.4.
 *
 * The error replaces the hint in a slot whose height is reserved, so the form
 * never jumps when a message appears. The message container is the polite live
 * region: the control points at the paragraph with `aria-describedby`, and a
 * change is announced once, not per keystroke (§6.4 rule 3).
 */
@Component({
  selector: 'app-field',
  standalone: true,
  templateUrl: './field.html',
  styleUrl: './field.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Field {
  readonly label = input.required<string>();
  /** `id` of the projected control, used by `<label for>`. */
  readonly controlId = input.required<string>();
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  /** Visually hides the label while keeping it associated for assistive technology. */
  readonly hideLabel = input(false);
  /** Reserves one caption line for hint/error; off for dense composer fields. */
  readonly reserveMessages = input(true);

  protected readonly errorId = computed(() => fieldErrorId(this.controlId()));
  protected readonly hintId = computed(() => fieldHintId(this.controlId()));
}
