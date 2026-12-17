import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  signal
} from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { PERMISSIONS } from '../../core/permissions/permission-names';
import { NotificationsUnreadService } from '../../features/customer/notifications/notifications-unread.service';
import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { BottomNavItem } from '../shell/bottom-nav/bottom-nav';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Customer area — design system §7.5, §10.1.
 *
 * Four destinations and no more, so the bottom nav is the primary navigation;
 * the account action in the app bar opens the account sheet. Screens render
 * content only; the shell owns the bar, the scroll region and the insets.
 */
@Component({
  selector: 'app-customer-layout',
  standalone: true,
  imports: [RouterOutlet, ShellFrame, IconButton, AccountSheet],
  templateUrl: './customer-layout.html',
  styleUrl: './customer-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CustomerLayout {
  private readonly unread = inject(NotificationsUnreadService);

  protected readonly accountOpen = signal(false);

  private readonly unreadCount = this.unread.unreadCount;

  protected readonly navItems = computed<readonly BottomNavItem[]>(() => [
    { label: 'نوبت‌ها', icon: 'calendar', route: '/customer/bookings' },
    {
      label: 'اعلان‌ها',
      icon: 'bell',
      route: '/customer/notifications',
      permission: PERMISSIONS.notificationsGetMyNotifications,
      badge: this.unreadCount
    },
    {
      label: 'پیام‌ها',
      icon: 'message',
      route: '/customer/messages',
      permission: PERMISSIONS.conversationsGetMyConversations
    },
    { label: 'حساب', icon: 'user', route: '/customer/account' }
  ]);
}
