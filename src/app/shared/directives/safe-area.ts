import { Directive, input } from '@angular/core';

export type SafeAreaEdge = 'top' | 'bottom' | 'both' | 'inline';

/**
 * Applies the device safe-area insets a shell owns — design system §5.7.
 *
 * Usage: `<main appSafeArea>` (both block edges) or
 * `<div appSafeArea="bottom">`. The classes live in `styles/shell.css`; the
 * values are the `--app-safe-*` tokens, so a page never writes `env(...)`.
 */
@Directive({
  selector: '[appSafeArea]',
  standalone: true,
  host: {
    '[class.app-safe-area--top]': "edge() === 'top' || edge() === 'both'",
    '[class.app-safe-area--bottom]': "edge() === 'bottom' || edge() === 'both'",
    '[class.app-safe-area--inline]': "edge() === 'inline'"
  }
})
export class SafeArea {
  readonly edge = input<SafeAreaEdge, SafeAreaEdge | ''>('both', {
    alias: 'appSafeArea',
    // A bare `appSafeArea` attribute passes the empty string; both edges is the
    // only useful default for a shell content region.
    transform: (value: SafeAreaEdge | ''): SafeAreaEdge => value || 'both'
  });
}
