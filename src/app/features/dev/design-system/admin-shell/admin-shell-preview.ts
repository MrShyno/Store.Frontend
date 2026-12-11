import { ChangeDetectionStrategy, Component } from '@angular/core';

/**
 * Dev-only harness for the admin shell — plan §31.3 step 13 verification.
 *
 * `/dashboard/**` is behind `authenticateGuard`, so the shell cannot be opened
 * at 320/360/390/430 px without a live session. This host renders the real
 * `AdminLayout` (app bar, scroll region, drawer) on an unguarded dev route; the
 * route lives in `design-system.routes.ts`, which a production build replaces
 * with an empty module, so none of this reaches a shipped bundle.
 */
@Component({
  selector: 'app-admin-shell-preview',
  standalone: true,
  styleUrl: './admin-shell-preview.css',
  template: `
    <p class="admin-preview__note">
      پیش‌نمایش پوستهٔ مدیریت. منوی کنار صفحه را باز کنید تا مقصدهای فعلی را ببینید.
    </p>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class AdminShellPreview {}
