import { BookingFlowService } from './booking-flow.service';
import { makeDoctor } from '../../testing';

describe('BookingFlowService', () => {
  let flow: BookingFlowService;

  beforeEach(() => (flow = new BookingFlowService()));

  it('keeps the chosen slot while the same doctor is selected again', () => {
    flow.setDoctor(makeDoctor());
    flow.setSlot({ start: '2026-12-20T09:00:00', end: '2026-12-20T09:30:00' });
    flow.setDoctor(makeDoctor());
    expect(flow.slot()).not.toBeNull();
  });

  it('starts over when another doctor is selected', () => {
    flow.setDoctor(makeDoctor());
    flow.setSlot({ start: '2026-12-20T09:00:00', end: '2026-12-20T09:30:00' });
    flow.setPayMethod('clinic');
    flow.setDoctor(makeDoctor({ id: 99 }));
    expect(flow.slot()).toBeNull();
    expect(flow.payMethod()).toBe('online');
    expect(flow.doctor()?.id).toBe(99);
  });

  it('changing the date clears the slot', () => {
    flow.setSlot({ start: '2026-12-20T09:00:00', end: '2026-12-20T09:30:00' });
    flow.setDate('2026-12-21');
    expect(flow.slot()).toBeNull();
  });

  it('visits are in person unless the patient picks online, and a new doctor resets it', () => {
    flow.setDoctor(makeDoctor());
    expect(flow.visitType()).toBe('in_person');
    flow.setVisitType('online');
    expect(flow.visitType()).toBe('online');
    flow.setDoctor(makeDoctor({ id: 99 }));
    expect(flow.visitType()).toBe('in_person');
  });
});
