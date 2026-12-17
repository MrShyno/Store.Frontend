import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Provider detail shell — design system §7.5.
 *
 * A form or detail page shows a back action and no bottom nav; the shell
 * renders nothing for an empty `navItems`. The app-bar title and the back target
 * come from the route's own `data` (`title`, `backLink`), so one shell serves
 * the service form and the booking detail without a second layout.
 */
@Component({
  selector: 'app-provider-detail-layout',
  standalone: true,
  imports: [RouterOutlet, IconButton, AccountSheet, ShellFrame],
  template: `
    <ng-template #accountAction>
      <app-icon-button label="حساب من" icon="user" (pressed)="accountOpen.set(true)" />
    </ng-template>

    <app-shell-frame [title]="title" [backLink]="backLink" [pageAction]="accountAction">
      <router-outlet />

      <app-account-sheet area="provider" [(open)]="accountOpen" />
    </app-shell-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderDetailLayout {
  protected readonly accountOpen = signal(false);

  private readonly route = inject(ActivatedRoute);

  protected readonly title: string = (this.route.snapshot.data['title'] as string) ?? 'سرویس';

  protected readonly backLink: string =
    (this.route.snapshot.data['backLink'] as string) ?? '/provider/services';
}
