import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import {
  Specialty,
  SpecialtyCreatePayload,
  SpecialtyUpdatePayload,
  Doctor,
  DoctorCreatePayload,
  DoctorAdminUpdatePayload,
  Schedule,
  ScheduleCreatePayload,
  ScheduleUpdatePayload,
  Appointment,
  AppointmentStatus,
  AdminStats,
  ClinicSettings,
  ClinicSettingsUpdatePayload,
  Service,
  ServiceAdminCreatePayload,
  ServicePayload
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

  updateSpecialty(specialtyId: number, payload: SpecialtyUpdatePayload): Observable<Specialty> {
    return this.http.patch<Specialty>(
      `${environment.apiUrl}/admin/specialties/${specialtyId}`,
      payload
    );
  }

  deleteSpecialty(specialtyId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/admin/specialties/${specialtyId}`);
  }

  // Unlike DoctorsService.listDoctors() (public, active-only), this also
  // returns deactivated doctors so the admin can reactivate them.
  listDoctorsAdmin(): Observable<Doctor[]> {
    return this.http.get<Doctor[]>(`${environment.apiUrl}/admin/doctors`);
  }

  createDoctor(payload: DoctorCreatePayload): Observable<Doctor> {
    return this.http.post<Doctor>(`${environment.apiUrl}/admin/doctors`, payload);
  }

  updateDoctor(doctorId: number, payload: DoctorAdminUpdatePayload): Observable<Doctor> {
    return this.http.patch<Doctor>(`${environment.apiUrl}/admin/doctors/${doctorId}`, payload);
  }

  listSchedules(doctorId: number): Observable<Schedule[]> {
    return this.http.get<Schedule[]>(`${environment.apiUrl}/admin/doctors/${doctorId}/schedules`);
  }

  addSchedule(doctorId: number, payload: ScheduleCreatePayload): Observable<Schedule> {
    return this.http.post<Schedule>(
      `${environment.apiUrl}/admin/doctors/${doctorId}/schedules`,
      payload
    );
  }

  updateSchedule(
    doctorId: number,
    scheduleId: number,
    payload: ScheduleUpdatePayload
  ): Observable<Schedule> {
    return this.http.patch<Schedule>(
      `${environment.apiUrl}/admin/doctors/${doctorId}/schedules/${scheduleId}`,
      payload
    );
  }

  deleteSchedule(doctorId: number, scheduleId: number): Observable<void> {
    return this.http.delete<void>(
      `${environment.apiUrl}/admin/doctors/${doctorId}/schedules/${scheduleId}`
    );
  }

  listAllAppointments(status?: AppointmentStatus): Observable<Appointment[]> {
    let params = new HttpParams();
    if (status) {
      params = params.set('status', status);
    }
    return this.http.get<Appointment[]>(`${environment.apiUrl}/admin/appointments`, { params });
  }

  getStats(): Observable<AdminStats> {
    return this.http.get<AdminStats>(`${environment.apiUrl}/admin/stats`);
  }

  listServices(doctorId?: number): Observable<Service[]> {
    let params = new HttpParams();
    if (doctorId) {
      params = params.set('doctor_id', doctorId);
    }
    return this.http.get<Service[]>(`${environment.apiUrl}/admin/services`, { params });
  }

  createService(payload: ServiceAdminCreatePayload): Observable<Service> {
    return this.http.post<Service>(`${environment.apiUrl}/admin/services`, payload);
  }

  updateService(serviceId: number, payload: ServicePayload): Observable<Service> {
    return this.http.patch<Service>(`${environment.apiUrl}/admin/services/${serviceId}`, payload);
  }

  deleteService(serviceId: number): Observable<void> {
    return this.http.delete<void>(`${environment.apiUrl}/admin/services/${serviceId}`);
  }

  updateSettings(payload: ClinicSettingsUpdatePayload): Observable<ClinicSettings> {
    return this.http.put<ClinicSettings>(`${environment.apiUrl}/admin/settings`, payload);
  }
}
