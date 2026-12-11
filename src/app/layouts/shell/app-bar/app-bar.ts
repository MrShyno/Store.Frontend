import { NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  TemplateRef,
  computed,
  input,
  output
} from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../../core/config/app-identity';
import { Icon } from '../../../shared/ui/icon/icon';

/**
 * Fixed app bar — design system §7.2, §5.8, §18.2.
 *
 * 56 px plus the top safe area, frosted white with a hairline at the block end
 * (solid `#FFFFFF` where `backdrop-filter` is unsupported or transparency is
 * reduced). The title is centred when there is no start control and
 * start-aligned when there is one.
 *
 * Actions are `TemplateRef` inputs rather than projected content: attribute
 * slots do not survive being re-projected through the shell's own `<ng-content>`
 * into this bar, and a page-level control that silently disappears is worse
 * than an explicit template. `leadingAction` is the start-aligned control (the
 * admin drawer trigger); `pageAction` is the single trailing control.
 */
@Component({
  selector: 'app-app-bar',
  standalone: true,
  imports: [RouterLink, Icon, NgTemplateOutlet],
  templateUrl: './app-bar.html',
  styleUrl: './app-bar.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AppBar {
  /** Page title; ignored when `brand` is set. */
  readonly title = input<string | null>(null);
  /** Root screens show the product name instead of a page title (§18.2). */
  readonly brand = input(false);
  readonly back = input(false);
  /** Router target for the back action; when set, the control is a link. */
  readonly backLink = input<string | null>(null);
  readonly backLabel = input('بازگشت');
  /** Start-aligned page control (e.g. the admin drawer trigger). */
  readonly leadingAction = input<TemplateRef<unknown> | null>(null);
  /** The page's single trailing control. */
  readonly pageAction = input<TemplateRef<unknown> | null>(null);

  readonly backPressed = output<void>();

  protected readonly resolvedTitle = computed(() =>
    this.brand() ? APP_IDENTITY.displayName : this.title() ?? ''
  );

  protected readonly hasLeading = computed(
    () => this.back() || this.backLink() !== null || this.leadingAction() !== null
  );
}
