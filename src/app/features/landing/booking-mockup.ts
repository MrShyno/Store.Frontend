import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { formatJalali } from '../../shared/utils/calendar';
import {
  LANDING_SERVICES,
  LANDING_TIME_SLOTS,
  LandingService,
  buildLandingDates,
  landingDurationLabel,
  landingPriceRangeLabel
} from './landing-data';

/**
 * Interactive customer-experience booking mockup — plan §36.22.
 *
 * 100% local Signals: switching services, Jalali dates and provider-local time
 * slots updates the live summary immediately and never touches HTTP. The
 * summary is explicitly labelled as a sample preview, and the optional real
 * demo link renders only when a demo provider slug is configured.
 */
@Component({
  selector: 'app-landing-mockup',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './landing-mockup.html',
  styleUrl: './landing-mockup.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingMockup {
  readonly demoPath = input<string | null>(null);

  protected readonly appName = APP_IDENTITY.displayName;
  protected readonly services = LANDING_SERVICES;
  protected readonly dates = buildLandingDates();
  protected readonly timeSlots = LANDING_TIME_SLOTS;

  protected readonly selectedServiceId = signal(LANDING_SERVICES[0].id);
  protected readonly selectedDateId = signal(this.dates[0].id);
  protected readonly selectedTime = signal(LANDING_TIME_SLOTS[0].value);

  protected readonly selectedService = computed<LandingService>(
    () =>
      this.services.find((service) => service.id === this.selectedServiceId()) ??
      this.services[0]
  );

  protected readonly selectedDate = computed(
    () => this.dates.find((date) => date.id === this.selectedDateId()) ?? this.dates[0]
  );

  protected readonly duration = computed(() =>
    landingDurationLabel(this.selectedService().durationMinutes)
  );

  protected readonly priceRange = computed(() =>
    landingPriceRangeLabel(this.selectedService())
  );

  protected readonly dateSummary = computed(() => {
    const date = this.selectedDate();

    return `${date.relative ?? date.weekday}، ${date.monthDay}`;
  });

  protected readonly timeSummary = computed(
    () =>
      this.timeSlots.find((slot) => slot.value === this.selectedTime())?.label ??
      formatJalali(this.selectedTime(), 'time')
  );

  protected durationFor(service: LandingService): string {
    return landingDurationLabel(service.durationMinutes);
  }

  protected priceRangeFor(service: LandingService): string {
    return landingPriceRangeLabel(service);
  }

  protected selectService(id: string): void {
    this.selectedServiceId.set(id);
  }

  protected selectDate(id: string): void {
    this.selectedDateId.set(id);
  }

  protected selectTime(value: string): void {
    this.selectedTime.set(value);
  }
}
