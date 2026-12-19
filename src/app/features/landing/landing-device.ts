import { ChangeDetectionStrategy, Component } from '@angular/core';

import { APP_IDENTITY } from '../../core/config/app-identity';
import {
  LANDING_SERVICES,
  LANDING_TIME_SLOTS,
  buildLandingDates,
  landingDurationLabel,
  landingPriceRangeLabel
} from './landing-data';

/**
 * Realistic iOS device frame that mirrors the real `/p/:slug` provider page:
 * white cards on `#F2F2F7`, Jalali date chips, carbon CTA. Pure decoration
 * (`role="img"`); it consumes inherited `--landing-parallax` on desktop only.
 */
@Component({
  selector: 'app-landing-device',
  standalone: true,
  templateUrl: './landing-device.html',
  styleUrl: './landing-device.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingDevice {
  protected readonly appName = APP_IDENTITY.displayName;

  private readonly dates = buildLandingDates();
  private readonly date = this.dates[1] ?? this.dates[0];
  private readonly service = LANDING_SERVICES[0];

  protected readonly dateLabel = `${this.date.relative ?? this.date.weekday}، ${this.date.monthDay}`;
  protected readonly serviceName = this.service.name;
  protected readonly serviceMeta =
    `${landingDurationLabel(this.service.durationMinutes)} · ${landingPriceRangeLabel(this.service)}`;
  protected readonly times = LANDING_TIME_SLOTS.slice(0, 3);
  protected readonly selectedTime = this.times[0]?.value ?? '09:30';
}
