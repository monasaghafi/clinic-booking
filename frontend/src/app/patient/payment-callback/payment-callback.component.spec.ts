import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';

import { PaymentCallbackComponent } from './payment-callback.component';
import { environment } from '../../../environments/environment';

describe('PaymentCallbackComponent', () => {
  let http: HttpTestingController;
  let router: Router;

  function create(query: Record<string, string>) {
    TestBed.configureTestingModule({
      imports: [PaymentCallbackComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(query) } } }
      ]
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);
    const fixture = TestBed.createComponent(PaymentCallbackComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('verifies the payment and opens the ticket', () => {
    create({ Authority: 'A1', Status: 'OK' });
    const req = http.expectOne(`${environment.apiUrl}/payments/verify`);
    expect(req.request.body).toEqual({ authority: 'A1', status: 'OK' });
    req.flush({ id: 3, appointment_id: 5, status: 'paid' });
    expect(router.navigate).toHaveBeenCalledWith(['/patient', 'appointments', 5, 'ticket'], { replaceUrl: true });
  });

  it('shows the failure and offers a retry for the same appointment', () => {
    const fixture = create({ Authority: 'A1', Status: 'NOK' });
    http.expectOne(`${environment.apiUrl}/payments/verify`)
      .flush({ detail: 'Payment was not completed' }, { status: 400, statusText: 'Bad Request' });
    http.expectOne(`${environment.apiUrl}/payments/me`)
      .flush([{ id: 3, appointment_id: 5, transaction_id: 'A1', status: 'failed' }]);
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.state()).toBe('failed');
    expect(component.appointmentId()).toBe(5);
    expect(fixture.nativeElement.textContent).toContain('پرداخت انجام نشد');

    const redirect = spyOn(component, 'redirectTo');
    component.retry();
    http.expectOne(`${environment.apiUrl}/payments/initiate`)
      .flush({ id: 4, appointment_id: 5, status: 'pending', redirect_url: 'https://gw/StartPay/A2' });
    expect(redirect).toHaveBeenCalledWith('https://gw/StartPay/A2');
  });

  it('handles a callback without an Authority', () => {
    const fixture = create({});
    expect(fixture.componentInstance.state()).toBe('invalid');
  });
});
