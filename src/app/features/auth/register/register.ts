import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { toApiErrorMessage } from '../../../core/api/api-error';
import { sanitizeReturnUrl } from '../../../core/auth/area-entry';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../../core/config/app-identity';
import { normalizeDigits } from '../../../shared/i18n/digits';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';

type RegisterField =
  | 'firstName'
  | 'lastName'
  | 'phone'
  | 'password'
  | 'confirmPassword'
  | 'captchaAnswer';

const VALIDATION_MESSAGES: Readonly<Record<RegisterField, Readonly<Record<string, string>>>> = {
  firstName: {
    required: 'نام را وارد کنید.',
    maxlength: 'نام حداکثر ۵۰ نویسه است.'
  },
  lastName: {
    required: 'نام خانوادگی را وارد کنید.',
    maxlength: 'نام خانوادگی حداکثر ۵۰ نویسه است.'
  },
  phone: {
    required: 'شمارهٔ تلفن را وارد کنید.'
  },
  password: {
    required: 'رمز عبور را وارد کنید.',
    minlength: 'رمز عبور باید حداقل ۸ نویسه باشد.'
  },
  confirmPassword: {
    required: 'تکرار رمز عبور را وارد کنید.',
    passwordMismatch: 'رمز عبور و تکرار رمز عبور یکسان نیستند.'
  },
  captchaAnswer: {
    required: 'کد امنیتی را وارد کنید.',
    maxlength: 'کد امنیتی حداکثر ۶ نویسه است.'
  }
};

/** Group-level rule: the two password controls must hold the same value. */
function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const password = group.get('password')?.value;
  const confirmPassword = group.get('confirmPassword')?.value;

  if (password && confirmPassword && password !== confirmPassword) {
    return { passwordMismatch: true };
  }

  return null;
}

/**
 * Registration screen — design system §7.5, §6.3, §6.4, plan §26.7 step 15.
 *
 * The wire contract is unchanged: `ngOnInit` requests a captcha and the form
 * posts `{ firstName, lastName, phone, password, captchaId, captchaAnswer }`
 * through `AuthenticateService.register`, then returns to the sign-in screen.
 * Digits are normalized at the submission boundary, so Persian digits are
 * accepted while the payload stays Latin.
 */
@Component({
  selector: 'app-register',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Button, Card, IconButton, TextField],
  templateUrl: './register.html',
  styleUrl: './register.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Register implements OnInit {
  private readonly authService = inject(AuthenticateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly snackbar = inject(SnackbarService);

  /** Product name for the screen copy; never a literal in the template (§18.1). */
  protected readonly appName = APP_IDENTITY.displayName;

  readonly registerForm = new FormGroup(
    {
      firstName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(50)]
      }),
      lastName: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(50)]
      }),
      phone: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      password: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.minLength(8)]
      }),
      confirmPassword: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
      }),
      captchaAnswer: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required, Validators.maxLength(6)]
      }),
      captchaId: new FormControl('', {
        nonNullable: true,
        validators: [Validators.required]
      })
    },
    { validators: [passwordsMatch] }
  );

  protected readonly submitting = signal(false);
  protected readonly captchaLoading = signal(false);
  protected readonly captchaImage = signal('');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly captchaError = signal<string | null>(null);

  /** Registration does not sign the user in; the validated return URL survives. */
  protected get loginQueryParams(): { returnUrl: string } | null {
    const returnUrl = sanitizeReturnUrl(
      this.route?.snapshot.queryParamMap.get('returnUrl')
    );

    return returnUrl ? { returnUrl } : null;
  }

  ngOnInit(): void {
    this.generateCaptcha();
  }

  protected generateCaptcha(): void {
    this.captchaLoading.set(true);
    this.captchaError.set(null);

    this.authService.generateCaptcha().subscribe({
      next: (response) => {
        this.captchaLoading.set(false);

        if (response.isSuccess && response.data) {
          this.captchaImage.set(response.data.image);
          this.registerForm.patchValue({
            captchaId: response.data.captchaId,
            captchaAnswer: ''
          });
          return;
        }

        this.captchaImage.set('');
        this.registerForm.patchValue({ captchaId: '', captchaAnswer: '' });
        this.captchaError.set('دریافت کد امنیتی انجام نشد؛ دوباره تلاش کنید.');
      },

      error: (error: unknown) => {
        this.captchaLoading.set(false);
        this.captchaImage.set('');
        this.registerForm.patchValue({ captchaId: '', captchaAnswer: '' });
        this.captchaError.set(toApiErrorMessage(error));
      }
    });
  }

  protected errorFor(field: RegisterField): string | null {
    const control = this.registerForm.controls[field];

    if (!control.touched) {
      return null;
    }

    if (control.errors) {
      const key = Object.keys(control.errors)[0];

      return VALIDATION_MESSAGES[field][key] ?? null;
    }

    if (field === 'confirmPassword' && this.registerForm.hasError('passwordMismatch')) {
      return VALIDATION_MESSAGES.confirmPassword['passwordMismatch'];
    }

    return null;
  }

  /** Normalizes the technical inputs when the field is left, not while typing. */
  protected onTechnicalBlur(): void {
    const phone = this.registerForm.controls.phone;
    const value = normalizeDigits(phone.value).trim();

    if (value !== phone.value) {
      phone.setValue(value);
    }
  }

  protected onSubmit(): void {
    if (this.submitting()) {
      return;
    }

    // Persian/Arabic digits become Latin before validation and before the payload.
    this.normalizeInputs();
    this.registerForm.markAllAsTouched();

    if (this.registerForm.invalid) {
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);

    const { firstName, lastName, phone, password, captchaId, captchaAnswer } =
      this.registerForm.getRawValue();

    this.authService
      .register(firstName.trim(), lastName.trim(), phone, password, captchaId, captchaAnswer)
      .subscribe({
        next: (response: { isSuccess?: boolean }) => {
          this.submitting.set(false);

          if (response?.isSuccess === false) {
            this.errorMessage.set('ساخت حساب انجام نشد؛ دوباره تلاش کنید.');
            return;
          }

          this.snackbar.show('حساب کاربری شما با موفقیت ایجاد شد.', { tone: 'success' });

          const queryParams = this.loginQueryParams;

          if (queryParams) {
            void this.router.navigate(['/auth/login'], { queryParams });
          } else {
            void this.router.navigate(['/auth/login']);
          }
        },

        error: (error: unknown) => {
          this.submitting.set(false);
          this.errorMessage.set(toApiErrorMessage(error));
          this.generateCaptcha();
        }
      });
  }

  private normalizeInputs(): void {
    for (const name of ['phone', 'captchaAnswer'] as const) {
      const control = this.registerForm.controls[name];
      const value = normalizeDigits(control.value).trim();

      if (value !== control.value) {
        control.setValue(value);
      }
    }
  }
}
