import { Injectable, signal } from '@angular/core';

import { AvailableSlot, Doctor } from '../../models/models';

export type PayMethod = 'online' | 'clinic';

// Holds the transient, non-shareable state of an in-progress booking
// (which slot, reason, pay method). Availability itself is never cached
// here — always fetched live via DoctorsService.getAvailability().
@Injectable({ providedIn: 'root' })
export class BookingFlowService {
  readonly doctor = signal<Doctor | null>(null);
  readonly date = signal<string | null>(null);
  readonly slot = signal<AvailableSlot | null>(null);
  readonly reason = signal('');
  readonly payMethod = signal<PayMethod>('online');

  setDoctor(doctor: Doctor): void {
    if (this.doctor()?.id !== doctor.id) {
      this.reset();
    }
    this.doctor.set(doctor);
  }

  setDate(date: string): void {
    this.date.set(date);
    this.slot.set(null);
  }

  setSlot(slot: AvailableSlot | null): void {
    this.slot.set(slot);
  }

  setReason(reason: string): void {
    this.reason.set(reason);
  }

  setPayMethod(method: PayMethod): void {
    this.payMethod.set(method);
  }

  reset(): void {
    this.doctor.set(null);
    this.date.set(null);
    this.slot.set(null);
    this.reason.set('');
    this.payMethod.set('online');
  }
}
