import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Button } from '../button/button';
import { Icon } from '../icon/icon';

export type ErrorStateVariant = 'inline' | 'page';

/**
 * Failed load with retry — design system §8.3.
 *
 * The description it renders must already be Persian: pages pass the output of
 * `core/api/api-error.ts`, never a raw backend `message`. A technical code is
 * shown small, muted and LTR, never as the headline.
 */
@Component({
  selector: 'app-error-state',
  standalone: true,
  imports: [Button, Icon],
  templateUrl: './error-state.html',
  styleUrl: './error-state.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-error-state--page]': "variant() === 'page'"
  }
})
export class ErrorState {
  readonly variant = input<ErrorStateVariant>('inline');
  readonly title = input('مشکلی پیش آمد');
  readonly description = input('دریافت اطلاعات ناموفق بود. دوباره تلاش کنید.');
  /** Optional technical support code (Latin, LTR). */
  readonly code = input<string | null>(null);
  readonly retryLabel = input('تلاش دوباره');
  readonly retrying = input(false);

  readonly retry = output<void>();
}
