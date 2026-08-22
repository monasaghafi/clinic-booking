import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Appointment, AppointmentCreatePayload, AppointmentStatus } from '../models/models';

@Injectable({ providedIn: 'root' })
export class AppointmentsService {
  constructor(private http: HttpClient) {}

  bookAppointment(payload: AppointmentCreatePayload): Observable<Appointment> {
    return this.http.post<Appointment>(`${environment.apiUrl}/appointments`, payload);
  }

  myAppointments(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${environment.apiUrl}/appointments/me`);
  }

  doctorAppointments(): Observable<Appointment[]> {
    return this.http.get<Appointment[]>(`${environment.apiUrl}/appointments/doctor-view`);
  }

  // Backend takes new_status as a query param, not a JSON body.
  updateStatus(appointmentId: number, newStatus: AppointmentStatus): Observable<Appointment> {
    const params = new HttpParams().set('new_status', newStatus);
    return this.http.patch<Appointment>(
      `${environment.apiUrl}/appointments/${appointmentId}/status`,
      {},
      { params }
    );
  }

  // Open to patient (own appointment) or doctor (own appointment); the
  // backend also blocks cancelling an already-completed/cancelled one.
  cancelAppointment(appointmentId: number): Observable<Appointment> {
    return this.http.post<Appointment>(
      `${environment.apiUrl}/appointments/${appointmentId}/cancel`,
      {}
    );
  }
}
