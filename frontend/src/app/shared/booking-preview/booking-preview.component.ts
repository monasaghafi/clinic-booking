import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';
import { DecimalPipe } from '@angular/common';

import { AvailableSlot, Doctor } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';
import { DateChipStripComponent } from '../date-chip-strip/date-chip-strip.component';
import { SlotGridComponent } from '../slot-grid/slot-grid.component';
import { upcomingDateChips } from '../dates';

/**
 * The public pages' "product card": a real, live look at a doctor's free
 * times for the coming week, read from the same availability endpoint the
 * booking page uses. Picking a time and continuing goes through sign-in to
 * the booking page for that doctor.
 */
@Component({
  selector: 'app-booking-preview',
  standalone: true,
  imports: [AvatarCircleComponent, DateChipStripComponent, SlotGridComponent, DecimalPipe],
  templateUrl: './booking-preview.component.html',
  styleUrl: './booking-preview.component.scss'
})
export class BookingPreviewComponent {
  private readonly doctorsService = inject(DoctorsService);

  readonly doctors = input.required<Doctor[]>();
  readonly book = output<number>();

  readonly dates = upcomingDateChips(7);
  readonly doctorId = signal<number | null>(null);
  readonly date = signal(this.dates[0].iso);
  readonly slots = signal<AvailableSlot[]>([]);
  readonly loading = signal(false);
  readonly selected = signal<AvailableSlot | null>(null);

  readonly doctor = computed(() => {
    const list = this.doctors();
    return list.find((d) => d.id === this.doctorId()) ?? list[0] ?? null;
  });

  constructor() {
    effect(() => {
      const doctor = this.doctor();
      const date = this.date();
      if (!doctor) return;
      untracked(() => this.load(doctor.id, date));
    });
  }

  pickDoctor(id: string): void {
    this.doctorId.set(Number(id));
  }

  pickDate(iso: string): void {
    this.date.set(iso);
  }

  private load(doctorId: number, date: string): void {
    this.loading.set(true);
    this.selected.set(null);
    this.doctorsService.getAvailability(doctorId, date).subscribe({
      next: (slots) => {
        this.slots.set(slots.slice(0, 12));
        this.loading.set(false);
      },
      error: () => {
        this.slots.set([]);
        this.loading.set(false);
      }
    });
  }
}
