import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  input,
  model,
  output,
  viewChild
} from '@angular/core';

import { IconButton } from '../icon-button/icon-button';
import { bindOverlay } from '../overlay/overlay';

let nextSheetId = 0;

/**
 * Bottom sheet — design system §6.2, §7.2, §8.
 *
 * Form, filter and confirm content share one panel: grab handle, 24 px top
 * corners, internal scrolling up to 90 dvh, safe-area bottom padding. Opening
 * locks page scroll (and remembers the exact position), focuses the panel,
 * traps Tab and closes on Escape or a backdrop tap; closing restores focus to
 * the trigger. `open` is a model, so `[(open)]` closes without extra wiring.
 *
 * Content shape, not a `variant` input, is what differs between the three uses:
 * the sheet itself has no visual or behavioural branch, so it has no variant.
 */
@Component({
  selector: 'app-sheet',
  standalone: true,
  imports: [IconButton],
  templateUrl: './sheet.html',
  styleUrl: './sheet.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocumentKeydown($event)'
  }
})
export class Sheet {
  readonly open = model(false);
  readonly title = input.required<string>();
  /** A confirm sheet sets this false: the user must choose an action. */
  readonly dismissible = input(true);

  readonly dismissed = output<void>();

  protected readonly titleId = `app-sheet-title-${++nextSheetId}`;

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  private readonly overlay = bindOverlay({
    open: this.open,
    panel: () => this.panel()?.nativeElement ?? null,
    onEscape: () => this.requestClose()
  });

  protected requestClose(): void {
    if (this.dismissible()) {
      this.close();
    }
  }

  protected close(): void {
    this.open.set(false);
    this.dismissed.emit();
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    this.overlay.handleKeydown(event);
  }
}
