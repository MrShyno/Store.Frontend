import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { ApiResponse } from '../../../../core/api/api-response';
import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AdminPageChrome } from '../../../../layouts/admin-layout/admin-page-chrome';
import { normalizeDigits, toPersianDigits } from '../../../../shared/i18n/digits';
import { EMPTY_LABEL } from '../../../../shared/i18n/labels';
import { formatJalali } from '../../../../shared/utils/calendar';
import { BadgeTone } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ListItem } from '../../../../shared/ui/list-item/list-item';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { CreateUserRequest, UpdateUserRequest, User } from '../user.models';
import { UserService } from '../user.service';

type UserFormMode = 'create' | 'edit' | 'view';

type FieldName = 'firstName' | 'lastName' | 'phone' | 'email' | 'nationalCode' | 'password';

const USER_LIST_PATH = '/dashboard/users/list';

const VALIDATION_MESSAGES: Record<FieldName, Record<string, string>> = {
  firstName: {
    required: 'نام را وارد کنید.',
    maxlength: 'نام حداکثر ۱۰۰ نویسه است.'
  },
  lastName: {
    required: 'نام خانوادگی را وارد کنید.',
    maxlength: 'نام خانوادگی حداکثر ۱۰۰ نویسه است.'
  },
  phone: {
    required: 'شمارهٔ موبایل را وارد کنید.',
    maxlength: 'شمارهٔ موبایل حداکثر ۲۰ نویسه است.'
  },
  email: {
    email: 'قالب ایمیل درست نیست.',
    maxlength: 'ایمیل حداکثر ۲۰۰ نویسه است.'
  },
  nationalCode: {
    maxlength: 'کد ملی حداکثر ۱۰ نویسه است.'
  },
  password: {
    required: 'رمز عبور را وارد کنید.',
    minlength: 'رمز عبور باید حداقل ۸ نویسه باشد.'
  }
};

/**
 * Admin user form — create, edit and view on their existing URLs (design system
 * §12.3, plan §26.7 step 14).
 *
 * One field per row on a white card, a sticky submit that follows the keyboard,
 * and a read-only card in view mode. The wire contract is the desktop one:
 * `CreateUserRequest`/`UpdateUserRequest` with `meliCode` on submit and
 * `nationalCode` on load. Digits are normalized at the submission boundary only,
 * so typing Persian digits works and the payload stays Latin.
 */
