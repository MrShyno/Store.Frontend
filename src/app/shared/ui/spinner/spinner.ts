import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type SpinnerSize = 'sm' | 'md';

/**
 * Indeterminate progress — design system §6.2/§5.5.
 *
 * Decorative by default (the surrounding region owns `aria-busy`). Passing a
 * Persian `label` turns it into a `status` region that announces itself once.
 */
@Component({
  selector: 'app-spinner',
  standalone: true,
  template: `
    <span class="app-spinner__ring" aria-hidden="true"></span>

    @if (label()) {
      <span class="app-spinner__label">{{ label() }}</span>
    }
  `,
  styleUrl: './spinner.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-spinner--sm]': "size() === 'sm'",
    '[class.app-spinner--md]': "size() === 'md'",
    '[attr.role]': "label() ? 'status' : null"
  }
})
export class Spinner {
  readonly size = input<SpinnerSize>('md');
  /** Optional Persian announcement, e.g. «در حال بارگذاری…». */
  readonly label = input<string | null>(null);
}
