import { Injectable, signal } from '@angular/core';

import { AvailableSlot, Doctor, Service, VisitType } from '../../models/models';

export type PayMethod = 'online' | 'clinic';

// Holds the transient, non-shareable state of an in-progress booking
// (which slot, reason, pay method). Availability itself is never cached
// here — always fetched live via DoctorsService.getAvailability().
@Injectable({ providedIn: 'root' })
export class BookingFlowService {
  readonly doctor = signal<Doctor | null>(null);
  readonly service = signal<Service | null>(null);
  readonly date = signal<string | null>(null);
  readonly slot = signal<AvailableSlot | null>(null);
  readonly reason = signal('');
  readonly payMethod = signal<PayMethod>('online');
  readonly visitType = signal<VisitType>('in_person');

  setDoctor(doctor: Doctor): void {
    if (this.doctor()?.id !== doctor.id) {
      this.reset();
    }
    this.doctor.set(doctor);
  }

  /** Changing the service changes slot sizes, so the picked slot is dropped. */
  setService(service: Service | null): void {
    if (this.service()?.id !== service?.id) {
      this.slot.set(null);
    }
    this.service.set(service);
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

  setVisitType(type: VisitType): void {
    this.visitType.set(type);
  }

  setPayMethod(method: PayMethod): void {
    this.payMethod.set(method);
  }

  reset(): void {
    this.doctor.set(null);
    this.service.set(null);
    this.date.set(null);
    this.slot.set(null);
    this.reason.set('');
    this.payMethod.set('online');
    this.visitType.set('in_person');
  }
}
