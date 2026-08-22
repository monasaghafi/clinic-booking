import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { environment } from '../../environments/environment';
import { RegisterPayload, TokenResponse, User, ProfileUpdatePayload } from '../models/models';

const TOKEN_KEY = 'clinic_access_token';

@Injectable({ providedIn: 'root' })
export class AuthService {
  // Simple signal holding the currently logged-in user; components can reactively read it
  private currentUserSignal = signal<User | null>(null);
  readonly currentUser = this.currentUserSignal.asReadonly();
  readonly isLoggedIn = computed(() => this.currentUserSignal() !== null);

  constructor(private http: HttpClient) {}

  register(payload: RegisterPayload): Observable<User> {
    return this.http.post<User>(`${environment.apiUrl}/auth/register`, payload);
  }

  login(email: string, password: string): Observable<TokenResponse> {
    // Important: the backend uses OAuth2PasswordRequestForm, which expects
    // application/x-www-form-urlencoded data, not JSON.
    const body = new URLSearchParams();
    body.set('username', email);
    body.set('password', password);

    return this.http
      .post<TokenResponse>(`${environment.apiUrl}/auth/login`, body.toString(), {
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      })
      .pipe(
        tap((res) => {
          localStorage.setItem(TOKEN_KEY, res.access_token);
          this.fetchCurrentUser().subscribe();
        })
      );
  }

  fetchCurrentUser(): Observable<User> {
    return this.http
      .get<User>(`${environment.apiUrl}/auth/me`)
      .pipe(tap((user) => this.currentUserSignal.set(user)));
  }

  // Works for any role — updates whichever fields are passed (all optional).
  // Keeps the local currentUser signal in sync so the UI reflects the
  // change immediately without needing a separate re-fetch.
  updateProfile(payload: ProfileUpdatePayload): Observable<User> {
    return this.http
      .patch<User>(`${environment.apiUrl}/auth/me`, payload)
      .pipe(tap((user) => this.currentUserSignal.set(user)));
  }

  logout(): void {
    localStorage.removeItem(TOKEN_KEY);
    this.currentUserSignal.set(null);
  }

  getToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }
}
