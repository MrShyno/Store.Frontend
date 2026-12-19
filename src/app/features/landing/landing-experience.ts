import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { LandingMockup } from './booking-mockup';

/**
 * Section 2 — unified interactive demo and customer experience on the cool
 * light gray band (`#F5F5F7`). The 3-step walkthrough sits next to the live
 * local-signal mockup; the real `/p/karbon-demo` page opens in a new route.
 */
@Component({
  selector: 'app-landing-experience',
  standalone: true,
  imports: [RouterLink, LandingMockup],
  templateUrl: './landing-experience.html',
  styleUrl: './landing-experience.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingExperience {
  readonly demoPath = input<string | null>(null);
  readonly anchorRequest = output<string>();

  protected readonly appName = APP_IDENTITY.displayName;

  protected readonly steps = [
    {
      number: '۱',
      title: 'خدمت رو انتخاب کن',
      text: 'خدمت، مدت و بازهٔ قیمت رو یک‌جا می‌بینی و انتخاب می‌کنی.'
    },
    {
      number: '۲',
      title: 'روز رو بردار',
      text: 'از بین روزهای نزدیک، راحت‌ترین روز رو انتخاب می‌کنی.'
    },
    {
      number: '۳',
      title: 'ساعت خالی رو بزن',
      text: 'فقط زمان‌های خالی نشون داده می‌شن؛ یکی رو انتخاب می‌کنی و پیش‌نمایش نوبتت کامل می‌شه.'
    }
  ] as const;

  protected goToFallback(event: Event): void {
    event.preventDefault();
    this.anchorRequest.emit('customer-experience');
  }
}
