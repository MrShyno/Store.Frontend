import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { Icon } from '../icon/icon';

export type AvatarSize = 'sm' | 'md' | 'lg';

/**
 * Person/provider avatar — design system §6.2/§6.5.
 *
 * Falls back to initials taken from the Persian display name. There is no
 * hardcoded `'U'`: with no image and no name the avatar shows a neutral person
 * glyph and is hidden from assistive technology.
 */
@Component({
  selector: 'app-avatar',
  standalone: true,
  imports: [Icon],
  templateUrl: './avatar.html',
  styleUrl: './avatar.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[class]': 'classes()'
  }
})
export class Avatar {
  readonly size = input<AvatarSize>('md');
  readonly src = input<string | null>(null);
  /** Display name, used for the initials fallback. */
  readonly name = input<string | null>(null);
  /** Alt text for the image; empty means decorative. */
  readonly alt = input('');

  protected readonly classes = computed(
    () => `app-avatar app-avatar--${this.size()}`
  );

  protected readonly initials = computed(() => initialsOf(this.name()));
}

/** First letters of the first and last word; one letter for a single word. */
export function initialsOf(name: string | null | undefined): string {
  if (!name) {
    return '';
  }

  const words = name.trim().split(/\s+/).filter(Boolean);

  if (words.length === 0) {
    return '';
  }

  const first = Array.from(words[0])[0] ?? '';

  if (words.length === 1) {
    return first;
  }

  return first + (Array.from(words[words.length - 1])[0] ?? '');
}
