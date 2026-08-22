import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environment';
import { MedicalRecord, MedicalRecordCreatePayload, MedicalRecordUpdatePayload } from '../models/models';

@Injectable({ providedIn: 'root' })
export class MedicalRecordsService {
  constructor(private http: HttpClient) {}

  // Doctor-only: create a new medical record for a patient
  createRecord(payload: MedicalRecordCreatePayload): Observable<MedicalRecord> {
    return this.http.post<MedicalRecord>(`${environment.apiUrl}/medical-records`, payload);
  }

  // Doctor-only: patch an existing record (only send the fields that changed)
  updateRecord(recordId: number, payload: MedicalRecordUpdatePayload): Observable<MedicalRecord> {
    return this.http.patch<MedicalRecord>(
      `${environment.apiUrl}/medical-records/${recordId}`,
      payload
    );
  }

  // Patient-only: view their own records (staff-only notes are filtered out server-side)
  myRecords(): Observable<MedicalRecord[]> {
    return this.http.get<MedicalRecord[]>(`${environment.apiUrl}/medical-records/me`);
  }

  // Doctor/Admin-only: full history for a given patient, including staff-only notes
  patientHistory(patientId: number): Observable<MedicalRecord[]> {
    return this.http.get<MedicalRecord[]>(
      `${environment.apiUrl}/medical-records/patient/${patientId}`
    );
  }
}
