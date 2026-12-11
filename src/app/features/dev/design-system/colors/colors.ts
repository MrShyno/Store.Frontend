import { ChangeDetectionStrategy, Component } from '@angular/core';

interface Swatch {
  readonly label: string;
  readonly token: string;
  readonly value: string;
}

function swatch(label: string, token: string): Swatch {
  return { label, token, value: `var(${token})` };
}

/** Colour gallery (dev only) — design system §3. */
@Component({
  selector: 'app-design-system-colors',
  standalone: true,
  template: `
    <section class="ds-section">
      <div class="ds-group">
        <h2 class="ds-group__title">سطح‌ها</h2>
        <p class="ds-group__hint">
          بوم صفحه خاکستری روشن است و کارت‌ها و شیت‌ها سفید خالص روی آن می‌نشینند؛ جدایی از
          کنتراست سطح و خط مویی می‌آید، نه از کادر خاکستری.
        </p>

        <div class="ds-swatches">
          @for (item of surfaces; track item.token) {
            <div class="ds-swatch">
              <span class="ds-swatch__chip" [style.background-color]="item.value"></span>
              <p class="ds-swatch__name">{{ item.label }}</p>
              <p class="ds-swatch__token" dir="ltr">{{ item.token }}</p>
            </div>
          }
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">برند و تأکید</h2>
        <p class="ds-group__hint">
          دکمهٔ اصلی زغالی است و لینک و تب فعال آبی؛ هیچ‌کدام جای دیگری را نمی‌گیرند.
        </p>

        <div class="ds-swatches">
          @for (item of brand; track item.token) {
            <div class="ds-swatch">
              <span class="ds-swatch__chip" [style.background-color]="item.value"></span>
              <p class="ds-swatch__name">{{ item.label }}</p>
              <p class="ds-swatch__token" dir="ltr">{{ item.token }}</p>
            </div>
          }
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">وضعیت‌ها</h2>
        <p class="ds-group__hint">
          متن روی سطح ملایم با رنگ جوهر همان وضعیت نوشته می‌شود؛ رنگ هرگز تنها نشانه نیست.
        </p>

        <div class="ds-swatches">
          @for (item of statuses; track item.token) {
            <div class="ds-swatch">
              <span class="ds-swatch__chip" [style.background-color]="item.value"></span>
              <p class="ds-swatch__name">{{ item.label }}</p>
              <p class="ds-swatch__token" dir="ltr">{{ item.token }}</p>
            </div>
          }
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">متن و خط</h2>

        <div class="ds-swatches">
          @for (item of text; track item.token) {
            <div class="ds-swatch">
              <span class="ds-swatch__chip" [style.background-color]="item.value"></span>
              <p class="ds-swatch__name">{{ item.label }}</p>
              <p class="ds-swatch__token" dir="ltr">{{ item.token }}</p>
            </div>
          }
        </div>
      </div>
    </section>
  `,
  styleUrl: '../gallery.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystemColors {
  protected readonly surfaces: readonly Swatch[] = [
    swatch('بوم صفحه', '--app-color-bg'),
    swatch('بوم گروه‌بندی‌شده', '--app-color-bg-grouped'),
    swatch('سطح کارت و ردیف', '--app-color-surface'),
    swatch('حفرهٔ تورفته', '--app-color-surface-sunken'),
    swatch('پردهٔ لایه‌ها', '--app-color-overlay'),
    swatch('شیشهٔ نوارها', '--app-color-frost')
  ];

  protected readonly brand: readonly Swatch[] = [
    swatch('اصلی', '--app-color-primary'),
    swatch('اصلی فشرده', '--app-color-primary-pressed'),
    swatch('اصلی ملایم', '--app-color-primary-soft'),
    swatch('تأکید', '--app-color-accent'),
    swatch('تأکید فشرده', '--app-color-accent-pressed'),
    swatch('تأکید ملایم', '--app-color-accent-soft')
  ];

  protected readonly statuses: readonly Swatch[] = [
    swatch('موفق', '--app-color-success'),
    swatch('موفق ملایم', '--app-color-success-soft'),
    swatch('هشدار', '--app-color-warning'),
    swatch('هشدار ملایم', '--app-color-warning-soft'),
    swatch('خطر', '--app-color-danger'),
    swatch('خطر ملایم', '--app-color-danger-soft'),
    swatch('اطلاع', '--app-color-info'),
    swatch('اطلاع ملایم', '--app-color-info-soft')
  ];

  protected readonly text: readonly Swatch[] = [
    swatch('متن اصلی', '--app-color-text'),
    swatch('متن کم‌رنگ', '--app-color-text-muted'),
    swatch('متن غیرفعال', '--app-color-text-disabled'),
    swatch('مرز کنترل', '--app-color-border-control')
  ];
}
