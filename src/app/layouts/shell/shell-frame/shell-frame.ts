import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  TemplateRef,
  computed,
  inject,
  input,
  signal
} from '@angular/core';

import { AppBar } from '../app-bar/app-bar';
import { BottomNav, BottomNavItem } from '../bottom-nav/bottom-nav';

/** Below this the viewport delta is browser chrome, not a keyboard (§7.4). */
const KEYBOARD_MIN_INSET = 80;

/**
 * The mobile shell every area composes — design system §7.1, §7.3, §7.4.
 *
 * App bar, one scroll region the shell owns and optional bottom nav. The
 * snackbar host lives once in `app.html`, so a shell screen never renders a
 * second copy of the same message. It also watches `visualViewport` and exposes the keyboard
 * height as `--app-keyboard-inset`, so the scroll region gains bottom padding
 * while a keyboard is open instead of relying on fixed-position sheets.
 */
@Component({
  selector: 'app-shell-frame',
  standalone: true,
  imports: [AppBar, BottomNav],
  templateUrl: './shell-frame.html',
  styleUrl: './shell-frame.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    // Wins the cascade against the unlayered vendored stylesheets — see
    // `src/styles/modern.css`. `/dashboard/**` never carries this class.
    class: 'app-modern-root'
  }
})
export class ShellFrame {
  readonly title = input<string | null>(null);
  readonly brand = input(false);
  readonly back = input(false);
  readonly backLink = input<string | null>(null);
  readonly navItems = input<readonly BottomNavItem[]>([]);
  /** Start-aligned app-bar control (e.g. the admin drawer trigger). */
  readonly leadingAction = input<TemplateRef<unknown> | null>(null);
  /** The page's single trailing app-bar control. */
  readonly pageAction = input<TemplateRef<unknown> | null>(null);

  private readonly keyboardInset = signal(0);

  protected readonly hasNav = computed(() => this.navItems().length > 0);
  protected readonly keyboardInsetCss = computed(() => `${this.keyboardInset()}px`);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const viewport = typeof window === 'undefined' ? null : window.visualViewport;

    if (!viewport) {
      return;
    }

    const update = (): void => {
      const covered = window.innerHeight - viewport.height - viewport.offsetTop;

      this.keyboardInset.set(covered > KEYBOARD_MIN_INSET ? Math.round(covered) : 0);
    };

    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);

    destroyRef.onDestroy(() => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    });
  }
}
