import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';

import { PaymentsService } from '../../services/payments.service';
import { IconComponent } from '../../shared/icon/icon.component';

type CallbackState = 'verifying' | 'failed' | 'invalid';

/**
 * The payment gateway (ZarinPal) sends the patient back here with
 * ?Authority=...&Status=OK|NOK. We ask the backend to verify the payment and
 * then show the ticket, or offer to try again if it didn't go through.
 */
@Component({
  selector: 'app-payment-callback',
  standalone: true,
  imports: [IconComponent],
  templateUrl: './payment-callback.component.html',
  styleUrl: './payment-callback.component.scss'
})
export class PaymentCallbackComponent implements OnInit {
  private readonly route = inject(ActivatedRoute);
  private readonly paymentsService = inject(PaymentsService);
  readonly router = inject(Router);

  readonly state = signal<CallbackState>('verifying');
  readonly appointmentId = signal<number | null>(null);
  readonly retrying = signal(false);

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const authority = params.get('Authority');
    const status = params.get('Status') ?? '';

    if (!authority) {
      this.state.set('invalid');
      return;
    }

    this.paymentsService.verifyPayment({ authority, status }).subscribe({
      next: (payment) => {
        this.router.navigate(['/patient', 'appointments', payment.appointment_id, 'ticket'], {
          replaceUrl: true
        });
      },
      error: () => {
        this.state.set('failed');
        // Find which appointment this was, so the patient can retry paying.
        this.paymentsService.myPayments().subscribe((payments) => {
          const payment = payments.find((p) => p.transaction_id === authority);
          this.appointmentId.set(payment?.appointment_id ?? null);
        });
      }
    });
  }

  retry(): void {
    const appointmentId = this.appointmentId();
    if (appointmentId === null || this.retrying()) {
      return;
    }
    this.retrying.set(true);
    this.paymentsService.initiatePayment({ appointment_id: appointmentId }).subscribe({
      next: (payment) => {
        if (payment.redirect_url) {
          this.redirectTo(payment.redirect_url);
        } else {
          this.paymentsService.confirmPayment(payment.id).subscribe({
            next: () => this.router.navigate(['/patient', 'appointments', appointmentId, 'ticket']),
            error: () => this.retrying.set(false)
          });
        }
      },
      error: () => this.retrying.set(false)
    });
  }

  viewAppointments(): void {
    this.router.navigate(['/patient', 'appointments']);
  }

  /** Full page navigation to the payment gateway (overridable in tests). */
  redirectTo(url: string): void {
    window.location.assign(url);
  }
}
