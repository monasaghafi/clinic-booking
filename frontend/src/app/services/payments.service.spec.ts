import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { PaymentsService } from './payments.service';
import { environment } from '../../environments/environment';

describe('PaymentsService', () => {
  let service: PaymentsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(PaymentsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('calls the initiate, confirm and verify endpoints', () => {
    service.initiatePayment({ appointment_id: 3 }).subscribe();
    const initiate = http.expectOne(`${environment.apiUrl}/payments/initiate`);
    expect(initiate.request.body).toEqual({ appointment_id: 3 });
    initiate.flush({});

    service.confirmPayment(9).subscribe();
    http.expectOne(`${environment.apiUrl}/payments/9/confirm`).flush({});

    service.verifyPayment({ authority: 'A1', status: 'OK' }).subscribe();
    const verify = http.expectOne(`${environment.apiUrl}/payments/verify`);
    expect(verify.request.method).toBe('POST');
    expect(verify.request.body).toEqual({ authority: 'A1', status: 'OK' });
    verify.flush({});
  });
});
