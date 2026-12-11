import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  output,
  viewChild
} from '@angular/core';

import { Button } from '../button/button';
import { bindOverlay } from '../overlay/overlay';

export type DialogVariant = 'default' | 'destructive';

let nextDialogId = 0;

/**
 * Blocking confirmation — design system §6.2, §7.2, §17.4.
 *
 * `destructive` switches the confirm action to `danger` and starts focus on the
 * cancel action instead, so the irreversible choice is never the default target.
 * Escape and a backdrop tap cancel; focus is trapped and returned to the trigger.
 * The overlay lifecycle itself lives in `bindOverlay`, shared with the sheet.
 */
@Component({
  selector: 'app-dialog',
  standalone: true,
  imports: [Button],
  templateUrl: './dialog.html',
  styleUrl: './dialog.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:keydown)': 'onDocumentKeydown($event)'
  }
})
export class Dialog {
  readonly open = model(false);
  readonly title = input.required<string>();
  readonly message = input<string | null>(null);
  readonly variant = input<DialogVariant>('default');
  readonly confirmLabel = input('تأیید');
  readonly cancelLabel = input('انصراف');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected readonly titleId = `app-dialog-title-${++nextDialogId}`;
  protected readonly messageId = `app-dialog-message-${nextDialogId}`;
  protected readonly isDestructive = computed(() => this.variant() === 'destructive');

  private readonly panel = viewChild<ElementRef<HTMLElement>>('panel');

  private readonly overlay = bindOverlay({
    open: this.open,
    panel: () => this.panel()?.nativeElement ?? null,
    onEscape: () => this.cancel(),
    initialFocus: (panel) => this.resolveInitialFocus(panel)
  });

  protected confirm(): void {
    this.open.set(false);
    this.confirmed.emit();
  }

  protected cancel(): void {
    this.open.set(false);
    this.cancelled.emit();
  }

  protected onLayerClick(event: MouseEvent): void {
    if (event.target === event.currentTarget) {
      this.cancel();
    }
  }

  protected onDocumentKeydown(event: KeyboardEvent): void {
    this.overlay.handleKeydown(event);
  }

  /** Cancel is the initial target for a destructive dialog (§17.4). */
  private resolveInitialFocus(panel: HTMLElement): HTMLElement {
    const selector = this.isDestructive()
      ? '.app-dialog__cancel button'
      : '.app-dialog__confirm button';

    return panel.querySelector<HTMLElement>(selector) ?? panel;
  }
}
