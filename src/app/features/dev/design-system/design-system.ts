import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { BottomNavItem } from '../../../layouts/shell/bottom-nav/bottom-nav';
import { ShellFrame } from '../../../layouts/shell/shell-frame/shell-frame';

/**
 * Design-system gallery shell (dev only).
 *
 * Uses the real shell — app bar, bottom nav, safe areas — so what is inspected
 * here is the production chrome, not a mock. The tabs are child routes so the
 * active state is the real one, and «نمونه صفحه» composes a realistic booking
 * screen from those same primitives.
 */
@Component({
  selector: 'app-design-system',
  standalone: true,
  imports: [ShellFrame, RouterOutlet],
  templateUrl: './design-system.html',
  styleUrl: './design-system.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystem {
  /** Five short tabs: a gallery stress-tests the nav's narrowest case. */
  protected readonly navItems: readonly BottomNavItem[] = [
    { label: 'نمونه', icon: 'sparkles', route: '/dev/design-system/sample' },
    { label: 'رنگ‌ها', icon: 'palette', route: '/dev/design-system/colors' },
    { label: 'فونت', icon: 'type', route: '/dev/design-system/typography' },
    { label: 'اجزا', icon: 'grid', route: '/dev/design-system/components' },
    { label: 'وضعیت', icon: 'layers', route: '/dev/design-system/states' }
  ];
}
