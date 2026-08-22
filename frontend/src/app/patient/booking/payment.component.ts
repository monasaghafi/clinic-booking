import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { DatePipe, DecimalPipe } from '@angular/common';
import { Router } from '@angular/router';
import { switchMap } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { PaymentsService } from '../../services/payments.service';
import { Doctor, Payment } from '../../models/models';
import { BookingFlowService, PayMethod } from './booking-flow.service';
import { ToastService } from '../../shared/toast/toast.service';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [DatePipe, DecimalPipe],
  templateUrl: './payment.component.html',
  styleUrl: './payment.component.scss'
})
export class PaymentComponent implements OnInit {
  private readonly appointmentsService = inject(AppointmentsService);
  private readonly paymentsService = inject(PaymentsService);
  private readonly toastService = inject(ToastService);
  readonly router = inject(Router);
  readonly bookingFlow = inject(BookingFlowService);

  readonly doctor = input.required<Doctor>();
  readonly submitting = signal(false);

  readonly slot = computed(() => this.bookingFlow.slot());
  readonly payMethod = computed(() => this.bookingFlow.payMethod());

  ngOnInit(): void {
    if (!this.slot() || this.bookingFlow.doctor()?.id !== this.doctor().id) {
      this.router.navigate(['/patient', 'doctors', this.doctor().id]);
    }
  }

  selectPayMethod(method: PayMethod): void {
    this.bookingFlow.setPayMethod(method);
  }

  submit(): void {
    const slot = this.slot();
    if (!slot || this.submitting()) {
      return;
    }

    this.submitting.set(true);
    const payMethod = this.payMethod();

    this.appointmentsService
      .bookAppointment({
        doctor_id: this.doctor().id,
        scheduled_at: slot.start,
        reason: this.bookingFlow.reason() || undefined
      })
      .pipe(
        switchMap((appointment) => {
          if (payMethod === 'clinic') {
            return [{ appointment, payment: null as Payment | null }];
          }
          return this.paymentsService
            .initiatePayment({ appointment_id: appointment.id })
            .pipe(
              switchMap((payment) => this.paymentsService.confirmPayment(payment.id)),
              switchMap((payment) => [{ appointment, payment }])
            );
        })
      )
      .subscribe({
        next: ({ appointment, payment }) => {
          const doctor = this.doctor();
          this.bookingFlow.reset();
          this.router.navigate(['/patient', 'appointments', appointment.id, 'ticket'], {
            state: { appointment, doctor, payment }
          });
        },
        error: () => {
          this.submitting.set(false);
          this.toastService.show('ثبت نوبت با خطا مواجه شد. دوباره تلاش کنید.', 'error');
        }
      });
  }
}
