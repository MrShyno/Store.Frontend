import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { ApiResponse } from '../../../core/api/api-response';
import { errorStatus, toApiErrorMessage } from '../../../core/api/api-error';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { normalizeDigits } from '../../../shared/i18n/digits';
import { CURRENCY_LABELS, EMPTY_LABEL } from '../../../shared/i18n/labels';
import { formatInstantForViewer } from '../../../shared/utils/timezone';
import { Amount } from '../../../shared/ui/amount/amount';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { ErrorState } from '../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../shared/ui/forbidden-state/forbidden-state';
import { Select, SelectOption } from '../../../shared/ui/select/select';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';
import { PlatformBookingFee, UpdatePlatformBookingFeeRequest } from './platform-fee.models';
import { PlatformBookingFeeService } from './platform-fee.service';

/** Whole units in the record's own currency; the backend re-checks this. */
function wholePositiveAmount(control: AbstractControl): ValidationErrors | null {
  const raw = normalizeDigits(String(control.value ?? '')).trim();

  if (!raw) {
    return null;
  }

  if (!/^\d+$/.test(raw)) {
    return { whole: true };
  }

  return Number(raw) > 0 ? null : { positive: true };
}

/**
 * Admin platform booking fee — plan §26.7 step 15, design system §12.4.
 *
 * The money rules are the point of this screen: the current value is rendered by
 * `app-amount` from the record's own `currency` with **no ÷10** (`1000 IRR` is
 * «۱٬۰۰۰ ریال», not «۱۰۰ تومان»), the amount field carries Latin digits in the
 * model and is normalised from Persian/Arabic digits at the submit boundary, and
 * a save is never optimistic — the value is re-read with `GET` afterwards.
 *
 * Permissions are the backend's: the route allows either fee permission, and the
 * edit form exists only for `platformBookingFeeUpdate`. A `403` is an honest
 * `app-forbidden-state`, never a silently hidden form.
 */
@Component({
  selector: 'app-platform-fee',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Amount,
    Button,
    Card,
    ErrorState,
    ForbiddenState,
    Select,
    Skeleton,
    TextField
  ],
  templateUrl: './platform-fee.html',
  styleUrl: './platform-fee.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PlatformFee implements OnInit {
  private readonly service = inject(PlatformBookingFeeService);
  private readonly auth = inject(AuthenticateService);
  private readonly snackbar = inject(SnackbarService);
  private readonly router = inject(Router);

  protected readonly fee = signal<PlatformBookingFee | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);
  protected readonly saving = signal(false);
  protected readonly conflict = signal(false);
  protected readonly formError = signal<string | null>(null);

  /** Raw codes on the wire; the labels are Persian (§16.5, §12.4). */
  protected readonly currencyOptions: readonly SelectOption[] = [
    { value: 'IRT', label: CURRENCY_LABELS.IRT },
    { value: 'IRR', label: CURRENCY_LABELS.IRR }
  ];

  protected readonly form = new FormGroup({
    amount: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, wholePositiveAmount]
    }),
    currency: new FormControl('IRR', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  protected readonly updatedLabel = computed(() => {
    const updatedAt = this.fee()?.updatedAt ?? null;

    return updatedAt ? (formatInstantForViewer(updatedAt, 'dateTime') ?? EMPTY_LABEL) : EMPTY_LABEL;
  });

  /** Read at call time: the session's permission list may arrive late. */
  protected canUpdate(): boolean {
    return this.auth.hasPermission(PERMISSIONS.platformBookingFeeUpdate);
  }

  ngOnInit(): void {
    this.load();
  }

  protected load(showSkeleton = true): void {
    if (showSkeleton) {
      this.loading.set(true);
    }

    this.error.set(null);
    this.forbidden.set(false);
    this.conflict.set(false);

    this.service.get().subscribe({
      next: (response: ApiResponse<PlatformBookingFee>) => {
        this.loading.set(false);

        const fee = response?.data ?? null;

        if (response?.isSuccess === false || !fee) {
          this.fee.set(null);
          this.error.set('دریافت هزینهٔ رزرو انجام نشد.');
          return;
        }

        this.fee.set(fee);
        this.syncForm(fee);
      },
      error: (error: unknown) => {
        this.loading.set(false);

        if (errorStatus(error) === 403) {
          this.fee.set(null);
          this.forbidden.set(true);
          return;
        }

        this.fee.set(null);
        this.error.set(toApiErrorMessage(error));
      }
    });
  }

  protected reload(): void {
    this.load();
  }

  protected save(): void {
    if (!this.canUpdate() || this.saving()) {
      return;
    }

    this.formError.set(null);
    this.conflict.set(false);
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    // Persian/Arabic digits become Latin here, and only here (§16.1).
    const amount = Number(normalizeDigits(this.form.controls.amount.value).trim());
    const currency = this.form.controls.currency.value;

    const request: UpdatePlatformBookingFeeRequest = { amount, currency };

    this.saving.set(true);

    this.service.update(request).subscribe({
      next: (response: ApiResponse<PlatformBookingFee>) => {
        this.saving.set(false);

        if (response?.isSuccess === false) {
          this.formError.set('ذخیرهٔ هزینهٔ رزرو انجام نشد.');
          return;
        }

        this.snackbar.show('هزینهٔ رزرو ذخیره شد.', { tone: 'success' });

        // Never trust the write's echo: the screen re-reads the record.
        this.load(false);
      },
      error: (error: unknown) => {
        this.saving.set(false);

        const status = errorStatus(error);

        if (status === 403) {
          this.fee.set(null);
          this.forbidden.set(true);
          return;
        }

        if (status === 409) {
          this.conflict.set(true);
          return;
        }

        if (status === 400) {
          this.formError.set(toApiErrorMessage(error));
          return;
        }

        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  /** Field-level Persian message, only once the person has touched the field. */
  protected amountError(): string | null {
    const control = this.form.controls.amount;

    if (!control.touched) {
      return null;
    }

    if (control.hasError('required')) {
      return 'مبلغ را وارد کنید.';
    }

    if (control.hasError('whole')) {
      return 'مبلغ باید عدد صحیح باشد.';
    }

    if (control.hasError('positive')) {
      return 'مبلغ باید بیشتر از صفر باشد.';
    }

    return null;
  }

  protected goHome(): void {
    void this.router.navigate(['/dashboard/index']);
  }

  private syncForm(fee: PlatformBookingFee): void {
    this.form.setValue({
      amount: String(fee.amount),
      currency: fee.currency
    });
  }
}
