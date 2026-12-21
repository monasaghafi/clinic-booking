import { TestBed } from '@angular/core/testing';
import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { SERVER_API_URL, serverApiInterceptor } from './server-api.interceptor';
import { environment } from '../../environments/environment';

describe('serverApiInterceptor', () => {
  function setup(serverUrl?: string) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([serverApiInterceptor])),
        provideHttpClientTesting(),
        ...(serverUrl ? [{ provide: SERVER_API_URL, useValue: serverUrl }] : [])
      ]
    });
    return { http: TestBed.inject(HttpClient), ctrl: TestBed.inject(HttpTestingController) };
  }

  it('leaves browser requests alone', () => {
    const { http, ctrl } = setup();
    http.get(`${environment.apiUrl}/doctors`).subscribe();
    ctrl.expectOne(`${environment.apiUrl}/doctors`).flush([]);
    ctrl.verify();
  });

  it('sends server-render requests to the internal API address', () => {
    const { http, ctrl } = setup('http://backend:8000/');
    http.get(`${environment.apiUrl}/doctors/3`).subscribe();
    http.get('https://elsewhere.example/x').subscribe();
    ctrl.expectOne('http://backend:8000/doctors/3').flush({});
    ctrl.expectOne('https://elsewhere.example/x').flush({});
    ctrl.verify();
  });
});
