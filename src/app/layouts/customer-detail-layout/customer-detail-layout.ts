import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterOutlet } from '@angular/router';

import { PageChromeService } from '../../core/ui/page-chrome.service';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Customer detail shell — design system §7.5.
 *
 * A detail page has a back action and **no bottom nav**, so it composes the
 * same shell with no items; `app-bottom-nav` renders nothing for an empty
 * array. The title and back target come from route `data` (booking detail
 * keeps its defaults), and a page may override the title or add one refresh
 * action through `PageChromeService` (conversation thread, Slice 7.7).
 */
@Component({
  selector: 'app-customer-detail-layout',
  standalone: true,
  imports: [RouterOutlet, IconButton, AccountSheet, ShellFrame],
  template: `
    <ng-template #accountAction>
      @if (chrome.refresh(); as action) {
        <app-icon-button [label]="action.label" icon="refresh" (pressed)="action.run()" />
      }
      <app-icon-button label="حساب من" icon="user" (pressed)="accountOpen.set(true)" />
    </ng-template>

    <app-shell-frame
      [title]="title()"
      [backLink]="backLink"
      [pageAction]="accountAction"
    >
      <router-outlet />

      <app-account-sheet area="customer" [(open)]="accountOpen" />
    </app-shell-frame>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CustomerDetailLayout {
  private readonly route = inject(ActivatedRoute);
  protected readonly chrome = inject(PageChromeService);

  protected readonly accountOpen = signal(false);

  private readonly routeTitle = (this.route.snapshot.data['title'] as string) ?? 'جزئیات نوبت';

  protected readonly backLink =
    (this.route.snapshot.data['backLink'] as string) ?? '/customer/bookings';

  protected readonly title = computed(() => this.chrome.title() ?? this.routeTitle);
}
