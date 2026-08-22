import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Doctor,
  AvailableSlot,
  DoctorProfileUpdatePayload,
  Schedule,
  ScheduleCreatePayload,
  ScheduleUpdatePayload
} from '../models/models';

@Injectable({ providedIn: 'root' })
export class DoctorsService {
  constructor(private http: HttpClient) {}

  listDoctors(specialtyId?: number): Observable<Doctor[]> {
    let params = new HttpParams();
    if (specialtyId) {
      params = params.set('specialty_id', specialtyId);
    }
    return this.http.get<Doctor[]>(`${environment.apiUrl}/doctors`, { params });
  }

  getDoctor(id: number): Observable<Doctor> {
    return this.http.get<Doctor>(`${environment.apiUrl}/doctors/${id}`);
  }

  getAvailability(doctorId: number, targetDate: string): Observable<AvailableSlot[]> {
    // targetDate format: 'YYYY-MM-DD'
    const params = new HttpParams().set('target_date', targetDate);
    return this.http.get<AvailableSlot[]>(
      `${environment.apiUrl}/doctors/${doctorId}/availability`,
      { params }
    );
  }

  // Doctor-only: edit own clinical profile (bio/visit duration/price).
  // Specialty reassignment stays admin-only, so it's not part of this payload.
  updateMyProfile(payload: DoctorProfileUpdatePayload): Observable<Doctor> {
    return this.http.patch<Doctor>(`${environment.apiUrl}/doctors/me`, payload);
  }

  listMySchedules(): Observable<Schedule[]> {
    return this.http.get<Schedule[]>(`${environment.apiUrl}/doctors/me/schedules`);
  }

  addMySchedule(payload: ScheduleCreatePayload): Observable<Schedule> {
    return this.http.post<Schedule>(`${environment.apiUrl}/doctors/me/schedules`, payload);
  }

  updateMySchedule(scheduleId: number, payload: ScheduleUpdatePayload): Observable<Schedule> {
    return this.http.patch<Schedule>(
      `${environment.apiUrl}/doctors/me/schedules/${scheduleId}`,
      payload
    );
  }

  deleteMySchedule(scheduleId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/doctors/me/schedules/${scheduleId}`);
  }
}
