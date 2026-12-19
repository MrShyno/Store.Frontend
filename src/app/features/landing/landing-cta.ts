import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { LandingCta, LandingSecondaryLink } from './landing.models';

/**
 * Section 5 — signature dark carbon closing band (`#111113`) inside the
 * 1200 px container, with a white primary CTA and a translucent dark
 * secondary action.
 */
@Component({
  selector: 'app-landing-cta',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing-cta.html',
  styleUrl: './landing-cta.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingCtaBand {
  readonly primaryCta = input.required<LandingCta>();
  readonly secondary = input.required<LandingSecondaryLink>();

  protected readonly appName = APP_IDENTITY.displayName;
}
