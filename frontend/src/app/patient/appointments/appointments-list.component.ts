import { VisitTypeTagComponent } from '../../shared/visit-type/visit-type-tag.component';
import { FaDatePipe, FaSlotPipe, parseLocal } from '../../shared/fa-format';
import { Component, computed, inject, signal } from '@angular/core';

import { NgTemplateOutlet } from '@angular/common';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { DoctorsService } from '../../services/doctors.service';
import { Appointment, Doctor } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';
import { ToastService } from '../../shared/toast/toast.service';
import { IconComponent } from '../../shared/icon/icon.component';
import { WallLightComponent } from '../../shared/wall-light/wall-light.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';
import { AvatarCircleComponent } from '../../shared/avatar-circle/avatar-circle.component';

@Component({
  selector: 'app-appointments-list',
  standalone: true,
  imports: [StatusTagComponent, FaDatePipe, FaSlotPipe, VisitTypeTagComponent, NgTemplateOutlet, RouterLink, IconComponent, WallLightComponent, EmptyStateComponent, AvatarCircleComponent],
  templateUrl: './appointments-list.component.html',
  styleUrl: './appointments-list.component.scss'
})
export class AppointmentsListComponent {
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly cancellingId = signal<number | null>(null);
  readonly appointments = signal<Appointment[]>([]);
  readonly doctorsById = signal<Map<number, Doctor>>(new Map());

  /** Visits still ahead (or under way), soonest first. */
  private readonly upcoming = computed(() =>
    this.appointments()
      .filter((a) => this.isAhead(a))
      .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
  );
  readonly next = computed(() => this.upcoming()[0] ?? null);
  readonly groups = computed(() =>
    [
      { title: 'نوبت‌های بعد از آن', items: this.upcoming().slice(1) },
      {
        title: 'نوبت‌های گذشته و لغوشده',
        items: this.appointments()
          .filter((a) => !this.isAhead(a))
          .sort((a, b) => b.scheduled_at.localeCompare(a.scheduled_at))
      }
    ].filter((group) => group.items.length)
  );

  private isAhead(a: Appointment): boolean {
    const end = parseLocal(a.scheduled_at).getTime() + a.duration_minutes * 60_000;
    return (a.status === 'pending' || a.status === 'confirmed') && end > Date.now();
  }

  constructor() {
    this.load();
  }

  private load(): void {
    forkJoin({
      appointments: this.appointmentsService.myAppointments(),
      doctors: this.doctorsService.listDoctors()
    }).subscribe(({ appointments, doctors }) => {
      this.appointments.set(appointments);
      this.doctorsById.set(new Map(doctors.map((doctor) => [doctor.id, doctor])));
      this.loading.set(false);
    });
  }

  doctorFor(appointment: Appointment): Doctor | undefined {
    return this.doctorsById().get(appointment.doctor_id);
  }

  startCall(appointment: Appointment): void {
    this.router.navigate(['/call', appointment.id], { state: { appointment } });
  }

  cancel(appointment: Appointment): void {
    this.cancellingId.set(appointment.id);
    this.appointmentsService.cancelAppointment(appointment.id).subscribe({
      next: () => {
        this.cancellingId.set(null);
        this.toastService.show('نوبت لغو شد.');
        this.load();
      },
      error: (err) => {
        this.cancellingId.set(null);
        this.toastService.show(err?.error?.detail ?? 'لغو نوبت با خطا مواجه شد.', 'error');
      }
    });
  }
}
