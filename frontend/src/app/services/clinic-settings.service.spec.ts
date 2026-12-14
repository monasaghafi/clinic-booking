import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, UrlTree, provideRouter } from '@angular/router';

import { ClinicSettingsService } from './clinic-settings.service';
import { singleDoctorRedirectGuard } from '../guards/single-doctor.guard';
import { environment } from '../../environments/environment';
import { makeDoctor } from '../testing';

describe('ClinicSettingsService', () => {
  let service: ClinicSettingsService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
    service = TestBed.inject(ClinicSettingsService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  const runGuard = () => TestBed.runInInjectionContext(() => singleDoctorRedirectGuard({} as any, {} as any));

  it('defaults to a multi-doctor clinic', () => {
    expect(service.isSingleDoctor()).toBeFalse();
    expect(service.clinicName()).toBe('کلینیک آنلاین');
    expect(runGuard()).toBeTrue();
  });

  it('single-doctor mode exposes the doctor and skips the doctor list', () => {
    service.load().subscribe();
    http.expectOne(`${environment.apiUrl}/settings`).flush({
      mode: 'single_doctor', clinic_name: 'مطب دکتر تست', primary_doctor: makeDoctor({ id: 9 })
    });
    expect(service.isSingleDoctor()).toBeTrue();
    expect(service.primaryDoctor()?.id).toBe(9);
    expect(service.clinicName()).toBe('مطب دکتر تست');
    const tree = runGuard() as UrlTree;
    expect(TestBed.inject(Router).serializeUrl(tree)).toBe('/patient/doctors/9');
  });

  it('keeps defaults when the API cannot be reached', () => {
    let done = false;
    service.load().subscribe(() => (done = true));
    http.expectOne(`${environment.apiUrl}/settings`).flush(null, { status: 0, statusText: 'Unknown' });
    expect(done).toBeTrue();
    expect(service.isSingleDoctor()).toBeFalse();
  });
});
