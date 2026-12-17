import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AreaAccessService } from '../../../core/auth/area-access.service';
import { normalizeDigits } from '../../../shared/i18n/digits';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { Dialog } from '../../../shared/ui/dialog/dialog';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';
import { Toggle } from '../../../shared/ui/toggle/toggle';
import { ProviderProfileApi } from '../provider-profile.api';
import { ProviderBookingPolicy, ProviderProfile, publicProviderUrl } from '../provider.models';

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

interface PolicyInput {
  readonly key: keyof Omit<ProviderBookingPolicy, 'requiresProviderConfirmation'>;
  readonly control: FormControl<string>;
  readonly label: string;
  readonly min: number;
  readonly max: number;
}

type LoadState = 'loading' | 'ready' | 'error' | 'forbidden';

/**
 * Provider profile `/provider/profile` — Slice 7.4, design system §10.2.
 *
 * Reads its own projection (`GetMyProfile`), shows the activation state as a
 * banner rather than a gate, and edits exactly the two fields the backend
 * accepts: `timeZoneId` and the booking policy. The slug is changed through its
 * own sheet, and the public link is shown Latin, `dir="ltr"`, with a copy action
 * and a preview that opens `/p/:slug`.
 *
 * Nothing is optimistic: every mutation answers with the updated profile, the
 * probe is invalidated so the account sheet agrees, and a failed save keeps the
 * form values with a Persian message.
 */
