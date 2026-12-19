import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { APP_IDENTITY } from '../../core/config/app-identity';
import { Icon } from '../../shared/ui/icon/icon';

export interface LandingFaqItem {
  readonly id: string;
  readonly question: string;
  readonly answer: string;
}

/**
 * Honest FAQ copy: only implemented capabilities are described. The tone is
 * the same warm «تو» voice as the rest of the landing page.
 */
export const LANDING_FAQ_ITEMS: readonly LandingFaqItem[] = [
  {
    id: 'audience',
    question: `${APP_IDENTITY.displayName} برای چه کسایی مناسبه؟`,
    answer:
      'برای ارائه‌دهنده‌های خدمات مثل آرایشگرها، سالن‌های زیبایی و هر کسی که نوبت‌دهی وقتی داره. مشتری‌های تو هم بدون نیاز به ورود، صفحهٔ نوبت‌دهی‌ت رو می‌بینن و زمان‌های خالی رو انتخاب می‌کنن.'
  },
  {
    id: 'customer-booking',
    question: 'مشتری‌ها چطور بدون ورود اولیه نوبت می‌گیرن؟',
    answer:
      'لینک صفحهٔ تو رو باز می‌کنن، خدمت و زمان خالی رو انتخاب می‌کنن و موقع ثبت نوبت وارد حساب کاربری‌شون می‌شن. اگه حساب نداشته باشن، در همون مرحله می‌تونن بسازن و بعد از ورود به همون نوبت برگردن.'
  },
  {
    id: 'platform-fee',
    question: 'پرداخت هزینهٔ رزرو پلتفرم چطوریه؟',
    answer:
      'هزینهٔ ثابت رزرو پلتفرم آنلاین و از طریق درگاه پرداخت انجام می‌شه. قیمتی که برای هر خدمت می‌بینی بازهٔ قیمت اعلام‌شدهٔ ارائه‌دهنده‌ست؛ هزینهٔ نهایی خدمت رو هم بعد از انجام کار مستقیم به ارائه‌دهنده می‌دی.'
  },
  {
    id: 'services-schedule',
    question: 'می‌تونم خدمات و ساعات کارم رو تغییر بدم یا روز خاصی رو تعطیل کنم؟',
    answer:
      'بله. خدمات، مدت و قیمت‌ها رو مدیریت می‌کنی، بازه‌های کاری هفتگی رو تنظیم می‌کنی و برای تعطیلی‌ها یا ساعات ویژه استثنا ثبت می‌کنی.'
  },
  {
    id: 'getting-started',
    question: 'برای شروع باید چی کار کنم؟',
    answer:
      'روی «شروع کن» بزن، حساب بساز و پروفایل ارائه‌دهندگی‌ت رو کامل کن. بعد خدمات و برنامهٔ کارت رو وارد کن و لینکت رو با مشتری‌ها به اشتراک بذار.'
  }
];

/**
 * FAQ accordion — design-system accessibility baseline, plan §36.22.
 *
 * Native buttons carry `aria-expanded`/`aria-controls`; the panel is a labelled
 * region. The open state animates with `grid-template-rows` (0fr → 1fr) and a
 * rotating chevron; reduced motion makes both instant. Arrow/Home/End keys
 * move focus between the question buttons.
 */
@Component({
  selector: 'app-landing-faq',
  standalone: true,
  imports: [Icon],
  templateUrl: './landing-faq.html',
  styleUrl: './landing-faq.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LandingFaq {
  protected readonly items = LANDING_FAQ_ITEMS;
  protected readonly openIndex = signal<number | null>(0);

  protected triggerId(index: number): string {
    return `landing-faq-trigger-${index}`;
  }

  protected panelId(index: number): string {
    return `landing-faq-panel-${index}`;
  }

  protected isOpen(index: number): boolean {
    return this.openIndex() === index;
  }

  protected toggle(index: number): void {
    this.openIndex.update((current) => (current === index ? null : index));
  }

  protected onKeydown(event: KeyboardEvent): void {
    const handledKeys = ['ArrowDown', 'ArrowUp', 'Home', 'End'];

    if (!handledKeys.includes(event.key)) {
      return;
    }

    const container = event.currentTarget as HTMLElement | null;

    if (!container) {
      return;
    }

    const triggers = Array.from(
      container.querySelectorAll<HTMLButtonElement>('.landing-faq__trigger')
    );
    const currentIndex = triggers.indexOf(document.activeElement as HTMLButtonElement);

    if (currentIndex < 0) {
      return;
    }

    event.preventDefault();

    let nextIndex = currentIndex;

    if (event.key === 'ArrowDown') {
      nextIndex = (currentIndex + 1) % triggers.length;
    } else if (event.key === 'ArrowUp') {
      nextIndex = (currentIndex - 1 + triggers.length) % triggers.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = triggers.length - 1;
    }

    triggers[nextIndex]?.focus();
  }
}
