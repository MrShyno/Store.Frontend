import { ChangeDetectionStrategy, Component } from '@angular/core';

import { Icon, IconName } from '../../shared/ui/icon/icon';

interface LandingFeature {
  readonly icon: IconName;
  readonly title: string;
  readonly text: string;
}

/**
 * Section 3 — editorial how-it-works strip + implemented capabilities on a
 * pure white canvas. Hairline-separated columns and rows only: no boxed cards,
 * no icon circles, no oversized background numerals.
 */
@Component({
  selector: 'app-landing-features',
  standalone: true,
  imports: [Icon],
  templateUrl: './landing-features.html',
  styleUrl: './landing-features.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingFeatures {
  protected readonly steps = [
    {
      number: '۱',
      title: 'نشانی اختصاصی‌ت رو بساز',
      text: 'ثبت‌نام می‌کنی و صفحهٔ نوبت‌دهی‌ت رو با یه نشانی اختصاصی راه می‌ندازی.'
    },
    {
      number: '۲',
      title: 'سرویس‌ها و برنامهٔ کاریت رو بچین',
      text: 'خدمات، مدت و بازهٔ قیمت رو وارد می‌کنی و بازه‌های کاری و روزهای تعطیل رو مشخص می‌کنی.'
    },
    {
      number: '۳',
      title: 'لینکت رو با مشتری‌ها به اشتراک بذار',
      text: 'مشتری‌هات از لینک، خدمت و زمان خالی رو انتخاب می‌کنن و نوبت ثبت می‌شه.'
    }
  ] as const;

  protected readonly features: readonly LandingFeature[] = [
    {
      icon: 'link',
      title: 'لینک نوبت‌دهی اختصاصی',
      text: 'یه نشانی اختصاصی داری که مشتری‌هات از طریقش خدمات و زمان‌های خالی رو می‌بینن و نوبت می‌گیرن؛ فعال یا غیرفعالش هم دست خودته.'
    },
    {
      icon: 'calendar',
      title: 'برنامه کاری انعطاف‌پذیر',
      text: 'چند بازهٔ کاری تعریف می‌کنی و برای تعطیلی‌ها و ساعات ویژه استثنا می‌ذاری.'
    },
    {
      icon: 'shield',
      title: 'جلوگیری از تداخل نوبت‌ها',
      text: 'زمانی که رزرو می‌شه دیگه به مشتری بعدی نشون داده نمی‌شه تا نوبت تکراری پیش نیاد.'
    },
    {
      icon: 'layers',
      title: 'مدیریت شفاف نوبت‌ها و تاریخچه تغییرات',
      text: 'وضعیت هر نوبت رو می‌بینی، در صورت نیاز تأیید، لغو یا جابه‌جا می‌کنی و تاریخچهٔ تغییرات رو دنبال می‌کنی.'
    },
    {
      icon: 'message',
      title: 'گفت‌وگوی مستقیم با مشتری و ارسال تصویر',
      text: 'داخل برنامه با مشتری گفت‌وگو می‌کنی و در صورت نیاز تصویر هم می‌فرستی.'
    },
    {
      icon: 'bell',
      title: 'اعلان‌های درون‌برنامه‌ای',
      text: 'نوبت جدید، پیام تازه و تغییرات مهم رو داخل برنامه می‌بینی.'
    }
  ];
}
