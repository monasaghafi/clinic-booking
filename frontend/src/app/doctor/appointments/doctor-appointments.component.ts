import { Component, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AppointmentsService } from '../../services/appointments.service';
import { Appointment } from '../../models/models';
import { DoctorAppointmentRowComponent } from '../today/doctor-appointment-row.component';
import { PatientRecordModalComponent } from '../records/patient-record-modal.component';
import { ToastService } from '../../shared/toast/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

interface SelectedPatient {
  patientId: number;
  patientName: string;
  appointmentId: number;
}

@Component({
  selector: 'app-doctor-appointments',
  standalone: true,
  imports: [DoctorAppointmentRowComponent, PatientRecordModalComponent, EmptyStateComponent],
  templateUrl: './doctor-appointments.component.html',
  styleUrl: './doctor-appointments.component.scss'
})
export class DoctorAppointmentsComponent {
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly selectedPatient = signal<SelectedPatient | null>(null);
  readonly appointments = signal<Appointment[]>([]);

  constructor() {
    this.load();
  }

  private load(): void {
    this.appointmentsService.doctorAppointments().subscribe((appointments) => {
      // Most recent first, so today/upcoming surface above old history.
      this.appointments.set(
        [...appointments].sort(
          (a, b) => new Date(b.scheduled_at).getTime() - new Date(a.scheduled_at).getTime()
        )
      );
      this.loading.set(false);
    });
  }

  confirm(appointment: Appointment): void {
    this.appointmentsService.updateStatus(appointment.id, 'confirmed').subscribe({
      next: () => {
        this.toastService.show('نوبت تایید شد.');
        this.load();
      },
      error: () => this.toastService.show('تایید نوبت با خطا مواجه شد.', 'error')
    });
  }

  complete(appointment: Appointment): void {
    this.appointmentsService.updateStatus(appointment.id, 'completed').subscribe({
      next: () => {
        this.toastService.show('ویزیت به پایان رسید.');
        this.load();
      },
      error: () => this.toastService.show('ثبت پایان ویزیت با خطا مواجه شد.', 'error')
    });
  }

  cancel(appointment: Appointment): void {
    this.appointmentsService.cancelAppointment(appointment.id).subscribe({
      next: () => {
        this.toastService.show('نوبت لغو شد.');
        this.load();
      },
      error: (err) =>
        this.toastService.show(err?.error?.detail ?? 'لغو نوبت با خطا مواجه شد.', 'error')
    });
  }

  startCall(appointment: Appointment): void {
    this.router.navigate(['/call', appointment.id], { state: { appointment } });
  }

  openRecord(appointment: Appointment): void {
    this.selectedPatient.set({
      patientId: appointment.patient_id,
      patientName: appointment.patient.full_name,
      appointmentId: appointment.id
    });
  }

  closeRecord(): void {
    this.selectedPatient.set(null);
  }
}
