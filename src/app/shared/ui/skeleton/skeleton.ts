import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

export type SkeletonVariant = 'text' | 'row' | 'card' | 'chart';

/**
 * Loading placeholder — design system §8.1.
 *
 * Mirrors the final layout so nothing shifts when content arrives: no fake
 * values, no text, no spinner over content. The host is the busy region and
 * carries the single visually hidden «در حال بارگذاری…» announcement.
 */
@Component({
  selector: 'app-skeleton',
  standalone: true,
  templateUrl: './skeleton.html',
  styleUrl: './skeleton.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class.app-skeleton--text]': "variant() === 'text'",
    '[class.app-skeleton--row]': "variant() === 'row'",
    '[class.app-skeleton--card]': "variant() === 'card'",
    '[class.app-skeleton--chart]': "variant() === 'chart'",
    '[attr.aria-busy]': "busy() ? 'true' : null"
  }
})
export class Skeleton {
  readonly variant = input<SkeletonVariant>('text');
  /** Repeated shapes for `row`; ignored by the other variants. */
  readonly rows = input(3);
  readonly busy = input(true);
  readonly label = input('در حال بارگذاری…');

  protected readonly indexes = computed(() =>
    Array.from({ length: Math.max(1, Math.floor(this.rows())) }, (_, index) => index)
  );
}
