import { Injectable, computed, signal } from '@angular/core';

export type SnackbarTone = 'neutral' | 'success' | 'error';

export interface SnackbarMessage {
  readonly id: number;
  readonly message: string;
  readonly tone: SnackbarTone;
  /** Milliseconds before auto-dismiss; `0` keeps it until dismissed. */
  readonly duration: number;
}

export interface SnackbarOptions {
  readonly tone?: SnackbarTone;
  readonly duration?: number;
}

const DEFAULT_DURATION = 3000;

/**
 * Transient feedback queue — design system §6.2, §8.
 *
 * One message at a time: showing pushes onto the queue, dismissing removes the
 * current message and promotes the next one. Timers are signal-driven, so this
 * stays zoneless-safe. Copy never includes the brand name (§18.2).
 */
@Injectable({ providedIn: 'root' })
export class SnackbarService {
  private readonly items = signal<readonly SnackbarMessage[]>([]);
  private timer: ReturnType<typeof setTimeout> | null = null;
  private nextId = 0;

  readonly current = computed(() => this.items()[0] ?? null);
  readonly pending = computed(() => this.items().length);

  show(message: string, options: SnackbarOptions = {}): number {
    const item: SnackbarMessage = {
      id: ++this.nextId,
      message,
      tone: options.tone ?? 'neutral',
      duration: options.duration ?? DEFAULT_DURATION
    };

    const wasEmpty = this.items().length === 0;

    this.items.update((items) => [...items, item]);

    if (wasEmpty) {
      this.schedule(item);
    }

    return item.id;
  }

  /** Dismisses the current message, or a specific queued message by id. */
  dismiss(id?: number): void {
    const current = this.current();

    if (!current) {
      return;
    }

    if (id !== undefined && id !== current.id) {
      this.items.update((items) => items.filter((item) => item.id !== id));
      return;
    }

    this.clearTimer();
    this.items.update((items) => items.slice(1));

    const next = this.current();

    if (next) {
      this.schedule(next);
    }
  }

  private schedule(item: SnackbarMessage): void {
    this.clearTimer();

    if (item.duration <= 0) {
      return;
    }

    this.timer = setTimeout(() => this.dismiss(item.id), item.duration);
  }

  private clearTimer(): void {
    if (this.timer !== null) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
