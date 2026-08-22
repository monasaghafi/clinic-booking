import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Specialty,
  SpecialtyCreatePayload,
  Doctor,
  DoctorCreatePayload,
  Schedule,
  ScheduleCreatePayload
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class AdminService {
  constructor(private http: HttpClient) {}

  listSpecialties(): Observable<Specialty[]> {
    return this.http.get<Specialty[]>(`${environment.apiUrl}/admin/specialties`);
  }

  createSpecialty(payload: SpecialtyCreatePayload): Observable<Specialty> {
    return this.http.post<Specialty>(`${environment.apiUrl}/admin/specialties`, payload);
  }

  createDoctor(payload: DoctorCreatePayload): Observable<Doctor> {
    return this.http.post<Doctor>(`${environment.apiUrl}/admin/doctors`, payload);
  }

  addSchedule(doctorId: number, payload: ScheduleCreatePayload): Observable<Schedule> {
    return this.http.post<Schedule>(
      `${environment.apiUrl}/admin/doctors/${doctorId}/schedules`,
      payload
    );
  }
}
