import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';

import { Button } from '../../../../shared/ui/button/button';
import { Chip } from '../../../../shared/ui/chip/chip';
import { Dialog } from '../../../../shared/ui/dialog/dialog';
import { EmptyState } from '../../../../shared/ui/empty-state/empty-state';
import { ErrorState } from '../../../../shared/ui/error-state/error-state';
import { ForbiddenState } from '../../../../shared/ui/forbidden-state/forbidden-state';
import { ListItem } from '../../../../shared/ui/list-item/list-item';
import { Sheet } from '../../../../shared/ui/sheet/sheet';
import { Skeleton } from '../../../../shared/ui/skeleton/skeleton';
import { SnackbarService } from '../../../../shared/ui/snackbar/snackbar.service';

/** Overlays and page states (dev only) — design system §8. */
@Component({
  selector: 'app-design-system-states',
  standalone: true,
  imports: [
    Button,
    Chip,
    Dialog,
    EmptyState,
    ErrorState,
    ForbiddenState,
    ListItem,
    Sheet,
    Skeleton
  ],
  template: `
    <section class="ds-section">
      <div class="ds-group">
        <h2 class="ds-group__title">لایه‌ها</h2>
        <p class="ds-group__hint">
          شیت و پنجره صفحه را قفل می‌کنند، تمرکز را نگه می‌دارند و با Escape بسته می‌شوند.
        </p>

        <div class="ds-row">
          <app-button variant="secondary" size="sm" (pressed)="sheetOpen.set(true)">
            شیت
          </app-button>
          <app-button variant="secondary" size="sm" (pressed)="dialogOpen.set(true)">
            پنجرهٔ تأیید
          </app-button>
          <app-button variant="danger" size="sm" (pressed)="destructiveOpen.set(true)">
            حذف با تأیید
          </app-button>
        </div>

        <div class="ds-row">
          <app-button variant="ghost" size="sm" (pressed)="snackbar.show('تغییرات ذخیره شد.')">
            پیام ساده
          </app-button>
          <app-button
            variant="ghost"
            size="sm"
            (pressed)="snackbar.show('نوبت تأیید شد.', { tone: 'success' })"
          >
            پیام موفق
          </app-button>
          <app-button
            variant="ghost"
            size="sm"
            (pressed)="snackbar.show('خطایی رخ داد؛ دوباره تلاش کنید.', { tone: 'error' })"
          >
            پیام خطا
          </app-button>
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">بارگذاری</h2>

        <div class="ds-stack">
          <app-skeleton variant="row" [rows]="3" />
          <app-skeleton variant="card" />
          <app-skeleton variant="chart" />
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">تهی</h2>

        <app-empty-state
          variant="first-use"
          description="با ثبت اولین سرویس، نوبت‌گیری برای مشتری‌ها ممکن می‌شود."
          actionLabel="افزودن سرویس"
        />

        <app-empty-state
          variant="no-results"
          description="فیلترهای فعال را حذف کنید تا همهٔ نوبت‌ها دیده شوند."
          actionLabel="حذف فیلترها"
        >
          <app-chip label="امروز" [selected]="true" />
          <app-chip label="تأییدشده" [selected]="true" />
        </app-empty-state>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">خطا و دسترسی</h2>

        <app-error-state
          description="اتصال اینترنت برقرار نیست. اتصال را بررسی کنید و دوباره تلاش کنید."
          [retrying]="retrying()"
          (retry)="retry()"
        />

        <app-forbidden-state actionLabel="بازگشت به نوبت‌ها" />
      </div>
    </section>

    <app-sheet [open]="sheetOpen()" (openChange)="sheetOpen.set($event)" title="فیلتر نوبت‌ها">
      <app-list-item title="امروز" [selected]="true" />
      <app-list-item title="این هفته" />
      <app-list-item title="همهٔ نوبت‌ها" />

      <app-button sheetActions variant="primary" [block]="true" (pressed)="sheetOpen.set(false)">
        اعمال فیلترها
      </app-button>
      <app-button sheetActions variant="ghost" [block]="true" (pressed)="sheetOpen.set(false)">
        حذف فیلترها
      </app-button>
    </app-sheet>

    <app-dialog
      [open]="dialogOpen()"
      (openChange)="dialogOpen.set($event)"
      title="تأیید نوبت"
      message="با تأیید این نوبت، زمان برای مشتری قطعی می‌شود."
      confirmLabel="تأیید نوبت"
      (confirmed)="dialogOpen.set(false)"
      (cancelled)="dialogOpen.set(false)"
    />

    <app-dialog
      [open]="destructiveOpen()"
      (openChange)="destructiveOpen.set($event)"
      title="حذف سرویس"
      message="این کار قابل بازگشت نیست و نوبت‌های آیندهٔ آن سرویس لغو می‌شوند."
      variant="destructive"
      confirmLabel="حذف"
      (confirmed)="destructiveOpen.set(false)"
      (cancelled)="destructiveOpen.set(false)"
    />
  `,
  styleUrl: '../gallery.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystemStates {
  protected readonly snackbar = inject(SnackbarService);

  protected readonly sheetOpen = signal(false);
  protected readonly dialogOpen = signal(false);
  protected readonly destructiveOpen = signal(false);
  protected readonly retrying = signal(false);

  protected retry(): void {
    this.retrying.set(true);

    setTimeout(() => this.retrying.set(false), 1200);
  }
}
