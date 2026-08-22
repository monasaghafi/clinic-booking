import { Component, computed, inject, signal } from '@angular/core';
import { DecimalPipe } from '@angular/common';
import { Router, RouterLink } from '@angular/router';

import { AuthService } from '../services/auth.service';
import { DoctorsService } from '../services/doctors.service';
import { Doctor, Specialty } from '../models/models';
import { PillOption, PillToggleComponent } from '../shared/pill-toggle/pill-toggle.component';
import { AvatarCircleComponent } from '../shared/avatar-circle/avatar-circle.component';

const ALL_SPECIALTIES = -1;

const HOME_BY_ROLE: Record<string, string> = {
  patient: '/patient/doctors',
  doctor: '/doctor/today',
  admin: '/admin/dashboard'
};

@Component({
  selector: 'app-home',
  standalone: true,
  imports: [PillToggleComponent, AvatarCircleComponent, DecimalPipe, RouterLink],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss'
})
export class HomeComponent {
  private readonly authService = inject(AuthService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly doctors = signal<Doctor[]>([]);
  readonly selectedSpecialty = signal<number>(ALL_SPECIALTIES);

  readonly specialtyOptions = computed<PillOption<number>[]>(() => {
    const bySpecialtyId = new Map<number, Specialty>();
    for (const doctor of this.doctors()) {
      bySpecialtyId.set(doctor.specialty.id, doctor.specialty);
    }
    return [
      { label: 'همه', value: ALL_SPECIALTIES },
      ...[...bySpecialtyId.values()].map((specialty) => ({ label: specialty.name, value: specialty.id }))
    ];
  });

  readonly filteredDoctors = computed(() => {
    const specialtyId = this.selectedSpecialty();
    if (specialtyId === ALL_SPECIALTIES) {
      return this.doctors();
    }
    return this.doctors().filter((doctor) => doctor.specialty.id === specialtyId);
  });

  constructor() {
    const user = this.authService.currentUser();
    if (user) {
      this.router.navigateByUrl(HOME_BY_ROLE[user.role] ?? '/login');
      return;
    }

    this.doctorsService.listDoctors().subscribe((doctors) => {
      this.doctors.set(doctors);
      this.loading.set(false);
    });
  }

  bookWith(doctorId: number): void {
    this.router.navigate(['/login'], { queryParams: { returnUrl: `/patient/doctors/${doctorId}` } });
  }
}
