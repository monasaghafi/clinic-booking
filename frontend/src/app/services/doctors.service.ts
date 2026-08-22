import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { Doctor, AvailableSlot, DoctorProfileUpdatePayload } from '../models/models';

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
}
