import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type CardVariant = 'flat' | 'raised';

/**
 * Content block — design system §6.2/§3.4.
 *
 * `flat` is a white surface separated from the white canvas by its hairline;
 * `raised` adds the light elevation. `grouped` is the iOS grouped list: an
 * edge-to-edge white block at `--app-radius-lg` with no inner padding, holding
 * `app-list-item` rows on the `--app-color-bg-grouped` canvas.
 */
@Component({
  selector: 'app-card',
  standalone: true,
  template: '<ng-content />',
  styleUrl: './card.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-card--flat]': "variant() === 'flat'",
    '[class.app-card--raised]': "variant() === 'raised'",
    '[class.app-card--grouped]': 'grouped()'
  }
})
export class Card {
  readonly variant = input<CardVariant>('flat');
  readonly grouped = input(false);
}
