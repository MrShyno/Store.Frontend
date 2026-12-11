import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';

import { Icon, IconName } from '../icon/icon';
import { Spinner } from '../spinner/spinner';

export type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md';
export type ButtonType = 'button' | 'submit' | 'reset';

/**
 * Primary/secondary/ghost/danger action — design system §6.3.
 *
 * Presentation only: it renders a label it is given and emits `pressed`; the
 * page decides what the press means. While `loading`, the button is natively
 * disabled, sets `aria-busy`, keeps the label's box (so nothing moves) and
 * shows a spinner in that same box — the spinner can never sit on the text.
 */
@Component({
  selector: 'app-button',
  standalone: true,
  imports: [Icon, Spinner],
  templateUrl: './button.html',
  styleUrl: './button.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-button-host--block]': 'block()'
  }
})
export class Button {
  readonly variant = input<ButtonVariant>('primary');
  readonly size = input<ButtonSize>('md');
  readonly block = input(false);
  readonly type = input<ButtonType>('button');
  readonly loading = input(false);
  readonly disabled = input(false);
  readonly iconStart = input<IconName | null>(null);
  readonly iconEnd = input<IconName | null>(null);

  /** The user pressed the button (never fired while disabled or loading). */
  readonly pressed = output<void>();

  protected readonly inactive = computed(() => this.disabled() || this.loading());

  protected readonly buttonClass = computed(() => {
    const classes = [
      'app-button',
      `app-button--${this.variant()}`,
      `app-button--${this.size()}`
    ];

    if (this.block()) {
      classes.push('app-button--block');
    }

    if (this.loading()) {
      classes.push('app-button--loading');
    }

    return classes.join(' ');
  });
}
