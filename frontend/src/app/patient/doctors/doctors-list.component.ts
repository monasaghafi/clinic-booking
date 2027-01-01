import { AsyncPipe } from '@angular/common';
import { NextSlotService } from '../../services/next-slot.service';
import { FaNumberPipe, FaSlotPipe } from '../../shared/fa-format';
import { Component, computed, inject, signal } from '@angular/core';

import { Router } from '@angular/router';

import { DoctorsService } from '../../services/doctors.service';
import { Doctor, Specialty } from '../../models/models';
import { PillOption, PillToggleComponent } from '../../shared/pill-toggle/pill-toggle.component';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { serviceIcon, serviceTone } from '../../shared/service-icon/service-icon.component';

const ALL_SPECIALTIES = -1;

@Component({
  selector: 'app-doctors-list',
  standalone: true,
  imports: [PillToggleComponent, AvatarCircleComponent, FaNumberPipe, FaSlotPipe, AsyncPipe, IconComponent, EmptyStateComponent],
  templateUrl: './doctors-list.component.html',
  styleUrl: './doctors-list.component.scss'
})
export class DoctorsListComponent {
  readonly icon = serviceIcon;
  readonly tone = serviceTone;
  private readonly nextSlots = inject(NextSlotService);

  nextOf(doctorId: number) {
    return this.nextSlots.next(doctorId);
  }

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
    this.doctorsService.listDoctors().subscribe((doctors) => {
      this.doctors.set(doctors);
      this.loading.set(false);
    });
  }

  bookWith(doctorId: number): void {
    this.router.navigate(['/patient', 'doctors', doctorId]);
  }
}
