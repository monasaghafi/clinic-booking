import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { Observable, of } from 'rxjs';

import { AvailableSlot, Doctor, Service } from '../models/models';
import { DoctorsService } from '../services/doctors.service';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { NextSlotService } from '../services/next-slot.service';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';
import { BookingPreviewComponent } from '../shared/booking-preview/booking-preview.component';
import { FaNumberPipe, FaSlotPipe } from '../shared/fa-format';
import { bookingUrl } from '../shared/booking-url';

/**
 * Public profile of one doctor: who they are, what a visit costs, their
 * services and their live free times. Visible without signing in; booking
 * goes through sign-in and lands on the booking page with the pick kept.
 */
@Component({
  selector: 'app-doctor-public',
  standalone: true,
  imports: [RouterLink, AsyncPipe, AvatarCircleComponent, BookingPreviewComponent, FaNumberPipe, FaSlotPipe],
  templateUrl: './doctor-public.component.html',
  styleUrl: './doctor-public.component.scss'
})
export class DoctorPublicComponent implements OnInit {
  private readonly doctorsService = inject(DoctorsService);
  private readonly nextSlots = inject(NextSlotService);
  private readonly router = inject(Router);
  readonly clinic = inject(ClinicSettingsService);

  /** Route param :doctorId. */
  readonly doctorId = input.required<string>();

  readonly doctor = signal<Doctor | null>(null);
  readonly services = signal<Service[]>([]);
  readonly notFound = signal(false);
  next$: Observable<AvailableSlot | null> = of(null);

  ngOnInit(): void {
    const id = Number(this.doctorId());
    this.doctorsService.getDoctor(id).subscribe({
      next: (doctor) => {
        this.doctor.set(doctor);
        this.next$ = this.nextSlots.next(doctor.id);
        document.title = `${doctor.user.full_name}، ${doctor.specialty.name} | ${this.clinic.clinicName()}`;
      },
      error: () => this.notFound.set(true)
    });
    this.doctorsService.listServices(id).subscribe({ next: (s) => this.services.set(s), error: () => this.services.set([]) });
  }

  book(pick: { service?: number; date?: string; slot?: string | null } = {}): void {
    const doctor = this.doctor();
    if (!doctor) return;
    this.router.navigate(['/login'], { queryParams: { returnUrl: bookingUrl(doctor.id, pick) } });
  }
}
