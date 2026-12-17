import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';

import { Avatar } from '../../../../shared/ui/avatar/avatar';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Checkbox } from '../../../../shared/ui/checkbox/checkbox';
import { Chip } from '../../../../shared/ui/chip/chip';
import { IconButton } from '../../../../shared/ui/icon-button/icon-button';
import { ListItem } from '../../../../shared/ui/list-item/list-item';
import { Segmented, SegmentedOption } from '../../../../shared/ui/segmented/segmented';
import { Select, SelectOption } from '../../../../shared/ui/select/select';
import { TextField } from '../../../../shared/ui/text-field/text-field';
import { Textarea } from '../../../../shared/ui/textarea/textarea';
import { Toggle } from '../../../../shared/ui/toggle/toggle';

/** Interactive primitives (dev only) — design system §6. */
@Component({
  selector: 'app-design-system-components',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    Avatar,
    Badge,
    Button,
    Card,
    Checkbox,
    Chip,
    IconButton,
    ListItem,
    Segmented,
    Select,
    TextField,
    Textarea,
    Toggle
  ],
  template: `
    <section class="ds-section">
      <div class="ds-group">
        <h2 class="ds-group__title">دکمه‌ها</h2>

        <div class="ds-row">
          <app-button>ثبت نوبت</app-button>
          <app-button variant="secondary">انصراف</app-button>
          <app-button variant="ghost">بعداً</app-button>
          <app-button variant="danger">حذف</app-button>
        </div>

        <app-button [block]="true" iconStart="plus">افزودن سرویس</app-button>

        <div class="ds-row">
          <app-button size="sm">کوچک</app-button>
          <app-button size="sm" variant="secondary" [disabled]="true">غیرفعال</app-button>
          <app-button
            size="sm"
            [loading]="saving()"
            (pressed)="saving.set(!saving())"
          >
            {{ saving() ? 'در حال ذخیره' : 'نمایش حالت ذخیره' }}
          </app-button>
        </div>

        <div class="ds-row">
          <app-icon-button label="افزودن" icon="plus" />
          <app-icon-button label="جست‌وجو" icon="search" variant="tonal" />
          <app-icon-button label="بستن" icon="close" [disabled]="true" />
          <app-icon-button label="بارگذاری" icon="refresh" [loading]="true" />
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">فرم‌ها</h2>

        <app-text-field [control]="name" label="نام و نام خانوادگی" hint="همان‌طور که در حساب ثبت شده است." />

        <app-text-field
          [control]="phone"
          label="شمارهٔ موبایل"
          kind="tel"
          dir="ltr"
          iconStart="phone"
          placeholder="09120000000"
          [maxlength]="11"
        />

        <app-text-field [control]="password" label="رمز عبور" kind="password" />

        <app-text-field
          [control]="slug"
          label="شناسهٔ عمومی"
          dir="ltr"
          hint="فقط حروف لاتین کوچک، رقم و خط تیره."
        />

        <app-text-field
          [control]="invalid"
          label="شمارهٔ موبایل"
          kind="tel"
          dir="ltr"
          error="شمارهٔ موبایل باید با ۰۹ شروع شود و ۱۱ رقم باشد."
        />

        <app-textarea
          [control]="note"
          label="توضیحات"
          hint="اگر نیاز به هماهنگی بیشتری دارید بنویسید."
        />

        <app-select [control]="interval" label="فاصلهٔ زمانی نوبت‌ها" [options]="intervals" />

        <div class="ds-stack">
          <app-checkbox
            label="یادآوری نوبت را دریافت می‌کنم"
            [checked]="notify()"
            (checkedChange)="notify.set($event)"
          />

          <app-toggle
            label="تأیید دستی نوبت‌ها"
            [checked]="manual()"
            (checkedChange)="manual.set($event)"
          />

          <app-checkbox label="گزینهٔ ناموجود" [disabled]="true" />
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">کارت و فهرست</h2>

        <app-card [grouped]="true">
          <app-list-item
            title="سارا احمدی"
            subtitle="۰۹۱۲۱۲۳۴۵۶۷"
            meta="۱۴ آذر"
            [badge]="'تأییدشده'"
            badgeTone="success"
            trailing="badge"
          />

          <app-list-item
            title="کوتاه کردن مو"
            subtitle="۴۵ دقیقه"
            trailing="none"
          />

          <app-list-item
            title="زمان‌های آزاد"
            leadingIcon="clock"
            [variant]="'static'"
            trailing="none"
          />
        </app-card>

        <app-list-item
          [standalone]="true"
          title="حذف نوبت"
          [destructive]="true"
          [variant]="'static'"
          trailing="none"
        />

        <app-list-item
          [standalone]="true"
          title="نوبت‌های پیش‌رو"
          subtitle="۴ نوبت در این هفته"
          leadingIcon="calendar"
        />
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">نشان و برچسب</h2>

        <div class="ds-row">
          <app-badge tone="neutral">پیش‌نویس</app-badge>
          <app-badge tone="success" icon="check">تأییدشده</app-badge>
          <app-badge tone="warning" icon="clock">در انتظار</app-badge>
          <app-badge tone="danger" icon="close">لغو‌شده</app-badge>
          <app-badge tone="info" icon="info">اطلاع</app-badge>
        </div>

        <div class="ds-row">
          <app-chip label="همه" [selected]="true" />
          <app-chip label="امروز" />
          <app-chip label="این هفته" />
          <app-chip label="حذف‌شده‌ها" variant="input" [removable]="true" />
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">کنترل بخش‌بندی</h2>

        <app-segmented
          [options]="filters"
          [value]="filter()"
          (valueChange)="filter.set($event)"
          label="بازهٔ زمانی"
        />
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">آواتار</h2>

        <div class="ds-row">
          <app-avatar size="sm" name="سارا احمدی" />
          <app-avatar size="md" name="علی رضایی" />
          <app-avatar size="lg" name="کاربر" />
          <app-avatar size="md" />
        </div>
      </div>
    </section>
  `,
  styleUrl: '../gallery.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystemComponents {
  protected readonly saving = signal(false);
  protected readonly notify = signal(true);
  protected readonly manual = signal(false);
  protected readonly filter = signal<string | null>('today');

  protected readonly name = new FormControl('', { nonNullable: true });
  protected readonly phone = new FormControl('', { nonNullable: true });
  protected readonly password = new FormControl('', { nonNullable: true });
  protected readonly slug = new FormControl('', { nonNullable: true });
  protected readonly invalid = new FormControl('0912', { nonNullable: true });
  protected readonly note = new FormControl('', { nonNullable: true });
  protected readonly interval = new FormControl('30', { nonNullable: true });

  protected readonly intervals: readonly SelectOption[] = [
    { value: '15', label: '۱۵ دقیقه' },
    { value: '30', label: '۳۰ دقیقه' },
    { value: '45', label: '۴۵ دقیقه' },
    { value: '60', label: '۶۰ دقیقه' }
  ];

  protected readonly filters: readonly SegmentedOption[] = [
    { value: 'today', label: 'امروز' },
    { value: 'week', label: 'این هفته' },
    { value: 'all', label: 'همه' }
  ];
}
