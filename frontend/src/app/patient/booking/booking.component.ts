import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';

import { DoctorsService } from '../../services/doctors.service';
import { AvailableSlot, Doctor } from '../../models/models';
import { BookingFlowService } from './booking-flow.service';
import { DateChip, DateChipStripComponent } from '../../shared/date-chip-strip/date-chip-strip.component';
import { SlotGridComponent } from '../../shared/slot-grid/slot-grid.component';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';

const DAYS_AHEAD = 14;
const WEEKDAY_LABELS = ['یک', 'دو', 'سه', 'چهار', 'پنج', 'جمعه', 'شنبه'];

function toIsoDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [DateChipStripComponent, SlotGridComponent, AvatarCircleComponent],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.scss'
})
export class BookingComponent implements OnInit {
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  readonly bookingFlow = inject(BookingFlowService);

  readonly doctor = input.required<Doctor>();

  readonly dates: DateChip[] = Array.from({ length: DAYS_AHEAD }, (_, i) => {
    const date = new Date();
    date.setDate(date.getDate() + i);
    return { iso: toIsoDate(date), dow: WEEKDAY_LABELS[date.getDay()], day: date.getDate() };
  });

  readonly loadingSlots = signal(true);
  readonly slots = signal<AvailableSlot[]>([]);

  readonly selectedDate = computed(() => this.bookingFlow.date());
  readonly selectedSlot = computed(() => this.bookingFlow.slot());
  readonly reason = computed(() => this.bookingFlow.reason());

  ngOnInit(): void {
    this.bookingFlow.setDoctor(this.doctor());
    this.pickDate(this.bookingFlow.date() ?? this.dates[0].iso);
  }

  pickDate(iso: string): void {
    this.bookingFlow.setDate(iso);
    this.loadingSlots.set(true);
    this.doctorsService.getAvailability(this.doctor().id, iso).subscribe((slots) => {
      this.slots.set(slots);
      this.loadingSlots.set(false);
    });
  }

  pickSlot(slot: AvailableSlot): void {
    this.bookingFlow.setSlot(slot);
  }

  onReasonInput(event: Event): void {
    this.bookingFlow.setReason((event.target as HTMLTextAreaElement).value);
  }

  goToPayment(): void {
    if (!this.selectedSlot()) {
      return;
    }
    this.router.navigate(['/patient', 'doctors', this.doctor().id, 'payment']);
  }

  cancel(): void {
    this.bookingFlow.reset();
    this.router.navigate(['/patient', 'doctors']);
  }
}
