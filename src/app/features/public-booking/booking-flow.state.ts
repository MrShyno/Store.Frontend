import { Injectable, computed, signal } from '@angular/core';

import {
  AvailableSlot,
  PublicService,
  PublicServiceProvider
} from './public-booking.models';

/**
 * In-flow selection — plan §24.2 rule 6, §30.1.
 *
 * Provided on the `/p` route (`app.routes.ts`), **not** `providedIn: 'root'`, so
 * leaving the funnel discards it and a new visit starts clean. It holds the
 * verified records the funnel has already read; it never fetches and never
 * derives a slot.
 */
@Injectable()
export class BookingFlowState {
  private readonly providerState = signal<PublicServiceProvider | null>(null);
  private readonly serviceState = signal<PublicService | null>(null);
  private readonly dateState = signal<string | null>(null);
  private readonly slotState = signal<AvailableSlot | null>(null);

  readonly provider = this.providerState.asReadonly();
  readonly service = this.serviceState.asReadonly();
  readonly date = this.dateState.asReadonly();
  readonly slot = this.slotState.asReadonly();

  /** `true` only when a slot and the date it belongs to are both chosen. */
  readonly hasSlot = computed(() => this.slotState() !== null && this.dateState() !== null);

  setProvider(provider: PublicServiceProvider): void {
    this.providerState.set(provider);
  }

  /** A new service invalidates the date and slot chosen for the old one. */
  setService(service: PublicService | null): void {
    this.serviceState.set(service);
    this.dateState.set(null);
    this.slotState.set(null);
  }

  setDate(date: string | null): void {
    if (this.dateState() !== date) {
      this.slotState.set(null);
    }

    this.dateState.set(date);
  }

  setSlot(slot: AvailableSlot | null): void {
    this.slotState.set(slot);
  }

  reset(): void {
    this.providerState.set(null);
    this.serviceState.set(null);
    this.dateState.set(null);
    this.slotState.set(null);
  }
}
