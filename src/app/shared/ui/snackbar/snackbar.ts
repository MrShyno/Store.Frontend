import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';

import { Icon } from '../icon/icon';
import { SnackbarService } from './snackbar.service';

/**
 * Snackbar host — design system §6.2.
 *
 * Rendered once by the shell; it reads the queue and shows one message at a
 * time. Success and neutral messages use a polite status region, errors use an
 * assertive alert so a failure is not missed.
 */
@Component({
  selector: 'app-snackbar',
  standalone: true,
  imports: [Icon],
  templateUrl: './snackbar.html',
  styleUrl: './snackbar.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class Snackbar {
  private readonly snackbars = inject(SnackbarService);

  protected readonly current = this.snackbars.current;
  protected readonly isAlert = computed(() => this.current()?.tone === 'error');

  protected dismiss(): void {
    this.snackbars.dismiss();
  }
}
