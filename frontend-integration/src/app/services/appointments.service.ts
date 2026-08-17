import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Appointment, AppointmentCreatePayload } from '../models/models';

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
}
