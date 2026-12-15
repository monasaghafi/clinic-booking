import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';

import { PaymentComponent } from './payment.component';
import { BookingFlowService } from './booking-flow.service';
import { environment } from '../../../environments/environment';
import { makeDoctor, makeService, makeUser } from '../../testing';

describe('PaymentComponent', () => {
  let fixture: ComponentFixture<PaymentComponent>;
  let component: PaymentComponent;
  let http: HttpTestingController;
  let router: Router;
  const doctor = makeDoctor();
  const appointment = {
    id: 5, doctor_id: doctor.id, patient_id: 1, patient: makeUser(),
    scheduled_at: '2026-12-20T09:00:00', duration_minutes: 30, status: 'pending'
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PaymentComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    const flow = TestBed.inject(BookingFlowService);
    flow.setDoctor(doctor);
    flow.setSlot({ start: '2026-12-20T09:00:00', end: '2026-12-20T09:30:00' });

    fixture = TestBed.createComponent(PaymentComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('doctor', doctor);
    fixture.detectChanges();
  });

  afterEach(() => http.verify());

  function book() {
    component.submit();
    const req = http.expectOne(`${environment.apiUrl}/appointments`);
    expect(req.request.body.scheduled_at).toBe('2026-12-20T09:00:00');
    req.flush(appointment);
  }

  it('pay at clinic: books and shows the ticket without any payment', () => {
    component.selectPayMethod('clinic');
    book();
    expect(router.navigate).toHaveBeenCalledWith(
      ['/patient', 'appointments', 5, 'ticket'],
      jasmine.objectContaining({ state: jasmine.objectContaining({ payment: null }) })
    );
  });

  it('mock gateway: pays right away and shows the ticket', () => {
    book();
    http.expectOne(`${environment.apiUrl}/payments/initiate`)
      .flush({ id: 11, appointment_id: 5, status: 'pending', redirect_url: null });
    http.expectOne(`${environment.apiUrl}/payments/11/confirm`)
      .flush({ id: 11, appointment_id: 5, status: 'paid' });
    expect(router.navigate).toHaveBeenCalledWith(
      ['/patient', 'appointments', 5, 'ticket'],
      jasmine.objectContaining({ state: jasmine.objectContaining({ payment: jasmine.objectContaining({ status: 'paid' }) }) })
    );
  });

  it('real gateway: sends the patient to the payment page', () => {
    const redirect = spyOn(component, 'redirectTo');
    book();
    http.expectOne(`${environment.apiUrl}/payments/initiate`).flush({
      id: 11, appointment_id: 5, status: 'pending',
      redirect_url: 'https://sandbox.zarinpal.com/pg/StartPay/A1'
    });
    expect(redirect).toHaveBeenCalledWith('https://sandbox.zarinpal.com/pg/StartPay/A1');
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('re-enables the button when booking fails', () => {
    component.submit();
    http.expectOne(`${environment.apiUrl}/appointments`)
      .flush({ detail: 'taken' }, { status: 409, statusText: 'Conflict' });
    expect(component.submitting()).toBeFalse();
  });

  it('books the chosen service and charges its price', () => {
    const service = makeService({ effective_price: 1200000 });
    TestBed.inject(BookingFlowService).service.set(service);
    expect(component.amount()).toBe(1200000);
    component.selectPayMethod('clinic');
    component.submit();
    const req = http.expectOne(`${environment.apiUrl}/appointments`);
    expect(req.request.body.service_id).toBe(service.id);
    req.flush(appointment);
  });

  it('a plain visit sends no service and uses the doctor price', () => {
    expect(component.amount()).toBe(doctor.visit_price);
    component.selectPayMethod('clinic');
    component.submit();
    const req = http.expectOne(`${environment.apiUrl}/appointments`);
    expect(req.request.body.service_id).toBeUndefined();
    req.flush(appointment);
  });
});
