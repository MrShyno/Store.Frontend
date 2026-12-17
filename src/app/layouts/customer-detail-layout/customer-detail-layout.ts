import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Customer detail shell — design system §7.5.
 *
 * A detail page has a back action and **no bottom nav**, so it composes the
 * same shell with no items; `app-bottom-nav` renders nothing for an empty
 * array. The title is fixed per area because the page itself never draws a
 * bar.
 */
@Component({
  selector: 'app-customer-detail-layout',
  standalone: true,
  imports: [RouterOutlet, IconButton, AccountSheet, ShellFrame],
  template: `
    <ng-template #accountAction>
      <app-icon-button label="حساب من" icon="user" (pressed)="accountOpen.set(true)" />
    </ng-template>

    <app-shell-frame
      title="جزئیات نوبت"
      [backLink]="'/customer/bookings'"
      [pageAction]="accountAction"
    >
      <router-outlet />

      <app-account-sheet area="customer" [(open)]="accountOpen" />
    </app-shell-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CustomerDetailLayout {
  protected readonly accountOpen = signal(false);
}
