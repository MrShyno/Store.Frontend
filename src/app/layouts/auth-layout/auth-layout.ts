import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';

/**
 * Auth shell — design system §7.5 (auth has one column and no navigation).
 *
 * A clean single-column funnel: one source of horizontal padding, the 480 px
 * mobile cap, safe-area insets top and bottom, and the product wordmark from
 * the identity constant (§18.1). The host carries `app-modern-root`, so the
 * modern canvas and typography win the cascade against the vendored template
 * until step 16 removes it (§9.3).
 */
@Component({
  selector: 'app-auth-layout',
  standalone: true,
  imports: [RouterOutlet],
  templateUrl: './auth-layout.html',
  styleUrl: './auth-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'app-modern-root'
  }
})
export class AuthLayout {
  /** Product name for the wordmark; never a literal in the template (§18.1). */
  protected readonly appName = APP_IDENTITY.displayName;
}
