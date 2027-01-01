import { Component, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';

import { AppointmentsService } from '../../services/appointments.service';
import { Appointment } from '../../models/models';
import { AuthService } from '../../services/auth.service';
import { FaNumberPipe, faNumber } from '../../shared/fa-format';
import { ScheduleBoardComponent, ScheduleRow } from '../../shared/schedule-board/schedule-board.component';
import { DoctorAppointmentRowComponent } from './doctor-appointment-row.component';
import { PatientRecordModalComponent } from '../records/patient-record-modal.component';
import { ToastService } from '../../shared/toast/toast.service';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

interface SelectedPatient {
  patientId: number;
  patientName: string;
  appointmentId: number;
}

function isToday(isoDateTime: string): boolean {
  const date = new Date(isoDateTime);
  const now = new Date();
  return (
    date.getFullYear() === now.getFullYear() &&
    date.getMonth() === now.getMonth() &&
    date.getDate() === now.getDate()
  );
}

@Component({
  selector: 'app-doctor-today',
  standalone: true,
  imports: [ScheduleBoardComponent, FaNumberPipe, DoctorAppointmentRowComponent, PatientRecordModalComponent, EmptyStateComponent],
  templateUrl: './doctor-today.component.html',
  styleUrl: './doctor-today.component.scss'
})
export class DoctorTodayComponent {
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly toastService = inject(ToastService);
  private readonly router = inject(Router);

  readonly loading = signal(true);
  readonly selectedPatient = signal<SelectedPatient | null>(null);
  readonly todaysAppointments = signal<Appointment[]>([]);

  private readonly user = inject(AuthService).currentUser;
  readonly faNumber = faNumber;
  readonly pendingCount = computed(() => this.todaysAppointments().filter((a) => a.status === 'pending').length);
  readonly boardRows = computed<ScheduleRow[]>(() => [
    {
      key: 0,
      name: this.user()?.full_name ?? '',
      photo: this.user()?.avatar_url,
      appointments: this.todaysAppointments()
    }
  ]);

  /** A tile on the strip brings its row into view. */
  reveal(appointment: Appointment): void {
    document.getElementById(`visit-${appointment.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  constructor() {
    this.load();
  }

  private load(): void {
    this.appointmentsService.doctorAppointments().subscribe((appointments) => {
      this.todaysAppointments.set(
        appointments
          .filter((a) => isToday(a.scheduled_at))
          .sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))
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
