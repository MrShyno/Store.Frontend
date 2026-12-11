import { PERMISSIONS } from '../../core/permissions/permission-names';
import { IconName } from '../../shared/ui/icon/icon';

/**
 * The admin drawer's destinations — design system §12.1, plan §26.7 steps 13–15.
 *
 * Identical to the previous sidebar/header menu: the same Persian labels, the
 * same URLs and the same permission strings (§26.7 rule 1). The platform-fee row
 * is SuperAdmin territory on the backend: it appears only when the signed-in
 * person holds **either** of the two fee permissions, exactly as its route
 * guard allows (§11.7: the seeded `User` role has neither).
 */
export interface AdminMenuItem {
  /** Persian label, shown as the row's title. */
  readonly label: string;
  readonly icon: IconName;
  /** Absolute route, byte-identical to the router configuration. */
  readonly route: string;
  /** Prefix that keeps the row active on nested screens of the same section. */
  readonly matchPrefix: string;
  /** Permission required to see the row; absent means always visible. */
  readonly permission?: string;
  /** Any-of set: the row is visible when at least one is held. */
  readonly permissions?: readonly string[];
}

export const ADMIN_MENU: readonly AdminMenuItem[] = [
  {
    label: 'داشبورد',
    icon: 'home',
    route: '/dashboard/index',
    matchPrefix: '/dashboard/index'
  },
  {
    label: 'کاربران',
    icon: 'user',
    route: '/dashboard/users/list',
    matchPrefix: '/dashboard/users',
    permission: PERMISSIONS.usersGetAllUsers
  },
  {
    label: 'نشست‌ها',
    icon: 'clock',
    route: '/dashboard/user/sessions',
    matchPrefix: '/dashboard/user/sessions',
    permission: PERMISSIONS.userSessionGetUserSessionsByUserId
  },
  {
    label: 'کارمزد رزرو',
    icon: 'card',
    route: '/dashboard/platform-fee',
    matchPrefix: '/dashboard/platform-fee',
    permissions: [PERMISSIONS.platformBookingFeeGet, PERMISSIONS.platformBookingFeeUpdate]
  }
];
