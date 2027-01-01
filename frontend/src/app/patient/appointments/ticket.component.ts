import { visitTypeLabel } from '../../shared/visit-type/visit-type-tag.component';
import { Component, OnInit, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { DoctorsService } from '../../services/doctors.service';
import { PaymentsService } from '../../services/payments.service';
import { Appointment, Doctor, Payment } from '../../models/models';
import { TicketCardComponent } from '../../shared/ticket-card/ticket-card.component';
import { IconComponent } from '../../shared/icon/icon.component';
import { EmptyStateComponent } from '../../shared/empty-state/empty-state.component';

@Component({
  selector: 'app-ticket',
  standalone: true,
  imports: [TicketCardComponent, IconComponent, EmptyStateComponent],
  templateUrl: './ticket.component.html',
  styleUrl: './ticket.component.scss'
})
export class TicketComponent implements OnInit {
  readonly visitTypeName = visitTypeLabel;

  private readonly appointmentsService = inject(AppointmentsService);
  private readonly doctorsService = inject(DoctorsService);
  private readonly paymentsService = inject(PaymentsService);
  readonly router = inject(Router);

  readonly id = input.required<string>();

  readonly appointment = signal<Appointment | null>(null);
  readonly doctor = signal<Doctor | null>(null);
  readonly payment = signal<Payment | null>(null);
  readonly loading = signal(true);

  ngOnInit(): void {
    const appointmentId = Number(this.id());
    const state = history.state as Record<string, any> | null;

    if (state?.['appointment']?.id === appointmentId) {
      this.appointment.set(state['appointment']);
      this.doctor.set(state['doctor']);
      this.payment.set(state['payment'] ?? null);
      this.loading.set(false);
      return;
    }

    // Hard refresh on the ticket URL: no GET /appointments/{id} exists, so
    // refetch the list and find this one, then look up the doctor/payment.
    forkJoin({
      appointments: this.appointmentsService.myAppointments(),
      payments: this.paymentsService.myPayments()
    }).subscribe(({ appointments, payments }) => {
      const appointment = appointments.find((a) => a.id === appointmentId) ?? null;
      this.appointment.set(appointment);
      this.payment.set(payments.find((p) => p.appointment_id === appointmentId) ?? null);

      if (appointment) {
        this.doctorsService.getDoctor(appointment.doctor_id).subscribe((doctor) => {
          this.doctor.set(doctor);
          this.loading.set(false);
        });
      } else {
        this.loading.set(false);
      }
    });
  }

  bookAnother(): void {
    this.router.navigate(['/patient', 'doctors']);
  }

  viewAppointments(): void {
    this.router.navigate(['/patient', 'appointments']);
  }
}
