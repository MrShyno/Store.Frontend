import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { IconButton } from '../../shared/ui/icon-button/icon-button';
import { AccountSheet } from '../shell/account-sheet/account-sheet';
import { BottomNavItem } from '../shell/bottom-nav/bottom-nav';
import { ShellFrame } from '../shell/shell-frame/shell-frame';

/**
 * Provider area — design system §7.5, §10.1.
 *
 * Profile is an app-bar destination here, not a tab (§7.5), so the four tabs
 * are bookings, services, schedule and messages. The account sheet mirrors the
 * customer one with «رفتن به بخش خریدار».
 */
@Component({
  selector: 'app-provider-layout',
  standalone: true,
  imports: [RouterOutlet, ShellFrame, IconButton, AccountSheet],
  templateUrl: './provider-layout.html',
  styleUrl: './provider-layout.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ProviderLayout {
  protected readonly accountOpen = signal(false);

  protected readonly navItems: readonly BottomNavItem[] = [
    { label: 'نوبت‌ها', icon: 'calendar', route: '/provider/bookings' },
    { label: 'سرویس‌ها', icon: 'grid', route: '/provider/services' },
    { label: 'برنامه', icon: 'clock', route: '/provider/schedule' },
    { label: 'پیام‌ها', icon: 'message', route: '/provider/messages' }
  ];
}
