import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  signal
} from '@angular/core';
import { Router } from '@angular/router';

import { ApiResponse } from '../../../../core/api/api-response';
import { errorStatus, toApiErrorMessage } from '../../../../core/api/api-error';
import { AuthenticateService } from '../../../../core/auth/auth-session.service';
import { toPersianDigits } from '../../../../shared/i18n/digits';
import { EMPTY_LABEL } from '../../../../shared/i18n/labels';
import { formatInstantForViewer } from '../../../../shared/utils/timezone';
import { Card } from '../../../../shared/ui/card/card';
import { Dialog } from '../../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { ListItem } from '../../../../shared/ui/list-item/list-item';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';
import { UserService } from '../../users/user.service';

/**
 * One row of `admin/UserSessions/GetUserSessionsByUserId` — plan §26.7 step 15.
 *
 * The wire shape is `UserSessionResponseDTO` (`id`, `userAgent`, `refreshToken`,
 * `location`, `loginDate`); every field is nullable on the backend except the
 * token, so the UI treats the device and the IP as optional.
 */
export interface UserSession {
  readonly id: number;
  readonly userAgent: string | null;
  readonly refreshToken: string;
  readonly location: string | null;
  readonly loginDate: string | null;
}

interface SessionRow {
  readonly session: UserSession;
  /** Persian device description, or a neutral fallback. */
  readonly device: string;
  /** IP / origin as returned, Persian digits. */
  readonly origin: string;
  readonly loggedIn: string;
}

const BROWSERS: readonly { readonly match: RegExp; readonly label: string }[] = [
  { match: /edg\//i, label: 'مایکروسافت اج' },
  { match: /opr\/|opera/i, label: 'اپرا' },
  { match: /chrome|crios/i, label: 'کروم' },
  { match: /firefox|fxios/i, label: 'فایرفاکس' },
  { match: /safari/i, label: 'سافاری' }
];

const SYSTEMS: readonly { readonly match: RegExp; readonly label: string }[] = [
  { match: /windows/i, label: 'ویندوز' },
  { match: /android/i, label: 'اندروید' },
  { match: /iphone|ipad|ios/i, label: 'آی‌اواس' },
  { match: /mac os|macintosh/i, label: 'مک' },
  { match: /linux/i, label: 'لینوکس' }
];

/**
 * Admin user sessions — design system §12.3, plan §26.7 step 15.
 *
 * The desktop table is gone. Rows are grouped `app-list-item`s: device
 * description, origin address, Jalali sign-in time. The revoke action is the
 * plan's confirmation flow — row → `app-sheet` action → destructive
 * `app-dialog` with the §17.4 copy — never a native confirm dialog.
 *
 * The endpoint keeps its contract: `PERMISSIONS.userSessionGetUserSessionsByUserId`
 * for the list and `UserService.revokeSession(refreshToken)` for the revoke. A
 * user with no active sessions answers `404` by design
 * (`GetUserSessionsByUserIdHandler`), so a `404` renders the empty state rather
 * than an error.
 */
@Component({
  selector: 'app-user-session-list',
  standalone: true,
  imports: [
    Card,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    ListItem,
    Sheet,
    Skeleton
  ],
  templateUrl: './user-session-list.html',
  styleUrl: './user-session-list.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class UserSessionList implements OnInit {
  private readonly auth = inject(AuthenticateService);
  private readonly userService = inject(UserService);
  private readonly snackbar = inject(SnackbarService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly sessions = signal<readonly UserSession[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly forbidden = signal(false);

  protected readonly actionsOpen = signal(false);
  protected readonly selected = signal<UserSession | null>(null);
  protected readonly confirmOpen = signal(false);
  protected readonly revoking = signal(false);

  /** `null` until the session's own user id is known. */
  private readonly userId = signal<number | null>(null);

  protected readonly rows = computed<readonly SessionRow[]>(() =>
    this.sessions().map((session) => ({
      session,
      device: describeDevice(session.userAgent),
      origin: session.location ? toPersianDigits(session.location) : EMPTY_LABEL,
      loggedIn: formatInstantForViewer(session.loginDate, 'dateTime') ?? EMPTY_LABEL
    }))
  );

  protected readonly isEmpty = computed(
    () => !this.loading() && !this.error() && !this.forbidden() && this.sessions().length === 0
  );

  protected readonly selectedDevice = computed(() => {
    const session = this.selected();

    return session ? describeDevice(session.userAgent) : '';
  });

  constructor() {
    this.destroyRef.onDestroy(() => this.closeActions());
  }

  ngOnInit(): void {
    const id = this.auth.getCurrentUser()?.id ?? null;

    if (!id) {
      this.loading.set(false);
      this.error.set('اطلاعات کاربر جاری در دسترس نیست؛ دوباره وارد شوید.');
      return;
    }

    this.userId.set(id);
    this.load();
  }

  protected load(): void {
    const userId = this.userId();

    if (!userId) {
      return;
    }

    this.loading.set(true);
    this.error.set(null);
    this.forbidden.set(false);

    this.userService.getUserSessionsByUserId(userId).subscribe({
      next: (response: ApiResponse<UserSession[]>) => {
        this.loading.set(false);

        if (response?.isSuccess === false) {
          this.sessions.set([]);
          return;
        }

        this.sessions.set(response.data ?? []);
      },
      error: (error: unknown) => {
        this.loading.set(false);

        const status = errorStatus(error);

        // The backend answers 404 when the user simply has no active session.
        if (status === 404) {
          this.sessions.set([]);
          return;
        }

        if (status === 403) {
          this.sessions.set([]);
          this.forbidden.set(true);
          return;
        }

        this.sessions.set([]);
        this.error.set(toApiErrorMessage(error));
      }
    });
  }

  protected openActions(session: UserSession): void {
    this.selected.set(session);
    this.actionsOpen.set(true);
  }

  protected closeActions(): void {
    this.actionsOpen.set(false);
    this.selected.set(null);
  }

  /** The sheet closes first so two overlays never fight over focus. */
  protected askRevoke(): void {
    this.actionsOpen.set(false);
    this.confirmOpen.set(true);
  }

  protected cancelRevoke(): void {
    this.selected.set(null);
  }

  protected confirmRevoke(): void {
    const session = this.selected();

    if (!session || this.revoking()) {
      return;
    }

    this.revoking.set(true);

    this.userService.revokeSession(session.refreshToken).subscribe({
      next: (response: ApiResponse<unknown>) => {
        this.revoking.set(false);
        this.selected.set(null);

        if (response?.isSuccess === false) {
          this.snackbar.show('پایان دادن به نشست انجام نشد.', { tone: 'error' });
          return;
        }

        this.snackbar.show('نشست پایان یافت.', { tone: 'success' });
        this.load();
      },
      error: (error: unknown) => {
        this.revoking.set(false);
        this.selected.set(null);
        this.snackbar.show(toApiErrorMessage(error), { tone: 'error' });
      }
    });
  }

  protected goHome(): void {
    void this.router.navigate(['/dashboard/index']);
  }
}

/** Persian, human device description derived from the stored user agent. */
export function describeDevice(userAgent: string | null | undefined): string {
  if (!userAgent) {
    return 'دستگاه ناشناس';
  }

  const browser = BROWSERS.find((entry) => entry.match.test(userAgent))?.label;
  const system = SYSTEMS.find((entry) => entry.match.test(userAgent))?.label;

  if (browser && system) {
    return `${browser} · ${system}`;
  }

  return browser ?? system ?? 'مرورگر ناشناس';
}
