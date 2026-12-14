import { TestBed } from '@angular/core/testing';
import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';

import { AuthService } from './auth.service';
import { authInterceptor } from '../interceptors/auth.interceptor';
import { environment } from '../../environments/environment';
import { makeUser } from '../testing';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    service = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
  });

  it('logs in with a form-encoded body, stores the token and loads the user', () => {
    service.login('a@b.com', 'pw 123').subscribe();

    const loginReq = http.expectOne(`${environment.apiUrl}/auth/login`);
    expect(loginReq.request.method).toBe('POST');
    expect(loginReq.request.headers.get('Content-Type')).toBe('application/x-www-form-urlencoded');
    expect(loginReq.request.body).toBe('username=a%40b.com&password=pw+123');
    loginReq.flush({ access_token: 'tok', token_type: 'bearer' });

    expect(service.getToken()).toBe('tok');

    const meReq = http.expectOne(`${environment.apiUrl}/auth/me`);
    expect(meReq.request.headers.get('Authorization')).toBe('Bearer tok');
    meReq.flush(makeUser());

    expect(service.isLoggedIn()).toBeTrue();
    expect(service.currentUser()?.full_name).toBe('Patient One');
  });

  it('logout clears the token and the user', () => {
    localStorage.setItem('clinic_access_token', 'tok');
    service.fetchCurrentUser().subscribe();
    http.expectOne(`${environment.apiUrl}/auth/me`).flush(makeUser());

    service.logout();

    expect(service.getToken()).toBeNull();
    expect(service.isLoggedIn()).toBeFalse();
  });

  it('updateProfile keeps the current user in sync', () => {
    service.updateProfile({ phone: '0912' }).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/auth/me`);
    expect(req.request.method).toBe('PATCH');
    req.flush(makeUser({ phone: '0912' }));
    expect(service.currentUser()?.phone).toBe('0912');
  });

  it('sends no Authorization header without a token', () => {
    service.register({ email: 'n@b.com', password: 'x', full_name: 'N' }).subscribe();
    const req = http.expectOne(`${environment.apiUrl}/auth/register`);
    expect(req.request.headers.has('Authorization')).toBeFalse();
    req.flush(makeUser());
  });

  it('reads a token saved by an earlier visit (survives a page reload)', () => {
    localStorage.setItem('clinic_access_token', 'saved-token');
    expect(service.getToken()).toBe('saved-token');
    service.logout();
    expect(localStorage.getItem('clinic_access_token')).toBeNull();
    expect(service.getToken()).toBeNull();
  });
});
