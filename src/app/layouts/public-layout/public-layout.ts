import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Public area — design system §7.5.
 *
 * Minimal chrome: the brand in the app bar and nothing that implies a session.
 * No bottom nav and no account action; the booking funnel's sticky action lives
 * inside its own pages.
 */
@Component({
  selector: 'app-public-layout',
  standalone: true,
  imports: [RouterOutlet, ShellFrame],
  template: `
    <app-shell-frame [brand]="true">
      <router-outlet />
    </app-shell-frame>
  `,
  styleUrl: './public-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PublicLayout {}
