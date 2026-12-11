import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';

import { Button } from '../button/button';
import { Icon } from '../icon/icon';

/**
 * 403 / permission denied — design system §8.4.
 *
 * There is deliberately **no retry**: retrying cannot grant a permission. One
 * honest action returns the user to a place they can use.
 */
@Component({
  selector: 'app-forbidden-state',
  standalone: true,
  imports: [Button, Icon],
  templateUrl: './forbidden-state.html',
  styleUrl: './forbidden-state.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ForbiddenState {
  readonly message = input('دسترسی به این بخش برای شما مجاز نیست.');
  readonly actionLabel = input('بازگشت به صفحهٔ اصلی');

  readonly action = output<void>();
}
