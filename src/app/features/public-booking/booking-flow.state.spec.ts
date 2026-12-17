import { BookingFlowState } from './booking-flow.state';
import { AvailableSlot, PublicService, PublicServiceProvider } from './public-booking.models';

const provider: PublicServiceProvider = {
  slug: 'dr-ahmad',
  providerName: 'دکتر احمدی',
  timeZoneId: 'Iran Standard Time',
  bookingPolicy: {
    slotIntervalMinutes: 30,
    minimumNoticeMinutes: 60,
    maximumAdvanceBookingDays: 30,
    cancellationCutoffMinutes: 120,
    reschedulingCutoffMinutes: 120,
    requiresProviderConfirmation: true
  }
};

const service: PublicService = {
  id: 1,
  name: 'مشاوره',
  description: null,
  durationMinutes: 30,
  minPrice: 250000,
  maxPrice: 500000,
  currency: 'IRR'
};

const slot: AvailableSlot = {
  startUtc: '2026-12-11T06:00:00Z',
  endUtc: '2026-12-11T06:30:00Z',
  startTime: '09:30:00',
  endTime: '10:00:00',
  startOffset: '03:30:00',
  endOffset: '03:30:00'
};

describe('BookingFlowState', () => {
  it('holds the verified records the funnel has read', () => {
    const state = new BookingFlowState();

    state.setProvider(provider);
    state.setService(service);
    state.setDate('2026-12-11');
    state.setSlot(slot);

    expect(state.provider()).toEqual(provider);
    expect(state.service()).toEqual(service);
    expect(state.date()).toBe('2026-12-11');
    expect(state.slot()).toEqual(slot);
    expect(state.hasSlot()).toBe(true);
  });

  it('drops the slot when the date changes', () => {
    const state = new BookingFlowState();

    state.setDate('2026-12-11');
    state.setSlot(slot);
    state.setDate('2026-12-12');

    expect(state.slot()).toBeNull();
    expect(state.hasSlot()).toBe(false);
  });

  it('keeps the slot when the same date is set again', () => {
    const state = new BookingFlowState();

    state.setDate('2026-12-11');
    state.setSlot(slot);
    state.setDate('2026-12-11');

    expect(state.slot()).toEqual(slot);
  });

  it('clears date and slot when the service changes', () => {
    const state = new BookingFlowState();

    state.setService(service);
    state.setDate('2026-12-11');
    state.setSlot(slot);
    state.setService({ ...service, id: 2 });

    expect(state.date()).toBeNull();
    expect(state.slot()).toBeNull();
  });

  it('reset returns the flow to nothing selected', () => {
    const state = new BookingFlowState();

    state.setProvider(provider);
    state.setService(service);
    state.setDate('2026-12-11');
    state.setSlot(slot);
    state.reset();

    expect(state.provider()).toBeNull();
    expect(state.service()).toBeNull();
    expect(state.date()).toBeNull();
    expect(state.slot()).toBeNull();
  });
});
