import { FaNumberPipe, FaDatePipe } from '../../shared/fa-format';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';

import { Router } from '@angular/router';
import { map, of, switchMap } from 'rxjs';

import { AppointmentsService } from '../../services/appointments.service';
import { PaymentsService } from '../../services/payments.service';
import { Doctor, Payment } from '../../models/models';
import { BookingFlowService, PayMethod } from './booking-flow.service';
import { ToastService } from '../../shared/toast/toast.service';
import { visitTypeLabel } from '../../shared/visit-type/visit-type-tag.component';
import { IconComponent } from '../../shared/icon/icon.component';

@Component({
  selector: 'app-payment',
  standalone: true,
  imports: [FaNumberPipe, FaDatePipe, IconComponent],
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
  readonly service = computed(() => this.bookingFlow.service());
  readonly visitTypeName = computed(() => visitTypeLabel(this.bookingFlow.visitType()));
  readonly amount = computed(() => this.service()?.effective_price ?? this.doctor().visit_price);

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
        reason: this.bookingFlow.reason() || undefined,
        service_id: this.service()?.id,
        visit_type: this.bookingFlow.visitType()
      })
      .pipe(
        switchMap((appointment) => {
          if (payMethod === 'clinic') {
            return of({ appointment, payment: null as Payment | null });
          }
          return this.paymentsService.initiatePayment({ appointment_id: appointment.id }).pipe(
            switchMap((payment) =>
              // A real gateway (ZarinPal) returns a payment page to send the
              // patient to; it sends them back to /patient/payment/callback.
              // The mock gateway has no page, so confirm right away.
              payment.redirect_url
                ? of({ appointment, payment })
                : this.paymentsService
                    .confirmPayment(payment.id)
                    .pipe(map((confirmed) => ({ appointment, payment: confirmed as Payment | null })))
            )
          );
        })
      )
      .subscribe({
        next: ({ appointment, payment }) => {
          if (payment?.redirect_url) {
            this.bookingFlow.reset();
            this.redirectTo(payment.redirect_url);
            return;
          }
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

  /** Full page navigation to the payment gateway (overridable in tests). */
  redirectTo(url: string): void {
    window.location.assign(url);
  }
}
