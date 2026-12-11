import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  input,
  model,
  viewChildren
} from '@angular/core';

export interface SegmentedOption {
  /** Raw value emitted on selection. */
  readonly value: string;
  /** Already-Persian label, one line. */
  readonly label: string;
}

export type SegmentedMode = 'tabs' | 'radio';

/**
 * iOS pill segmented control — design system §6.7.
 *
 * 2–4 mutually exclusive options, equal widths, one selection. `tabs` mode uses
 * `tablist`/`tab` + `aria-selected` where the options switch panels; `radio`
 * mode uses `radiogroup`/`radio` + `aria-checked` where the value filters.
 * Arrow keys move the selection, Home/End jump to the ends, and tapping the
 * selected option emits nothing.
 */
@Component({
  selector: 'app-segmented',
  standalone: true,
  templateUrl: './segmented.html',
  styleUrl: './segmented.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Segmented {
  readonly options = input.required<readonly SegmentedOption[]>();
  readonly value = model<string | null>(null);
  readonly mode = input<SegmentedMode>('tabs');
  /** Persian accessible name for the group. */
  readonly label = input<string | null>(null);
  readonly disabled = input(false);

  private readonly optionButtons = viewChildren<ElementRef<HTMLButtonElement>>('optionButton');

  protected readonly trackClass = computed(
    () => `app-segmented${this.disabled() ? ' app-segmented--disabled' : ''}`
  );

  protected readonly selectedIndex = computed(() =>
    Math.max(
      0,
      this.options().findIndex((option) => option.value === this.value())
    )
  );

  protected optionClass(option: SegmentedOption): string {
    return `app-segmented__option${
      option.value === this.value() ? ' app-segmented__option--selected' : ''
    }`;
  }

  protected select(option: SegmentedOption): void {
    if (this.disabled() || option.value === this.value()) {
      return;
    }

    this.value.set(option.value);
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    if (this.disabled()) {
      return;
    }

    const count = this.options().length;

    if (count === 0) {
      return;
    }

    let next: number;

    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = (index + 1) % count;
        break;
      case 'ArrowLeft':
      case 'ArrowUp':
        next = (index - 1 + count) % count;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = count - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    this.select(this.options()[next]);
    this.optionButtons()[next]?.nativeElement.focus();
  }
}
