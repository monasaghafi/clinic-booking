import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { AsyncPipe } from '@angular/common';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { AvailableSlot, Doctor, Service } from '../models/models';
import { DoctorsService } from '../services/doctors.service';
import { ClinicSettingsService } from '../services/clinic-settings.service';
import { NextSlotService } from '../services/next-slot.service';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';
import { BookingPreviewComponent } from '../shared/booking-preview/booking-preview.component';
import { FaNumberPipe, FaSlotPipe } from '../shared/fa-format';
import { bookingUrl } from '../shared/booking-url';
import { SeoService, snippet } from '../seo/seo.service';
import { doctorPath, idFromSlug, specialtyPath } from '../seo/slug';
import { breadcrumbSchema, physicianSchema } from '../seo/structured-data';
import { IconComponent } from '../shared/icon/icon.component';
import { ServiceIconComponent, serviceIcon } from '../shared/service-icon/service-icon.component';
import { WallLightComponent } from '../shared/wall-light/wall-light.component';

/**
 * Public profile of one doctor: who they are, what a visit costs, their
 * services and their live free times. Visible without signing in; booking
 * goes through sign-in and lands on the booking page with the pick kept.
 */
@Component({
  selector: 'app-doctor-public',
  standalone: true,
  imports: [RouterLink, AsyncPipe, AvatarCircleComponent, BookingPreviewComponent, FaNumberPipe, FaSlotPipe, IconComponent, ServiceIconComponent, WallLightComponent],
  templateUrl: './doctor-public.component.html',
  styleUrl: './doctor-public.component.scss'
})
export class DoctorPublicComponent implements OnInit {
  readonly icon = serviceIcon;
  private readonly doctorsService = inject(DoctorsService);
  private readonly nextSlots = inject(NextSlotService);
  private readonly router = inject(Router);
  private readonly seo = inject(SeoService);
  readonly clinic = inject(ClinicSettingsService);

  /** Route param :doctorId, e.g. '3-دکتر-سارا-احمدی' (or just '3'). */
  readonly doctorId = input.required<string>();

  readonly doctor = signal<Doctor | null>(null);
  readonly services = signal<Service[]>([]);
  readonly notFound = signal(false);
  next$: Observable<AvailableSlot | null> = of(null);

  readonly specialtyPath = specialtyPath;

  ngOnInit(): void {
    const id = idFromSlug(this.doctorId());
    if (id === null) {
      this.showNotFound();
      return;
    }
    forkJoin({
      doctor: this.doctorsService.getDoctor(id),
      services: this.doctorsService.listServices(id).pipe(catchError(() => of([] as Service[])))
    }).subscribe({
      next: ({ doctor, services }) => {
        this.doctor.set(doctor);
        this.services.set(services);
        this.next$ = this.nextSlots.next(doctor.id);
        this.describe(doctor, services);
      },
      error: () => this.showNotFound()
    });
  }

  private showNotFound(): void {
    this.notFound.set(true);
    this.seo.setNotFound('این پزشک پیدا نشد');
  }

  private describe(doctor: Doctor, services: Service[]): void {
    const settings = this.clinic.settings();
    const city = settings.city ? ` در ${settings.city}` : '';
    const name = doctor.user.full_name;
    const url = this.seo.absoluteUrl(doctorPath(doctor));
    const home = this.seo.absoluteUrl('/');
    const specialtyUrl = this.seo.absoluteUrl(specialtyPath(doctor.specialty));
    const image = doctor.user.avatar_url ? this.seo.absoluteUrl(doctor.user.avatar_url) : null;
    this.seo.setPage({
      title: `نوبت ${name}، ${doctor.specialty.name}${city}`,
      description:
        `نوبت‌دهی آنلاین ${name}، ${doctor.specialty.name}${city}. ` +
        (snippet(doctor.bio) || `ساعت‌های خالی، هزینه ویزیت و رزرو حضوری یا آنلاین در ${settings.clinic_name}.`),
      path: doctorPath(doctor),
      image: doctor.user.avatar_url,
      type: 'profile',
      jsonLd: [
        physicianSchema(doctor, settings, url, { image, services, clinicUrl: home }),
        breadcrumbSchema([
          { name: settings.clinic_name, url: home },
          { name: doctor.specialty.name, url: specialtyUrl },
          { name, url }
        ])
      ]
    });
  }

  book(pick: { service?: number; date?: string; slot?: string | null } = {}): void {
    const doctor = this.doctor();
    if (!doctor) return;
    this.router.navigate(['/login'], { queryParams: { returnUrl: bookingUrl(doctor.id, pick) } });
  }
}
