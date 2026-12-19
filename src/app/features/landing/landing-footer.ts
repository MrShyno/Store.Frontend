import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { formatJalaliYear } from '../../shared/utils/calendar';
import { buildLandingDates } from './landing-data';

/**
 * Minimal footer on white: brand, real navigation links and the Persian
 * Jalali copyright. No fake contact or social links.
 */
@Component({
  selector: 'app-landing-footer',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing-footer.html',
  styleUrl: './landing-footer.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingFooter {
  readonly demoPath = input<string | null>(null);
  readonly anchorRequest = output<string>();

  protected readonly appName = APP_IDENTITY.displayName;
  protected readonly copyrightYear = formatJalaliYear(buildLandingDates()[0].id);

  protected goTo(event: Event, id: string): void {
    event.preventDefault();
    this.anchorRequest.emit(id);
  }
}
