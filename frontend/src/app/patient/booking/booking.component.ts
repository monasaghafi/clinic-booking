import { FaDatePipe, FaNumberPipe } from '../../shared/fa-format';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';

import { Router } from '@angular/router';

import { DoctorsService } from '../../services/doctors.service';
import { AvailableSlot, Doctor, Service, VisitType } from '../../models/models';
import { IconComponent } from '../../shared/icon/icon.component';
import { visitTypeLabel } from '../../shared/visit-type/visit-type-tag.component';
import { ClinicSettingsService } from '../../services/clinic-settings.service';
import { BookingFlowService } from './booking-flow.service';
import { DateChip, DateChipStripComponent } from '../../shared/date-chip-strip/date-chip-strip.component';
import { SlotGridComponent } from '../../shared/slot-grid/slot-grid.component';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { upcomingDateChips } from '../../shared/dates';
import { ServiceIconComponent } from '../../shared/service-icon/service-icon.component';

const DAYS_AHEAD = 14;

@Component({
  selector: 'app-booking',
  standalone: true,
  imports: [DateChipStripComponent, SlotGridComponent, AvatarCircleComponent, FaNumberPipe, FaDatePipe, IconComponent, ServiceIconComponent],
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
  /** ?date=YYYY-MM-DD&slot=<start ISO> carry a time picked on a public page through sign-in. */
  readonly dateParam = input<string | undefined>(undefined, { alias: 'date' });
  readonly slotParam = input<string | undefined>(undefined, { alias: 'slot' });
  private pendingSlot: string | null = null;

  readonly services = signal<Service[]>([]);
  readonly loadingServices = signal(true);
  readonly selectedService = computed(() => this.bookingFlow.service());
  /** A doctor with services is booked per service; one without, per visit. */
  readonly needsService = computed(() => this.services().length > 0);
  readonly canContinue = computed(
    () => !!this.selectedSlot() && (!this.needsService() || !!this.selectedService())
  );

  readonly dates: DateChip[] = upcomingDateChips(DAYS_AHEAD);

  readonly loadingSlots = signal(true);
  readonly slots = signal<AvailableSlot[]>([]);

  readonly selectedDate = computed(() => this.bookingFlow.date());
  readonly selectedSlot = computed(() => this.bookingFlow.slot());
  readonly reason = computed(() => this.bookingFlow.reason());
  readonly visitType = computed(() => this.bookingFlow.visitType());
  readonly visitTypeName = computed(() => visitTypeLabel(this.visitType()));

  /** Step numbers in Persian digits; the service step only shows when the doctor has services. */
  stepNo(index: number): string {
    return String(index + (this.needsService() ? 2 : 1)).replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[+d]);
  }

  pickVisitType(type: VisitType): void {
    this.bookingFlow.setVisitType(type);
  }

  ngOnInit(): void {
    this.bookingFlow.setDoctor(this.doctor());
    const wantedDate = this.dateParam();
    if (wantedDate && this.dates.some((d) => d.iso === wantedDate)) {
      this.bookingFlow.setDate(wantedDate);
      this.pendingSlot = this.slotParam() ?? null;
    }
    this.doctorsService.listServices(this.doctor().id).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loadingServices.set(false);
        const wanted = Number(this.serviceParam()) || this.bookingFlow.service()?.id;
        let preselected = services.find((service) => service.id === wanted) ?? null;
        if (!preselected && this.pendingSlot) {
          // A time picked on a public page was sized for the doctor's standard
          // visit, so start from the service that is that visit.
          const d = this.doctor();
          preselected =
            services.find((s) => s.effective_duration === d.visit_duration_minutes && s.effective_price === d.visit_price) ??
            services.find((s) => s.effective_duration === d.visit_duration_minutes) ??
            null;
        }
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
        if (this.pendingSlot) {
          const match = slots.find((slot) => slot.start.slice(0, 16) === this.pendingSlot!.slice(0, 16));
          if (match) {
            this.bookingFlow.setSlot(match);
            this.pendingSlot = null;
          }
        }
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
