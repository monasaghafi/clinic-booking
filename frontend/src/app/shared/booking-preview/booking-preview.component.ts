import { FaNumberPipe } from '../fa-format';
import { Component, computed, effect, inject, input, output, signal, untracked } from '@angular/core';


import { AvailableSlot, Doctor } from '../../models/models';
import { DoctorsService } from '../../services/doctors.service';
import { AvatarCircleComponent } from '../avatar-circle/avatar-circle.component';
import { DateChipStripComponent } from '../date-chip-strip/date-chip-strip.component';
import { SlotGridComponent } from '../slot-grid/slot-grid.component';
import { upcomingDateChips } from '../dates';
import { IconComponent } from '../icon/icon.component';

/**
 * The public pages' "product card": a real, live look at a doctor's free
 * times for the coming week, read from the same availability endpoint the
 * booking page uses. Picking a time and continuing goes through sign-in to
 * the booking page for that doctor.
 */
@Component({
  selector: 'app-booking-preview',
  standalone: true,
  imports: [AvatarCircleComponent, DateChipStripComponent, SlotGridComponent, FaNumberPipe, IconComponent],
  templateUrl: './booking-preview.component.html',
  styleUrl: './booking-preview.component.scss'
})
export class BookingPreviewComponent {
  private readonly doctorsService = inject(DoctorsService);

  readonly doctors = input.required<Doctor[]>();
  /** The doctor, day and (if picked) time to carry into the booking page. */
  readonly book = output<{ doctorId: number; date: string; slot: string | null }>();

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

  /** Until the visitor picks a day, skip ahead past days with almost no free time. */
  private userPickedDate = false;

  pickDoctor(id: string): void {
    this.userPickedDate = false;
    this.date.set(this.dates[0].iso);
    this.doctorId.set(Number(id));
  }

  pickDate(iso: string): void {
    this.userPickedDate = true;
    this.date.set(iso);
  }

  private load(doctorId: number, date: string): void {
    this.loading.set(true);
    this.selected.set(null);
    this.doctorsService.getAvailability(doctorId, date).subscribe({
      next: (slots) => {
        const index = this.dates.findIndex((d) => d.iso === date);
        if (!this.userPickedDate && slots.length < 3 && index >= 0 && index < this.dates.length - 1) {
          this.date.set(this.dates[index + 1].iso);
          return;
        }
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
