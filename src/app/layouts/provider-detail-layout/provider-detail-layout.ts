import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';

import { PageChromeService } from '../../core/ui/page-chrome.service';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Provider detail shell — design system §7.5.
 *
 * A form or detail page shows a back action and no bottom nav; the shell
 * renders nothing for an empty `navItems`. The app-bar title and the back target
 * come from the route's own `data` (`title`, `backLink`), so one shell serves
 * the service form, the booking detail and the conversation thread, which may
 * override the title and add one refresh action through `PageChromeService`.
 */
@Component({
  selector: 'app-provider-detail-layout',
  standalone: true,
  imports: [RouterOutlet, IconButton, AccountSheet, ShellFrame],
  template: `
    <ng-template #accountAction>
      @if (chrome.refresh(); as action) {
        <app-icon-button [label]="action.label" icon="refresh" (pressed)="action.run()" />
      }
      <app-icon-button label="حساب من" icon="user" (pressed)="accountOpen.set(true)" />
    </ng-template>

    <app-shell-frame [title]="title()" [backLink]="backLink" [pageAction]="accountAction">
      <router-outlet />

      <app-account-sheet area="provider" [(open)]="accountOpen" />
    </app-shell-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderDetailLayout {
  private readonly route = inject(ActivatedRoute);
  protected readonly chrome = inject(PageChromeService);

  protected readonly accountOpen = signal(false);

  private readonly routeTitle = (this.route.snapshot.data['title'] as string) ?? 'سرویس';

  protected readonly backLink =
    (this.route.snapshot.data['backLink'] as string) ?? '/provider/services';

  protected readonly title = computed(() => this.chrome.title() ?? this.routeTitle);
}
