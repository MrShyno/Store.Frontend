import { ChangeDetectionStrategy, Component, OnInit, inject, signal } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { toApiErrorMessage } from '../../../core/api/api-error';
import { sanitizeReturnUrl } from '../../../core/auth/area-entry';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../../core/config/app-identity';
import { normalizeDigits } from '../../../shared/i18n/digits';
import { Button } from '../../../shared/ui/button/button';
import { Card } from '../../../shared/ui/card/card';
import { Checkbox } from '../../../shared/ui/checkbox/checkbox';
import { IconButton } from '../../../shared/ui/icon-button/icon-button';
import { SnackbarService } from '../../../shared/ui/snackbar/snackbar.service';
import { TextField } from '../../../shared/ui/text-field/text-field';

type LoginField = 'phone' | 'password' | 'captchaAnswer';

const VALIDATION_MESSAGES: Readonly<Record<LoginField, Readonly<Record<string, string>>>> = {
  phone: {
    required: 'شمارهٔ تلفن را وارد کنید.'
  },
  password: {
    required: 'رمز عبور را وارد کنید.',
    minlength: 'رمز عبور باید حداقل ۸ نویسه باشد.'
  },
  captchaAnswer: {
    required: 'کد امنیتی را وارد کنید.',
    maxlength: 'کد امنیتی حداکثر ۶ نویسه است.'
  }
};

/** Until Phase 7 the admin dashboard is the landing screen after sign-in. */
const DEFAULT_POST_LOGIN_PATH = '/dashboard/index';

/**
 * Sign-in screen — design system §7.5, §6.3, §6.4, plan §26.7 step 15.
 *
 * The wire contract is unchanged: `ngOnInit` requests a captcha, the form posts
 * `{ phone, password, rememberMe, captchaId, captchaAnswer }` through
 * `AuthenticateService.login`, the password keeps its 8-character minimum and
 * `rememberMe` starts `true`. What changed is presentation: Phase 4 primitives
 * replace the legacy template markup, digits are normalized at the submission
 * boundary (Persian digits accepted, Latin sent), and backend messages are
 * mapped to Persian inline copy instead of surfacing their English text.
 */
@Component({
  selector: 'app-login',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, Button, Card, Checkbox, IconButton, TextField],
  templateUrl: './login.html',
  styleUrl: './login.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Login implements OnInit {
  private readonly authService = inject(AuthenticateService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly snackbar = inject(SnackbarService);

  /** Product name for the screen copy; never a literal in the template (§18.1). */
  protected readonly appName = APP_IDENTITY.displayName;

  readonly loginForm = new FormGroup({
    phone: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    }),
    password: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.minLength(8)]
    }),
    rememberMe: new FormControl(true, { nonNullable: true }),
    captchaAnswer: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required, Validators.maxLength(6)]
    }),
    captchaId: new FormControl('', {
      nonNullable: true,
      validators: [Validators.required]
    })
  });

  protected readonly submitting = signal(false);
  protected readonly captchaLoading = signal(false);
  protected readonly captchaImage = signal('');
  protected readonly errorMessage = signal<string | null>(null);
  protected readonly captchaError = signal<string | null>(null);

  /** Register keeps a validated booking return URL (Slice 7.2, plan §28.5). */
  protected get registerQueryParams(): { returnUrl: string } | null {
    const returnUrl = sanitizeReturnUrl(
      this.route.snapshot.queryParamMap.get('returnUrl')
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
          this.loginForm.patchValue({
            captchaId: response.data.captchaId,
            captchaAnswer: ''
          });
          return;
        }

        this.captchaImage.set('');
        this.loginForm.patchValue({ captchaId: '', captchaAnswer: '' });
        this.captchaError.set('دریافت کد امنیتی انجام نشد؛ دوباره تلاش کنید.');
      },

      error: (error: unknown) => {
        this.captchaLoading.set(false);
        this.captchaImage.set('');
        this.loginForm.patchValue({ captchaId: '', captchaAnswer: '' });
        this.captchaError.set(toApiErrorMessage(error));
      }
    });
  }

  protected errorFor(field: LoginField): string | null {
    const control = this.loginForm.controls[field];

    if (!control.touched || !control.errors) {
      return null;
    }

    const key = Object.keys(control.errors)[0];

    return VALIDATION_MESSAGES[field][key] ?? null;
  }

  /** Normalizes the technical inputs when the field is left, not while typing. */
  protected onTechnicalBlur(): void {
    const phone = this.loginForm.controls.phone;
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
    this.loginForm.markAllAsTouched();

    if (this.loginForm.invalid) {
      return;
    }

    this.errorMessage.set(null);
    this.submitting.set(true);

    const { phone, password, rememberMe, captchaId, captchaAnswer } = this.loginForm.getRawValue();

    this.authService.login(phone, password, rememberMe, captchaId, captchaAnswer).subscribe({
      next: (response) => {
        this.submitting.set(false);

        if (!response.isSuccess) {
          this.errorMessage.set('ورود انجام نشد؛ دوباره تلاش کنید.');
          return;
        }

        this.snackbar.show('خوش آمدید.', { tone: 'success' });
        void this.router.navigateByUrl(this.postLoginPath());
      },

      error: (error: unknown) => {
        this.submitting.set(false);
        this.errorMessage.set(toApiErrorMessage(error));
        this.generateCaptcha();
      }
    });
  }

  /** A validated internal `returnUrl`, otherwise the current dashboard default. */
  private postLoginPath(): string {
    return (
      sanitizeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')) ??
      DEFAULT_POST_LOGIN_PATH
    );
  }

  private normalizeInputs(): void {
    for (const name of ['phone', 'captchaAnswer'] as const) {
      const control = this.loginForm.controls[name];
      const value = normalizeDigits(control.value).trim();

      if (value !== control.value) {
        control.setValue(value);
      }
    }
  }
}
