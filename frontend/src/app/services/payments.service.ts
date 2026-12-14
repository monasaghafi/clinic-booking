import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Payment, PaymentInitiatePayload, PaymentVerifyPayload } from '../models/models';

@Injectable({ providedIn: 'root' })
export class PaymentsService {
  constructor(private http: HttpClient) {}

  // Step 1: create a pending payment for an appointment. With a real gateway
  // the response has a redirect_url to send the patient to; the mock
  // gateway has none.
  initiatePayment(payload: PaymentInitiatePayload): Observable<Payment> {
    return this.http.post<Payment>(`${environment.apiUrl}/payments/initiate`, payload);
  }

  // Step 2 (mock gateway): confirm the payment right away.
  confirmPayment(paymentId: number): Observable<Payment> {
    return this.http.post<Payment>(`${environment.apiUrl}/payments/${paymentId}/confirm`, {});
  }

  // Called by the payment callback page with the Authority/Status query
  // parameters the gateway (ZarinPal) sent the patient back with.
  verifyPayment(payload: PaymentVerifyPayload): Observable<Payment> {
    return this.http.post<Payment>(`${environment.apiUrl}/payments/verify`, payload);
  }

  myPayments(): Observable<Payment[]> {
    return this.http.get<Payment[]>(`${environment.apiUrl}/payments/me`);
  }
}
