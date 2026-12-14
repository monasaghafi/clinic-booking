import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';

import { DoctorsService } from '../../services/doctors.service';
import { AvailableSlot, Doctor, Service } from '../../models/models';
import { ClinicSettingsService } from '../../services/clinic-settings.service';
import { ServiceIconComponent } from '../../shared/service-icon/service-icon.component';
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
  imports: [DateChipStripComponent, SlotGridComponent, AvatarCircleComponent, ServiceIconComponent, DecimalPipe],
  templateUrl: './booking.component.html',
  styleUrl: './booking.component.scss'
})
export class BookingComponent implements OnInit {
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);
  readonly bookingFlow = inject(BookingFlowService);
  readonly clinic = inject(ClinicSettingsService);

  readonly doctor = input.required<Doctor>();
  /** ?service=<id> preselects a service (links from the public home page). */
  readonly serviceParam = input<string | undefined>(undefined, { alias: 'service' });

  readonly services = signal<Service[]>([]);
  readonly loadingServices = signal(true);
  readonly selectedService = computed(() => this.bookingFlow.service());
  /** A doctor with services is booked per service; one without, per visit. */
  readonly needsService = computed(() => this.services().length > 0);
  readonly canContinue = computed(
    () => !!this.selectedSlot() && (!this.needsService() || !!this.selectedService())
  );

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
    this.doctorsService.listServices(this.doctor().id).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loadingServices.set(false);
        const wanted = Number(this.serviceParam()) || this.bookingFlow.service()?.id;
        const preselected = services.find((service) => service.id === wanted) ?? null;
        this.bookingFlow.setService(preselected);
        this.pickDate(this.bookingFlow.date() ?? this.dates[0].iso);
      },
      error: () => {
        this.loadingServices.set(false);
        this.pickDate(this.bookingFlow.date() ?? this.dates[0].iso);
      }
    });
  }

  pickService(service: Service): void {
    this.bookingFlow.setService(service);
    this.pickDate(this.bookingFlow.date() ?? this.dates[0].iso);
  }

  pickDate(iso: string): void {
    this.bookingFlow.setDate(iso);
    if (this.needsService() && !this.selectedService()) {
      this.slots.set([]);
      this.loadingSlots.set(false);
      return;
    }
    this.loadingSlots.set(true);
    this.doctorsService
      .getAvailability(this.doctor().id, iso, this.selectedService()?.id)
      .subscribe((slots) => {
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
    if (!this.canContinue()) {
      return;
    }
    this.router.navigate(['/patient', 'doctors', this.doctor().id, 'payment']);
  }

  cancel(): void {
    this.bookingFlow.reset();
    // A single-doctor site has no doctor list to go back to.
    this.router.navigate(this.clinic.isSingleDoctor() ? ['/patient', 'appointments'] : ['/patient', 'doctors']);
  }
}
