import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AreaAccessService } from '../../../core/auth/area-access.service';
import { normalizeDigits } from '../../../shared/i18n/digits';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';
import { Toggle } from '../../../shared/ui/toggle/toggle';
import { ProviderProfileApi } from '../provider-profile.api';
import { ProviderBookingPolicy } from '../provider.models';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** The backend's own defaults, shown when the advanced section is untouched. */
const DEFAULT_POLICY: ProviderBookingPolicy = {
  slotIntervalMinutes: 30,
  minimumNoticeMinutes: 60,
  maximumAdvanceBookingDays: 30,
  cancellationCutoffMinutes: 120,
  reschedulingCutoffMinutes: 120,
  requiresProviderConfirmation: false
};

type Step = 'intro' | 'form';

interface PolicyInput {
  readonly key: keyof Omit<ProviderBookingPolicy, 'requiresProviderConfirmation'>;
  readonly control: FormControl<string>;
  readonly label: string;
  readonly hint: string;
  readonly min: number;
  readonly max: number;
}

/**
 * Provider onboarding `/provider/onboarding` — design system §10.2.
 *
 * One intro screen and one create form; no wizard chrome. The only fields the
 * backend accepts are `slug`, `timeZoneId` and an optional `bookingPolicy`, so
 * nothing else is asked. The slug is a Latin technical input validated by the
 * same pattern the server enforces, and uniqueness stays the server's answer:
 * `409` renders inline on the field, never as a toast-only failure.
 *
 * On success the capability probe is invalidated and re-read, so the account
 * sheet and the provider guard agree immediately, then the page moves on to
 * `/provider/profile` where the activation banner waits.
 */
