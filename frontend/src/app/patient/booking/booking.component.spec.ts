import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';

import { BookingComponent } from './booking.component';
import { BookingFlowService } from './booking-flow.service';
import { environment } from '../../../environments/environment';
import { makeDoctor, makeService } from '../../testing';

describe('BookingComponent', () => {
  let fixture: ComponentFixture<BookingComponent>;
  let component: BookingComponent;
  let http: HttpTestingController;
  const doctor = makeDoctor();
  const echo = makeService({ id: 31, name: 'اکو' });
  const ecg = makeService({ id: 32, name: 'نوار قلب', effective_duration: 15 });
  const servicesUrl = `${environment.apiUrl}/doctors/${doctor.id}/services`;
  const isAvailability = (r: { url: string }) => r.url === `${environment.apiUrl}/doctors/${doctor.id}/availability`;

  function create(serviceParam?: string) {
    TestBed.configureTestingModule({
      imports: [BookingComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    http = TestBed.inject(HttpTestingController);
    TestBed.inject(BookingFlowService).reset();
    fixture = TestBed.createComponent(BookingComponent);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('doctor', doctor);
    if (serviceParam) {
      fixture.componentRef.setInput('service', serviceParam);
    }
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('a doctor without services books a plain visit right away', () => {
    create();
    http.expectOne(servicesUrl).flush([]);
    const req = http.expectOne(isAvailability);
    expect(req.request.params.has('service_id')).toBeFalse();
    req.flush([{ start: '2030-01-01T09:00:00', end: '2030-01-01T09:30:00' }]);
    component.pickSlot(component.slots()[0]);
    expect(component.canContinue()).toBeTrue();
  });

  it('with services, slots load only after a service is picked, sized for it', () => {
    create();
    http.expectOne(servicesUrl).flush([echo, ecg]);
    http.expectNone(isAvailability);
    expect(component.needsService()).toBeTrue();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.service').length).toBe(2);

    component.pickService(ecg);
    const req = http.expectOne(isAvailability);
    expect(req.request.params.get('service_id')).toBe('32');
    req.flush([{ start: '2030-01-01T09:00:00', end: '2030-01-01T09:15:00' }]);
    expect(component.canContinue()).toBeFalse();
    component.pickSlot(component.slots()[0]);
    expect(component.canContinue()).toBeTrue();
  });

  it('?service= preselects that service', () => {
    create('31');
    http.expectOne(servicesUrl).flush([echo, ecg]);
    expect(component.selectedService()?.id).toBe(31);
    expect(http.expectOne(isAvailability).request.params.get('service_id')).toBe('31');
  });

  it('switching service drops the picked slot', () => {
    create('31');
    http.expectOne(servicesUrl).flush([echo, ecg]);
    http.expectOne(isAvailability).flush([{ start: '2030-01-01T09:00:00', end: '2030-01-01T10:00:00' }]);
    component.pickSlot(component.slots()[0]);
    component.pickService(ecg);
    http.expectOne(isAvailability).flush([]);
    expect(component.selectedSlot()).toBeNull();
  });
});
