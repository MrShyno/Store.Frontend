import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  inject,
  signal
} from '@angular/core';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { normalizeDigits } from '../../../../shared/i18n/digits';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { Textarea } from '../../../../shared/ui/textarea/textarea';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { ProviderServicesApi } from '../../provider-services.api';

type PageState = 'loading' | 'ready' | 'error';

/**
 * Service create/edit `/provider/services/create` and `.../edit/:id` — Slice 7.4.
 *
 * One card, one field per row. The form mirrors `CreateServiceRequest`: name,
 * description, duration, min/max price and currency. `maxPrice >= minPrice` is a
 * cross-field rule checked before submit because there is no single field it
 * belongs to; the server repeats it, and both `400` and `404` render inline.
 * Persian digits are normalised on blur and again before submit, and the price
 * stays in the record's own currency — `IRT` and `IRR` are never converted.
 */
@Component({
  selector: 'app-service-form-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Button,
    Card,
    ErrorState,
    Select,
    Skeleton,
    Textarea,
    TextField
  ],
  templateUrl: './service-form.html',
  styleUrl: './service-form.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ServiceFormPage implements OnInit {
  private readonly api = inject(ProviderServicesApi);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly snackbar = inject(SnackbarService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly state = signal<PageState>('ready');
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);
  protected readonly priceError = signal<string | null>(null);
  protected readonly serviceId = signal<number | null>(null);

  protected readonly isEdit = signal(false);

  protected readonly currencyOptions: readonly SelectOption[] = [
    { value: 'IRT', label: 'تومان' },
    { value: 'IRR', label: 'ریال' }
  ];

  protected readonly name = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required, Validators.maxLength(200)]
  });

  protected readonly description = new FormControl('', { nonNullable: true });

  protected readonly durationMinutes = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required]
  });

  protected readonly minPrice = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required]
  });

  protected readonly maxPrice = new FormControl('', {
    nonNullable: true,
    validators: [Validators.required]
  });

  protected readonly currency = new FormControl('IRT', { nonNullable: true });

  ngOnInit(): void {
    const idParam = this.route.snapshot.paramMap.get('id');
    const id = idParam ? Number(idParam) : null;

    if (id !== null && (!Number.isInteger(id) || id <= 0)) {
      this.state.set('error');
      this.loadError.set('شناسهٔ سرویس معتبر نیست.');
      return;
    }

    if (id === null) {
      return;
    }

    this.serviceId.set(id);
    this.isEdit.set(true);
    this.load(id);
  }

  protected load(id: number): void {
    this.state.set('loading');
    this.loadError.set(null);

    this.api
      .getById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (service) => {
          this.name.setValue(service.name);
          this.description.setValue(service.description ?? '');
          this.durationMinutes.setValue(String(service.durationMinutes));
          this.minPrice.setValue(String(service.minPrice));
          this.maxPrice.setValue(String(service.maxPrice));
          this.currency.setValue(service.currency === 'IRR' ? 'IRR' : 'IRT');
          this.state.set('ready');
        },
        error: (error: unknown) => {
          this.state.set('error');
          this.loadError.set(toApiErrorMessage(error));
        }
      });
  }

  protected retry(): void {
    const id = this.serviceId();

    if (id !== null) {
      this.load(id);
    }
  }

  protected normalizedOnBlur(): void {
    for (const control of [
      this.name,
      this.description,
      this.durationMinutes,
      this.minPrice,
      this.maxPrice
    ]) {
      const value = normalizeDigits(control.value).trim();

      if (value !== control.value) {
        control.setValue(value);
      }
    }
  }

  protected nameMessage(): string | null {
    if (!this.name.touched) {
      return null;
    }

    if (this.name.errors?.['required']) {
      return 'نام سرویس را وارد کنید.';
    }

    return this.name.errors?.['maxlength'] ? 'نام سرویس حداکثر ۲۰۰ نویسه است.' : null;
  }

  protected durationMessage(): string | null {
    if (!this.durationMinutes.touched) {
      return null;
    }

    const value = Number(this.durationMinutes.value);

    if (this.durationMinutes.value === '' || !Number.isInteger(value)) {
      return 'مدت سرویس را به دقیقه وارد کنید.';
    }

    return value < 1 || value > 1440 ? 'مدت سرویس باید بین ۱ تا ۱۴۴۰ دقیقه باشد.' : null;
  }

  protected cancel(): void {
    void this.router.navigateByUrl('/provider/services');
  }

  protected submit(): void {
    if (this.submitting()) {
      return;
    }

    this.formError.set(null);
    this.priceError.set(null);
    this.normalizedOnBlur();

    for (const control of [this.name, this.durationMinutes, this.minPrice, this.maxPrice]) {
      control.markAsTouched();
    }

    if (this.name.invalid || this.durationMessage() || this.minPrice.invalid || this.maxPrice.invalid) {
      return;
    }

    const duration = Number(this.durationMinutes.value);
    const min = Number(this.minPrice.value);
    const max = Number(this.maxPrice.value);

    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      return;
    }

    if (min < 0 || max < 0 || !Number.isFinite(min) || !Number.isFinite(max)) {
      this.priceError.set('قیمت نمی‌تواند منفی باشد.');
      return;
    }

    if (max < min) {
      this.priceError.set('حداکثر قیمت باید بزرگ‌تر یا مساوی حداقل قیمت باشد.');
      return;
    }

    const request = {
      name: this.name.value,
      description: this.description.value.trim() ? this.description.value.trim() : null,
      durationMinutes: duration,
      minPrice: min,
      maxPrice: max,
      currency: this.currency.value
    };

    this.submitting.set(true);

    const id = this.serviceId();
    const operation = id === null ? this.api.create(request) : this.api.update(id, request);

    operation.subscribe({
      next: () => {
        this.submitting.set(false);
        this.snackbar.show(this.isEdit() ? 'سرویس به‌روزرسانی شد.' : 'سرویس ساخته شد.', {
          tone: 'success'
        });
        void this.router.navigateByUrl('/provider/services');
      },
      error: (error: unknown) => {
        this.submitting.set(false);
        const message = toApiErrorMessage(error);

        if (errorStatus(error) === 400 && message.includes('قیمت')) {
          this.priceError.set(message);
          return;
        }

        this.formError.set(message);
      }
    });
  }
}