@Component({
  selector: 'app-onboarding-page',
  standalone: true,
  imports: [ReactiveFormsModule, Button, Card, TextField, Toggle],
  templateUrl: './onboarding.html',
  styleUrl: './onboarding.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OnboardingPage {
  private readonly api = inject(ProviderProfileApi);
  private readonly access = inject(AreaAccessService);
  private readonly router = inject(Router);
  private readonly snackbar = inject(SnackbarService);

  protected readonly step = signal<Step>('intro');
  protected readonly advanced = signal(false);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly slugError = signal<string | null>(null);
  protected readonly timeZoneError = signal<string | null>(null);
  protected readonly policyError = signal<string | null>(null);

  protected readonly slug = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(100),
      Validators.pattern(SLUG_RE)
    ]
  });

  protected readonly timeZoneId = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(100)]
  });

  protected readonly requiresConfirmation = signal(DEFAULT_POLICY.requiresProviderConfirmation);

  protected readonly policyInputs: readonly PolicyInput[] = [
    {
      key: 'slotIntervalMinutes',
      control: new FormControl(String(DEFAULT_POLICY.slotIntervalMinutes), { nonNullable: true }),
      label: 'فاصلهٔ زمانی نوبت‌ها (دقیقه)',
      hint: 'بین ۵ تا ۴۸۰',
      min: 5,
      max: 480
    },
    {
      key: 'minimumNoticeMinutes',
      control: new FormControl(String(DEFAULT_POLICY.minimumNoticeMinutes), { nonNullable: true }),
      label: 'حداقل اطلاع قبلی (دقیقه)',
      hint: 'چند دقیقه پیش از نوبت می‌توان رزرو کرد',
      min: 0,
      max: 10080
    },
    {
      key: 'maximumAdvanceBookingDays',
      control: new FormControl(String(DEFAULT_POLICY.maximumAdvanceBookingDays), {
        nonNullable: true
      }),
      label: 'حداکثر رزرو از پیش (روز)',
      hint: 'بین ۱ تا ۳۶۵',
      min: 1,
      max: 365
    },
    {
      key: 'cancellationCutoffMinutes',
      control: new FormControl(String(DEFAULT_POLICY.cancellationCutoffMinutes), {
        nonNullable: true
      }),
      label: 'مهلت لغو توسط خریدار (دقیقه)',
      hint: 'بین ۰ تا ۱۰۰۸۰',
      min: 0,
      max: 10080
    },
    {
      key: 'reschedulingCutoffMinutes',
      control: new FormControl(String(DEFAULT_POLICY.reschedulingCutoffMinutes), {
        nonNullable: true
      }),
      label: 'مهلت تغییر زمان (دقیقه)',
      hint: 'بین ۰ تا ۱۰۰۸۰',
      min: 0,
      max: 10080
    }
  ];

  protected start(): void {
    this.step.set('form');
  }

  protected cancel(): void {
    void this.router.navigateByUrl('/customer/bookings');
  }

  protected toggleAdvanced(): void {
    this.advanced.update((open) => !open);
  }

  protected normalizedOnBlur(): void {
    this.normalizeInto(this.slug);
    this.normalizeInto(this.timeZoneId);
  }

  protected slugMessage(): string | null {
    if (this.slugError()) {
      return this.slugError();
    }

    const control = this.slug;

    if (!control.touched || control.valid) {
      return null;
    }

    if (control.errors?.['required']) {
      return 'نشانی عمومی را وارد کنید.';
    }

    if (control.errors?.['pattern']) {
      return 'فقط حروف کوچک انگلیسی، عدد و خط تیرهٔ تنها مجاز است.';
    }

    if (control.errors?.['minlength']) {
      return 'نشانی عمومی باید حداقل ۳ نویسه باشد.';
    }

    return 'نشانی عمومی حداکثر ۱۰۰ نویسه است.';
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    this.slugError.set(null);
    this.timeZoneError.set(null);
    this.formError.set(null);
    this.policyError.set(null);

    for (const control of [this.slug, this.timeZoneId]) {
      control.setValue(normalizeDigits(control.value).trim());
    }

    for (const input of this.policyInputs) {
      input.control.setValue(normalizeDigits(input.control.value).trim());
    }

    this.slug.markAsTouched();
    this.timeZoneId.markAsTouched();

    if (this.slug.invalid || this.timeZoneId.invalid) {
      return;
    }

    const policy = this.advanced() ? this.buildPolicy() : null;

    if (this.advanced() && !policy) {
      return;
    }

    this.submitting.set(true);

    this.api
      .createProfile({
        slug: this.slug.value,
        timeZoneId: this.timeZoneId.value,
        ...(policy ? { bookingPolicy: policy } : {})
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.access.invalidate();
          this.access.ensureLoaded(true).subscribe();
          this.snackbar.show('پروفایل ارائه‌دهنده ساخته شد.', { tone: 'success' });
          void this.router.navigateByUrl('/provider/profile');
        },
        error: (error: unknown) => {
          this.submitting.set(false);

          const status = errorStatus(error);
          const message = toApiErrorMessage(error);

          if (status === 409) {
            this.slugError.set(message);
            return;
          }

          if (status === 400) {
            this.timeZoneError.set(message);
            return;
          }

          this.formError.set(message);
        }
      });
  }

  private buildPolicy(): ProviderBookingPolicy | null {
    const values: Record<string, number> = {};

    for (const input of this.policyInputs) {
      const value = Number(input.control.value);

      if (
        !Number.isInteger(value) ||
        value < input.min ||
        value > input.max
      ) {
        this.policyError.set(`${input.label}: مقدار باید بین ${input.hint} باشد.`);
        return null;
      }

      values[input.key] = value;
    }

    return {
      slotIntervalMinutes: values['slotIntervalMinutes'],
      minimumNoticeMinutes: values['minimumNoticeMinutes'],
      maximumAdvanceBookingDays: values['maximumAdvanceBookingDays'],
      cancellationCutoffMinutes: values['cancellationCutoffMinutes'],
      reschedulingCutoffMinutes: values['reschedulingCutoffMinutes'],
      requiresProviderConfirmation: this.requiresConfirmation()
    };
  }

  private normalizeInto(control: FormControl<string>): void {
    const value = normalizeDigits(control.value).trim();

    if (value !== control.value) {
      control.setValue(value);
    }
  }
}