@Component({
  selector: 'app-user-form',
  standalone: true,
  imports: [ReactiveFormsModule, Button, Card, ErrorState, ListItem, Skeleton, TextField],
  templateUrl: './form.html',
  styleUrl: './form.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserForm implements OnInit {
  private readonly userService = inject(UserService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackbar = inject(SnackbarService);
  private readonly chrome = inject(AdminPageChrome);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly form = new FormGroup({
    firstName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    lastName: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(100)]
    }),
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(20)]
    }),
    email: new FormControl('', {
      nonNullable: true,
      validators: [Validators.email, Validators.maxLength(200)]
    }),
    nationalCode: new FormControl('', {
      nonNullable: true,
      validators: [Validators.maxLength(10)]
    }),
    password: new FormControl('', { nonNullable: true })
  });

  protected readonly mode = signal<UserFormMode>('create');
  protected readonly userId = signal<number | null>(null);
  protected readonly user = signal<User | null>(null);

  protected readonly loading = signal(false);
  protected readonly loadError = signal<string | null>(null);
  protected readonly submitting = signal(false);
  protected readonly formError = signal<string | null>(null);

  protected readonly isCreateMode = computed(() => this.mode() === 'create');
  protected readonly isEditMode = computed(() => this.mode() === 'edit');
  protected readonly isViewMode = computed(() => this.mode() === 'view');

  protected readonly submitLabel = computed(() =>
    this.isCreateMode() ? 'ایجاد کاربر' : 'ذخیرهٔ تغییرات'
  );

  protected readonly fullName = computed(() => {
    const user = this.user();
    const value = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();

    return value || EMPTY_LABEL;
  });

  protected readonly phoneLabel = computed(() => {
    const phone = this.user()?.phone;

    return phone ? toPersianDigits(phone) : EMPTY_LABEL;
  });

  protected readonly nationalCodeLabel = computed(() => {
    const code = this.user()?.nationalCode;

    return code ? toPersianDigits(code) : EMPTY_LABEL;
  });

  protected readonly emailLabel = computed(() => this.user()?.email || EMPTY_LABEL);

  protected readonly statusLabel = computed(() => (this.user()?.disabled ? 'غیرفعال' : 'فعال'));

  protected readonly statusTone = computed<BadgeTone>(() =>
    this.user()?.disabled ? 'danger' : 'success'
  );

  protected readonly createdLabel = computed(() =>
    formatJalali(this.user()?.createdAt, 'dateTime')
  );

  constructor() {
    this.destroyRef.onDestroy(() => this.chrome.clear(this));
  }

  ngOnInit(): void {
    this.resolveMode();
    this.chrome.set(this, { backLink: USER_LIST_PATH });
  }

  protected onSubmit(): void {
    if (this.isViewMode() || this.submitting()) {
      return;
    }

    // Persian/Arabic digits become Latin before validation and before the payload.
    this.normalizeInputs();
    this.form.markAllAsTouched();

    if (this.form.invalid) {
      return;
    }

    this.formError.set(null);
    this.submitting.set(true);

    if (this.isCreateMode()) {
      this.createUser();
      return;
    }

    this.updateUser();
  }

  protected errorFor(name: FieldName): string | null {
    const control = this.form.controls[name];

    if (!control.touched && !control.dirty) {
      return null;
    }

    const errors = control.errors;

    if (!errors) {
      return null;
    }

    const key = Object.keys(errors)[0];

    return VALIDATION_MESSAGES[name][key] ?? null;
  }

  /** Normalizes the technical inputs when the field is left, not while typing. */
  protected onTechnicalBlur(name: 'phone' | 'nationalCode'): void {
    const control = this.form.controls[name];
    const value = normalizeDigits(control.value);

    if (value !== control.value) {
      control.setValue(value);
    }
  }

  protected goBack(): void {
    void this.router.navigate([USER_LIST_PATH]);
  }

  protected loadUser(): void {
    const id = this.userId();

    if (!id) {
      return;
    }

    this.loading.set(true);
    this.loadError.set(null);

    this.userService.getUserById(id).subscribe({
      next: (response: ApiResponse<User>) => {
        const user = response.data;

        this.user.set(user);
        this.form.patchValue({
          firstName: user.firstName ?? '',
          lastName: user.lastName ?? '',
          phone: user.phone ?? '',
          email: user.email ?? '',
          nationalCode: user.nationalCode ?? ''
        });
        this.loading.set(false);
      },
      error: (error: unknown) => {
        this.loading.set(false);
        this.loadError.set(toApiErrorMessage(error));
      }
    });
  }

  private resolveMode(): void {
    const segments = this.route.snapshot.url.map((segment) => segment.path);

    if (segments.includes('create')) {
      this.mode.set('create');
      this.applyPasswordRules(true);
      return;
    }

    const id = Number(this.route.snapshot.paramMap.get('id'));
    this.userId.set(Number.isFinite(id) && id > 0 ? id : null);

    if (segments.includes('edit')) {
      this.mode.set('edit');
      this.applyPasswordRules(false);
      this.loadUser();
      return;
    }

    this.mode.set('view');
    this.form.disable();
    this.loadUser();
  }

  private applyPasswordRules(required: boolean): void {
    const password = this.form.controls.password;

    password.setValidators(
      required ? [Validators.required, Validators.minLength(8)] : []
    );
    password.updateValueAndValidity();
  }

  private normalizeInputs(): void {
    for (const name of ['phone', 'nationalCode'] as const) {
      const control = this.form.controls[name];
      const value = normalizeDigits(control.value);

      if (value !== control.value) {
        control.setValue(value);
      }
    }

    this.form.controls.email.setValue(this.form.controls.email.value.trim());
  }

  private createUser(): void {
    const value = this.form.getRawValue();

    const payload: CreateUserRequest = {
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      phone: value.phone.trim(),
      email: value.email.trim(),
      meliCode: value.nationalCode.trim(),
      password: value.password
    };

    this.userService.createUser(payload).subscribe({
      next: (response: ApiResponse<unknown>) => {
        this.submitting.set(false);

        if (response?.isSuccess === false) {
          this.formError.set('ایجاد کاربر انجام نشد.');
          return;
        }

        this.snackbar.show('کاربر با موفقیت ایجاد شد.', { tone: 'success' });
        this.goBack();
      },
      error: (error: unknown) => this.onSubmitError(error)
    });
  }

  private updateUser(): void {
    const id = this.userId();
    const value = this.form.getRawValue();

    if (!id) {
      this.submitting.set(false);
      return;
    }

    const payload: UpdateUserRequest = {
      id,
      firstName: value.firstName.trim(),
      lastName: value.lastName.trim(),
      phone: value.phone.trim(),
      email: value.email.trim(),
      meliCode: value.nationalCode.trim()
    };

    this.userService.updateUser(payload).subscribe({
      next: (response: ApiResponse<unknown>) => {
        this.submitting.set(false);

        if (response?.isSuccess === false) {
          this.formError.set('ذخیرهٔ تغییرات انجام نشد.');
          return;
        }

        this.snackbar.show('اطلاعات کاربر ذخیره شد.', { tone: 'success' });
        this.goBack();
      },
      error: (error: unknown) => this.onSubmitError(error)
    });
  }

  /** `400`/`409` become the API layer's Persian message; never the English one. */
  private onSubmitError(error: unknown): void {
    this.submitting.set(false);

    const status = errorStatus(error);

    this.formError.set(
      status === 409
        ? 'این کاربر هم‌زمان تغییر کرده است. صفحه را دوباره بارگذاری کنید.'
        : toApiErrorMessage(error)
    );
  }
}
