import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Field, fieldErrorId, fieldHintId } from '../field/field';
import { Icon, IconName } from '../icon/icon';

export type TextFieldKind = 'text' | 'tel' | 'numeric' | 'email' | 'password';
export type TextFieldDirection = 'auto' | 'ltr';
export type EnterKeyHint = 'enter' | 'done' | 'next' | 'search' | 'send' | 'go';

let nextTextFieldId = 0;

/**
 * Single-line input — design system §6.4.
 *
 * The bound `FormControl` value is never piped, formatted or rewritten: digits
 * are normalized at submit (§16.1). 16 px text keeps iOS from zooming on focus,
 * and `inputmode` picks the right mobile keypad. A `password` field gets a
 * Persian show/hide toggle.
 */
@Component({
  selector: 'app-text-field',
  standalone: true,
  imports: [ReactiveFormsModule, Field, Icon],
  templateUrl: './text-field.html',
  styleUrl: './text-field.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class TextField {
  readonly control = input.required<FormControl<string>>();
  readonly label = input.required<string>();
  readonly kind = input<TextFieldKind>('text');
  readonly hint = input<string | null>(null);
  readonly error = input<string | null>(null);
  readonly required = input(false);
  /** `ltr` only for a technical value: phone, email, code, slug, zone id. */
  readonly dir = input<TextFieldDirection>('auto');
  readonly autocomplete = input<string | null>(null);
  readonly maxlength = input<number | null>(null);
  readonly placeholder = input<string | null>(null);
  readonly enterKeyHint = input<EnterKeyHint | null>(null);
  readonly iconStart = input<IconName | null>(null);

  readonly blurred = output<void>();

  protected readonly controlId = `app-text-field-${++nextTextFieldId}`;
  protected readonly revealed = signal(false);

  protected readonly inputType = computed(() => {
    switch (this.kind()) {
      case 'password':
        return this.revealed() ? 'text' : 'password';
      case 'tel':
        return 'tel';
      case 'email':
        return 'email';
      default:
        // `text` and `numeric` stay type="text": the keypad comes from inputmode,
        // and type="number" adds spinners and locale-dependent parsing.
        return 'text';
    }
  });

  protected readonly inputMode = computed(() => {
    switch (this.kind()) {
      case 'tel':
        return 'tel';
      case 'numeric':
        return 'numeric';
      case 'email':
        return 'email';
      default:
        return 'text';
    }
  });

  /** The hint is not rendered while an error replaces it, so it is not referenced. */
  protected readonly describedBy = computed(() => {
    if (this.error()) {
      return fieldErrorId(this.controlId);
    }

    if (this.hint()) {
      return fieldHintId(this.controlId);
    }

    return null;
  });

  protected readonly shellClass = computed(
    () => `app-text-field${this.error() ? ' app-text-field--invalid' : ''}`
  );

  protected readonly revealLabel = computed(() =>
    this.revealed() ? 'پنهان کردن رمز عبور' : 'نمایش رمز عبور'
  );

  protected toggleReveal(): void {
    this.revealed.update((revealed) => !revealed);
  }
}