@Component({
  selector: 'app-provider-profile-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Card,
    Dialog,
    ErrorState,
    ForbiddenState,
    Sheet,
    Skeleton,
    TextField,
    Toggle
  ],
  templateUrl: './profile.html',
  styleUrl: './profile.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProfilePage implements OnInit {
  private readonly api = inject(ProviderProfileApi);
  private readonly access = inject(AreaAccessService);
  private readonly snackbar = inject(SnackbarService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<LoadState>('loading');
  protected readonly profile = signal<ProviderProfile | null>(null);
  protected readonly loadError = signal<string | null>(null);

  protected readonly activating = signal(false);
  protected readonly deactivating = signal(false);
  protected readonly deactivateOpen = signal(false);
  protected readonly saving = signal(false);
  protected readonly saveError = signal<string | null>(null);
  protected readonly copied = signal(false);

  protected readonly slugOpen = signal(false);
  protected readonly slugSaving = signal(false);
  protected readonly slugError = signal<string | null>(null);

  protected readonly timeZoneId = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(100)]
  });

  protected readonly slug = new FormControl('', {
    nonNullable: true,
    validators: [
      Validators.required,
      Validators.minLength(3),
      Validators.maxLength(100),
      Validators.pattern(SLUG_RE)
    ]
  });

  protected readonly requiresConfirmation = signal(false);

  protected readonly policyInputs: readonly PolicyInput[] = [
    {
      key: 'slotIntervalMinutes',
      control: new FormControl('30', { nonNullable: true }),
      label: 'فاصلهٔ زمانی نوبت‌ها (دقیقه)',
      min: 5,
      max: 480
    },
    {
      key: 'minimumNoticeMinutes',
      control: new FormControl('60', { nonNullable: true }),
      label: 'حداقل اطلاع قبلی (دقیقه)',
      min: 0,
      max: 10080
    },
    {
      key: 'maximumAdvanceBookingDays',
      control: new FormControl('30', { nonNullable: true }),
      label: 'حداکثر رزرو از پیش (روز)',
      min: 1,
      max: 365
    },
    {
      key: 'cancellationCutoffMinutes',
      control: new FormControl('120', { nonNullable: true }),
      label: 'مهلت لغو توسط خریدار (دقیقه)',
      min: 0,
      max: 10080
    },
    {
      key: 'reschedulingCutoffMinutes',
      control: new FormControl('120', { nonNullable: true }),
      label: 'مهلت تغییر زمان (دقیقه)',
      min: 0,
      max: 10080
    }
  ];

  protected readonly publicPath = computed(() => {
    const profile = this.profile();

    return profile ? publicProviderUrl(profile.slug) : '';
  });

  protected readonly fullLink = computed(() => {
    const path = this.publicPath();

    if (!path) {
      return '';
    }

    return typeof location === 'undefined' ? path : `${location.origin}${path}`;
  });

  protected readonly isActive = computed(() => this.profile()?.isActive === true);

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    this.state.set('loading');
    this.loadError.set(null);

    this.api
      .getMyProfile()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (profile) => {
          this.applyProfile(profile);
          this.state.set('ready');
        },
        error: (error: unknown) => {
          const status = errorStatus(error);

          if (status === 403) {
            this.state.set('forbidden');
            return;
          }

          this.state.set('error');
          this.loadError.set(toApiErrorMessage(error));
        }
      });
  }

  protected copyLink(): void {
    const link = this.fullLink();

    if (!link) {
      return;
    }

    const markCopied = (): void => {
      this.copied.set(true);
      this.snackbar.show('نشانی عمومی کپی شد.', { tone: 'success' });
      window.setTimeout(() => this.copied.set(false), 2000);
    };

    if (navigator.clipboard?.writeText) {
      navigator.clipboard
        .writeText(link)
        .then(markCopied)
        .catch(() => this.snackbar.show('کپی نشانی انجام نشد.', { tone: 'error' }));
      return;
    }

    this.snackbar.show('مرورگر از کپی خودکار پشتیبانی نمی‌کند؛ نشانی را دستی انتخاب کنید.', {
      tone: 'error'
    });
  }

  protected activate(): void {
    if (this.activating()) {
      return;
    }

    this.activating.set(true);

    this.api.activate().subscribe({
      next: (profile) => {
        this.activating.set(false);
        this.applyProfile(profile);
        this.refreshAccess();
        this.snackbar.show('پروفایل فعال شد؛ صفحهٔ عمومی در دسترس است.', { tone: 'success' });
      },
      error: (error: unknown) => {
        this.activating.set(false);
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected openDeactivate(): void {
    this.deactivateOpen.set(true);
  }

  protected confirmDeactivate(): void {
    if (this.deactivating()) {
      return;
    }

    this.deactivating.set(true);

    this.api.deactivate().subscribe({
      next: (profile) => {
        this.deactivating.set(false);
        this.deactivateOpen.set(false);
        this.applyProfile(profile);
        this.refreshAccess();
        this.snackbar.show('پروفایل غیرفعال شد.', { tone: 'success' });
      },
      error: (error: unknown) => {
        this.deactivating.set(false);
        this.deactivateOpen.set(false);
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected openSlug(): void {
    this.slug.setValue(this.profile()?.slug ?? '');
    this.slugError.set(null);
    this.slugOpen.set(true);
  }

  protected saveSlug(): void {
    if (this.slugSaving()) {
      return;
    }

    this.slug.setValue(normalizeDigits(this.slug.value).trim().toLowerCase());
    this.slug.markAsTouched();

    if (this.slug.invalid) {
      this.slugError.set('نشانی عمومی باید حداقل ۳ نویسه و فقط شامل حروف کوچک، عدد و خط تیره باشد.');
      return;
    }

    this.slugSaving.set(true);
    this.slugError.set(null);

    this.api.changeSlug(this.slug.value).subscribe({
      next: (profile) => {
        this.slugSaving.set(false);
        this.slugOpen.set(false);
        this.applyProfile(profile);
        this.refreshAccess();
        this.snackbar.show('نشانی عمومی تغییر کرد.', { tone: 'success' });
      },
      error: (error: unknown) => {
        this.slugSaving.set(false);
        this.slugError.set(toApiErrorMessage(error));
      }
    });
  }

  protected save(): void {
    if (this.saving()) {
      return;
    }

    this.saveError.set(null);

    this.timeZoneId.setValue(normalizeDigits(this.timeZoneId.value).trim());

    for (const input of this.policyInputs) {
      input.control.setValue(normalizeDigits(input.control.value).trim());
    }

    this.timeZoneId.markAsTouched();

    if (this.timeZoneId.invalid) {
      return;
    }

    const policy = this.buildPolicy();

    if (!policy) {
      return;
    }

    this.saving.set(true);

    this.api.updateProfile({ timeZoneId: this.timeZoneId.value, bookingPolicy: policy }).subscribe({
      next: (profile) => {
        this.saving.set(false);
        this.applyProfile(profile);
        this.snackbar.show('تغییرات ذخیره شد.', { tone: 'success' });
      },
      error: (error: unknown) => {
        this.saving.set(false);
        this.saveError.set(toApiErrorMessage(error));
      }
    });
  }

  protected goToCustomer(): void {
    void this.router.navigateByUrl('/customer/bookings');
  }

  private applyProfile(profile: ProviderProfile): void {
    this.profile.set(profile);
    this.timeZoneId.setValue(profile.timeZoneId);
    this.requiresConfirmation.set(profile.bookingPolicy.requiresProviderConfirmation);

    for (const input of this.policyInputs) {
      input.control.setValue(String(profile.bookingPolicy[input.key]));
    }
  }

  private refreshAccess(): void {
    this.access.invalidate();
    this.access.ensureLoaded(true).subscribe();
  }

  private buildPolicy(): ProviderBookingPolicy | null {
    const values: Record<string, number> = {};

    for (const input of this.policyInputs) {
      const value = Number(input.control.value);

      if (!Number.isInteger(value) || value < input.min || value > input.max) {
        this.saveError.set(`«${input.label}» باید عددی بین ${input.min} و ${input.max} باشد.`);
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
}
