import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

/**
 * On/off switch — design system §6.2.
 *
 * A native checkbox with `role="switch"`, so Space toggles it, the label is
 * associated for free, and `aria-checked` reflects the real state. The pill is
 * the visible surface; the input keeps focus and is drawn with a ring.
 */
@Component({
  selector: 'app-toggle',
  standalone: true,
  templateUrl: './toggle.html',
  styleUrl: './toggle.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Toggle {
  readonly label = input.required<string>();
  readonly checked = model(false);
  readonly disabled = input(false);

  protected readonly classes = computed(() => {
    const classes = ['app-toggle'];

    if (this.checked()) {
      classes.push('app-toggle--on');
    }

    if (this.disabled()) {
      classes.push('app-toggle--disabled');
    }

    return classes.join(' ');
  });

  protected onChange(event: Event): void {
    this.checked.set((event.target as HTMLInputElement).checked);
  }
}
