import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { Amount } from '../../../../shared/ui/amount/amount';
import { Avatar } from '../../../../shared/ui/avatar/avatar';
import { Badge } from '../../../../shared/ui/badge/badge';
import { Button } from '../../../../shared/ui/button/button';
import { Card } from '../../../../shared/ui/card/card';
import { Chip } from '../../../../shared/ui/chip/chip';
import { Icon } from '../../../../shared/ui/icon/icon';
import { ListItem } from '../../../../shared/ui/list-item/list-item';

/**
 * Realistic screen preview (dev only) — craft skill §5.
 *
 * Not a mock: every element is a shipped primitive (`app-card`, `app-avatar`,
 * `app-badge`, `app-chip`, `app-amount`, `app-button`, `app-icon`), so the
 * composition is a genuine test of the product's visual quality at 390 px.
 * The data is sample data and never leaves this page.
 */
@Component({
  selector: 'app-design-system-sample',
  standalone: true,
  imports: [Amount, Avatar, Badge, Button, Card, Chip, Icon, ListItem],
  template: `
    <section class="ds-section">
      <header class="ds-screen-head">
        <p class="ds-screen-head__eyebrow">نوبت جدید</p>
        <h1 class="ds-screen-head__title">زمان نوبت را انتخاب کنید</h1>
        <p class="ds-screen-head__subtitle">
          سالن زیبایی نیلا · تهران، سعادت‌آباد
        </p>
      </header>

      <app-card [variant]="'raised'">
        <div class="ds-provider">
          <app-avatar size="lg" name="سالن زیبایی نیلا" />

          <div class="ds-provider__text">
            <p class="ds-provider__name">سالن زیبایی نیلا</p>
            <p class="ds-provider__meta">
              <app-icon name="map-pin" [size]="14" />
              سعادت‌آباد، بلوار دریا
            </p>
          </div>

          <app-badge tone="success" icon="check">تأییدشده</app-badge>
        </div>
      </app-card>

      <div class="ds-group">
        <h2 class="ds-group__title">جزئیات نوبت</h2>

        <app-card [grouped]="true">
          <app-list-item
            title="کوتاهی مو"
            subtitle="۴۵ دقیقه · با سارا احمدی"
            leadingIcon="sparkles"
            variant="static"
            trailing="none"
          />

          <app-list-item
            title="تاریخ"
            meta="شنبه ۱۴ آذر ۱۴۰۵"
            leadingIcon="calendar"
            variant="static"
            trailing="none"
          />

          <app-list-item
            title="ساعت"
            meta="۱۰:۳۰ به وقت سالن"
            leadingIcon="clock"
            variant="static"
            trailing="none"
          />

          <app-list-item
            title="هزینهٔ رزرو"
            meta="۲۵٬۰۰۰ تومان"
            leadingIcon="card"
            variant="static"
            trailing="none"
          />
        </app-card>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">زمان‌های آزاد</h2>

        <div class="ds-slots">
          @for (slot of slots; track slot) {
            <app-chip
              [label]="slot"
              [selected]="selectedSlot() === slot"
              (selectedChange)="selectedSlot.set(slot)"
            />
          }
        </div>
      </div>

      <div class="ds-group">
        <h2 class="ds-group__title">وضعیت رزرو</h2>

        <div class="ds-row">
          <app-badge tone="warning" icon="clock">در انتظار پرداخت</app-badge>
          <app-badge tone="info" icon="info">ظرفیت محدود</app-badge>
        </div>

        <app-card>
          <div class="ds-summary">
            <span class="ds-summary__label">مبلغ قابل پرداخت</span>
            <app-amount [amount]="25000" currency="IRT" size="title" />
          </div>
          <p class="ds-summary__note">
            هزینهٔ رزرو پلتفرم جدا از هزینهٔ نهایی سرویس است و هنگام حضور پرداخت می‌شود.
          </p>
        </app-card>
      </div>

      <div class="ds-sticky-cta">
        <app-button [block]="true" (pressed)="submitted.set(true)">
          {{ submitted() ? 'در حال انتقال به درگاه…' : 'تأیید و پرداخت ۲۵٬۰۰۰ تومان' }}
        </app-button>
      </div>
    </section>
  `,
  styleUrls: ['../gallery.css', '../sample.css'],
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DesignSystemSample {
  protected readonly slots = ['۰۹:۰۰', '۰۹:۴۵', '۱۰:۳۰', '۱۱:۱۵', '۱۲:۰۰', '۱۲:۴۵'];
  protected readonly selectedSlot = signal('۱۰:۳۰');
  protected readonly submitted = signal(false);
}
