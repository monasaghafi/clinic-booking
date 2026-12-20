import { VisitTypeTagComponent } from '../../shared/visit-type/visit-type-tag.component';
import { FaDatePipe } from '../../shared/fa-format';
import { Component, inject, signal } from '@angular/core';

import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { DoctorsService } from '../../services/doctors.service';
import { Appointment, Doctor } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-appointments-list',
  standalone: true,
  imports: [StatusTagComponent, FaDatePipe, VisitTypeTagComponent],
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
