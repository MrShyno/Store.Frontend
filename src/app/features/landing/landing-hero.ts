import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { LandingDevice } from './landing-device';
import { LandingCta } from './landing.models';

/**
 * Section 1 — editorial hero on a pure white canvas. Asymmetric copy plus a
 * realistic iOS device frame (`app-landing-device`). No decorative cards, no
 * glows.
 */
@Component({
  selector: 'app-landing-hero',
  standalone: true,
  imports: [RouterLink, LandingDevice],
  templateUrl: './landing-hero.html',
  styleUrl: './landing-hero.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingHero {
  readonly primaryCta = input.required<LandingCta>();
  readonly demoPath = input<string | null>(null);
  readonly anchorRequest = output<string>();

  protected readonly appName = APP_IDENTITY.displayName;

  protected goToDemo(event: Event): void {
    event.preventDefault();
    this.anchorRequest.emit('customer-experience');
  }
}
