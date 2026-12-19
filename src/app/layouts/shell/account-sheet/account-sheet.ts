import { ChangeDetectionStrategy, Component, computed, effect, inject, input, model } from '@angular/core';
import { Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';

import { AreaAccessService } from '../../../core/auth/area-access.service';
import { AppArea } from '../../../core/auth/area-access.models';
import { ADMIN_HOME_PATH, PROVIDER_ONBOARDING_PATH } from '../../../core/auth/area-paths';
import { AuthenticateService } from '../../../core/auth/auth-session.service';
import { APP_IDENTITY } from '../../../core/config/app-identity';
import { PERMISSIONS } from '../../../core/permissions/permission-names';
import { toPersianDigits } from '../../../shared/i18n/digits';
import { EMPTY_LABEL } from '../../../shared/i18n/labels';
import { Avatar } from '../../../shared/ui/avatar/avatar';
import { Button } from '../../../shared/ui/button/button';
import { IconName } from '../../../shared/ui/icon/icon';
import { ListItem } from '../../../shared/ui/list-item/list-item';
import { Sheet } from '../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../shared/ui/skeleton/skeleton';

type AccountRowAction = 'switch' | 'onboarding' | 'admin';

interface AccountRow {
  readonly label: string;
  readonly icon: IconName;
  readonly action: AccountRowAction;
}

/**
 * Account sheet — design system §10.1, §18.2.
 *
 * The only place the customer↔provider switch lives. Its visibility comes from
 * the probe alone: a provider sees the switch, a customer-only account sees
 * «ارائه‌دهنده شوید», an unresolved probe shows one skeleton row, and a failed
 * probe a compact retry line — the rest of the sheet (identity, logout) always
 * works. Logout keeps the existing session semantics.
 */
@Component({
  selector: 'app-account-sheet',
  standalone: true,
  imports: [Sheet, ListItem, Skeleton, Button, Avatar],
  templateUrl: './account-sheet.html',
  styleUrl: './account-sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AccountSheet {
  readonly open = model(false);
  readonly area = input<AppArea>('customer');

  private readonly auth = inject(AuthenticateService);
  private readonly access = inject(AreaAccessService);
  private readonly router = inject(Router);

  private readonly user = toSignal(this.auth.currentUser$, {
    initialValue: this.auth.getCurrentUser()
  });

  protected readonly state = this.access.providerProfileState;
  protected readonly sheetTitle = `حساب من در ${APP_IDENTITY.displayName}`;

  constructor() {
    // Opening the sheet on a customer screen starts the one-per-session probe
    // when no guard or provider page has resolved it yet.
    effect(() => {
      if (this.open() && this.state() === 'unknown') {
        this.access.ensureLoaded().subscribe();
      }
    });
  }

  protected readonly displayName = computed(() => {
    const user = this.user();
    const name = [user?.firstName, user?.lastName].filter(Boolean).join(' ').trim();

    return name || EMPTY_LABEL;
  });

  protected readonly phone = computed(() => {
    const phone = this.user()?.phone;

    return phone ? toPersianDigits(phone) : '';
  });

  protected readonly switchRow = computed<AccountRow | null>(() => {
    const state = this.state();

    if (state === 'provider') {
      return {
        label: this.area() === 'provider' ? 'رفتن به بخش خریدار' : 'رفتن به بخش ارائه‌دهنده',
        icon: 'store',
        action: 'switch'
      };
    }

    if (state === 'customer-only' && this.area() === 'customer') {
      return { label: 'ارائه‌دهنده شوید', icon: 'briefcase', action: 'onboarding' };
    }

    return null;
  });

  /**
   * Admin panel entry: a SuperAdmin role or an admin permission reaches
   * `/dashboard/index` after login lands in the customer area (plan §36.21).
   */
  private readonly isAdmin = computed(() => {
    const user = this.user();
    const isSuperAdmin = user?.roles?.some((role) => role.name === 'SuperAdmin') ?? false;

    return (
      isSuperAdmin ||
      this.auth.hasAnyPermission([
        PERMISSIONS.usersGetAllUsers,
        PERMISSIONS.platformBookingFeeGet
      ])
    );
  });

  protected readonly adminRow = computed<AccountRow | null>(() =>
    this.isAdmin()
      ? { label: 'پنل مدیریت', icon: 'monitor', action: 'admin' }
      : null
  );

  protected activateRow(row: AccountRow): void {
    this.open.set(false);

    if (row.action === 'onboarding') {
      void this.router.navigateByUrl(PROVIDER_ONBOARDING_PATH);
      return;
    }

    if (row.action === 'admin') {
      void this.router.navigateByUrl(ADMIN_HOME_PATH);
      return;
    }

    void this.access.switchTo(this.area() === 'provider' ? 'customer' : 'provider');
  }

  protected retry(): void {
    this.access.ensureLoaded(true).subscribe();
  }

  /** Same semantics as the admin layout: local state and the server session end. */
  protected logoutAndRedirect(): void {
    this.open.set(false);

    this.auth.logout().subscribe({
      next: () => void this.router.navigate(['/auth/login']),
      error: () => void this.router.navigate(['/auth/login'])
    });
  }
}
