import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Amount } from '../../../../shared/ui/amount/amount';
import { FaNumberPipe } from '../../../../shared/pipes/fa-number.pipe';
import { JalaliDatePipe } from '../../../../shared/pipes/jalali-date.pipe';

interface TypeRow {
  readonly label: string;
  readonly size: string;
  readonly lineHeight: string;
  readonly sample: string;
}

/** Typography and numerals (dev only) — design system §4, §16. */
@Component({
  selector: 'app-design-system-typography',
  standalone: true,
  imports: [Amount, FaNumberPipe, JalaliDatePipe],
  template: `
    <section class="ds-section">
      <div class="ds-group">
        <h2 class="ds-group__title">مقیاس نوشتار</h2>
        <p class="ds-group__hint">ایران یکان و استعداد در وزن‌های ۴۰۰، ۵۰۰ و ۷۰۰؛ بدون فاصلهٔ حرفی.</p>

        @for (row of scale; track row.label) {
          <div class="ds-type-row">
            <p class="ds-sample" [style.font-size]="row.size" [style.line-height]="row.lineHeight">
              {{ row.sample }}
            </p>
            <span class="ds-caption">{{ row.label }}</span>
          </div>
        }
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">وزن‌ها</h2>

        <div class="ds-stack">
          <p class="ds-sample" [style.font-weight]="400">نوبت‌های امروز را ببینید.</p>
          <p class="ds-sample" [style.font-weight]="500">نوبت‌های امروز را ببینید.</p>
          <p class="ds-sample" [style.font-weight]="700">نوبت‌های امروز را ببینید.</p>
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">عدد، تاریخ و مبلغ</h2>

        <div class="ds-stack">
          <div class="ds-type-row">
            <p class="ds-sample">{{ 1234567 | faNumber }}</p>
            <span class="ds-caption">عدد با جداکنندهٔ فارسی</span>
          </div>

          <div class="ds-type-row">
            <p class="ds-sample">{{ '2026-12-05' | jalaliDate }}</p>
            <span class="ds-caption">تاریخ شمسی</span>
          </div>

          <div class="ds-type-row">
            <p class="ds-sample">{{ '2026-12-05T09:30:00' | jalaliDate: 'dateTime' }}</p>
            <span class="ds-caption">تاریخ و ساعت</span>
          </div>

          <div class="ds-type-row">
            <app-amount [amount]="1000" currency="IRR" size="title" />
            <span class="ds-caption">ریال</span>
          </div>

          <div class="ds-type-row">
            <app-amount [amount]="120000" currency="IRT" size="title" />
            <span class="ds-caption">تومان</span>
          </div>

          <div class="ds-type-row">
            <app-amount [amount]="50000" [currency]="null" size="title" />
            <span class="ds-caption">بدون واحد</span>
          </div>
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">متن دوجهته</h2>
        <p class="ds-group__hint">
          کد پیگیری لاتین در جملهٔ فارسی جدا می‌ماند و ترتیب جمله را به هم نمی‌زند.
        </p>

        <div class="ds-padded">
          <p class="ds-sample">
            کد پیگیری A1B2C3D4 برای نوبت ۱۴ آذر ۱۴۰۵ ثبت شد.
          </p>
        </div>
      </div>
    </section>
  `,
  styleUrl: '../gallery.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystemTypography {
  protected readonly scale: readonly TypeRow[] = [
    {
      label: 'نمایش',
      size: 'var(--app-font-size-display)',
      lineHeight: 'var(--app-line-height-display)',
      sample: 'نوبت شما ثبت شد'
    },
    {
      label: 'سرصفحه',
      size: 'var(--app-font-size-headline)',
      lineHeight: 'var(--app-line-height-headline)',
      sample: 'سرویس‌های ارائه‌دهنده'
    },
    {
      label: 'عنوان',
      size: 'var(--app-font-size-title)',
      lineHeight: 'var(--app-line-height-title)',
      sample: 'زمان‌های آزاد این هفته'
    },
    {
      label: 'عنوان کوچک',
      size: 'var(--app-font-size-title-sm)',
      lineHeight: 'var(--app-line-height-title-sm)',
      sample: 'اطلاعات نوبت'
    },
    {
      label: 'متن',
      size: 'var(--app-font-size-body)',
      lineHeight: 'var(--app-line-height-body)',
      sample: 'برای تغییر زمان نوبت، پیش از موعد اطلاع دهید.'
    },
    {
      label: 'متن کوچک',
      size: 'var(--app-font-size-sm)',
      lineHeight: 'var(--app-line-height-sm)',
      sample: 'لغو نوبت تا ۲۴ ساعت پیش از زمان انجام امکان‌پذیر است.'
    },
    {
      label: 'توضیح',
      size: 'var(--app-font-size-caption)',
      lineHeight: 'var(--app-line-height-caption)',
      sample: 'آخرین به‌روزرسانی: چند لحظه پیش'
    }
  ];
}
