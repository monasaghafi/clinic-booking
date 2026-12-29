import { VisitTypeTagComponent } from '../../shared/visit-type/visit-type-tag.component';
import { FaDatePipe } from '../../shared/fa-format';
import { Component, computed, inject, signal } from '@angular/core';

import { forkJoin } from 'rxjs';

import { AdminService } from '../../services/admin.service';
import { Appointment, AppointmentStatus, Doctor } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';
import { PillOption, PillToggleComponent } from '../../shared/pill-toggle/pill-toggle.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

const ALL_STATUSES = 'all' as const;
type StatusFilter = AppointmentStatus | typeof ALL_STATUSES;

const STATUS_OPTIONS: PillOption<StatusFilter>[] = [
  { label: 'همه', value: ALL_STATUSES },
  { label: 'در انتظار', value: 'pending' },
  { label: 'تایید شده', value: 'confirmed' },
  { label: 'انجام شده', value: 'completed' },
  { label: 'لغو شده', value: 'cancelled' }
];

@Component({
  selector: 'app-admin-appointments',
  standalone: true,
  imports: [StatusTagComponent, PillToggleComponent, FaDatePipe, VisitTypeTagComponent, EmptyStateComponent],
  templateUrl: './admin-appointments.component.html',
  styleUrl: './admin-appointments.component.scss'
})
export class AdminAppointmentsComponent {
  private readonly adminService = inject(AdminService);

  readonly loading = signal(true);
  readonly appointments = signal<Appointment[]>([]);
  readonly doctorsById = signal<Map<number, Doctor>>(new Map());
  readonly statusFilter = signal<StatusFilter>(ALL_STATUSES);
  readonly statusOptions = STATUS_OPTIONS;

  readonly filteredAppointments = computed(() => {
    const status = this.statusFilter();
    const appointments = this.appointments();
    return status === ALL_STATUSES ? appointments : appointments.filter((a) => a.status === status);
  });

  constructor() {
    forkJoin({
      appointments: this.adminService.listAllAppointments(),
      doctors: this.adminService.listDoctorsAdmin()
    }).subscribe(({ appointments, doctors }) => {
      this.appointments.set(appointments);
      this.doctorsById.set(new Map(doctors.map((doctor) => [doctor.id, doctor])));
      this.loading.set(false);
    });
  }

  doctorFor(appointment: Appointment): Doctor | undefined {
    return this.doctorsById().get(appointment.doctor_id);
  }
}
