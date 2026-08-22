import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Payment, PaymentInitiatePayload } from '../models/models';

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  constructor(private http: HttpClient) {}

  // Step 1: create a pending payment for an appointment and get a
  // transaction_id back (with a real gateway you'd also get a redirect_url
  // to send the patient to; the mock gateway skips that redirect step).
  initiatePayment(payload: PaymentInitiatePayload): Observable<Payment> {
    return this.http.post<Payment>(`${environment.apiUrl}/payments/initiate`, payload);
  }

  // Step 2: confirm the payment went through. With a real gateway this
  // would normally be called by your backend's own callback handler after
  // the gateway redirects back — here it's exposed directly so the mock
  // flow can be completed end-to-end from the frontend.
  confirmPayment(paymentId: number): Observable<Payment> {
    return this.http.post<Payment>(`${environment.apiUrl}/payments/${paymentId}/confirm`, {});
  }

  myPayments(): Observable<Payment[]> {
    return this.http.get<Payment[]>(`${environment.apiUrl}/payments/me`);
  }
}
