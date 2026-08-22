import { Component, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { DoctorsService } from '../../services/doctors.service';
import { Appointment, Doctor } from '../../models/models';
import { StatusTagComponent } from '../../shared/status-tag/status-tag.component';

@Component({
  selector: 'app-appointments-list',
  standalone: true,
  imports: [DatePipe, StatusTagComponent],
  templateUrl: './appointments-list.component.html',
  styleUrl: './appointments-list.component.scss'
})
export class AppointmentsListComponent {
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly appointments = signal<Appointment[]>([]);
  readonly doctorsById = signal<Map<number, Doctor>>(new Map());

  constructor() {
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
}
