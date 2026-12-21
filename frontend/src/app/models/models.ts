// These interfaces mirror schemas.py on the backend exactly.
// Whenever a field is added/removed on the backend, update it here too.

export type UserRole = 'patient' | 'doctor' | 'admin';
export type AppointmentStatus = 'pending' | 'confirmed' | 'completed' | 'cancelled';

export interface User {
  id: number;
  email: string;
  full_name: string;
  phone?: string | null;
  role: UserRole;
  is_active: boolean;
  date_of_birth?: string | null;
  gender?: 'male' | 'female' | 'prefer_not_to_say' | null;
  address?: string | null;
  national_id?: string | null;
  avatar_url?: string | null;
}

export interface RegisterPayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
}

export interface TokenResponse {
  access_token: string;
  token_type: string;
}

export interface Specialty {
  id: number;
  name: string;
  description?: string | null;
}

export interface Doctor {
  id: number;
  bio?: string | null;
  visit_duration_minutes: number;
  visit_price: number;
  user: User;
  specialty: Specialty;
}

export interface SpecialtyCreatePayload {
  name: string;
  description?: string;
}

export interface SpecialtyUpdatePayload {
  name?: string;
  description?: string;
}

export interface DoctorAdminUpdatePayload {
  specialty_id?: number;
  bio?: string;
  visit_duration_minutes?: number;
  visit_price?: number;
  is_active?: boolean;
  avatar_url?: string; // '' removes the photo
}

export interface AdminStats {
  total_patients: number;
  total_doctors: number;
  total_specialties: number;
  appointments_today: number;
  pending_appointments: number;
  confirmed_appointments: number;
  total_revenue: number;
}

export interface DoctorCreatePayload {
  email: string;
  password: string;
  full_name: string;
  phone?: string;
  specialty_id: number;
  bio?: string;
  visit_duration_minutes?: number;
  visit_price?: number;
}

// day_of_week: 0=Monday .. 6=Sunday (matches the backend's Python weekday() convention).
// start_time/end_time are 'HH:MM' or 'HH:MM:SS' strings.
export interface ScheduleCreatePayload {
  day_of_week: number;
  start_time: string;
  end_time: string;
}

export interface ScheduleUpdatePayload {
  day_of_week?: number;
  start_time?: string;
  end_time?: string;
}

export interface Schedule extends ScheduleCreatePayload {
  id: number;
}

export interface AvailableSlot {
  start: string; // ISO datetime string
  end: string;
}

export type VisitType = 'in_person' | 'online';

export interface AppointmentCreatePayload {
  doctor_id: number;
  scheduled_at: string; // ISO datetime string, e.g. "2026-08-24T09:00:00"
  visit_type?: VisitType;
  reason?: string;
  service_id?: number;
}

// ---------- Services (what a doctor offers, each bookable on its own) ----------
export interface Service {
  id: number;
  doctor_id: number;
  name: string;
  description?: string | null;
  // null = same as the doctor's visit duration / price
  duration_minutes?: number | null;
  price?: number | null;
  // What the patient actually gets (the service's own value or the doctor's).
  effective_duration: number;
  effective_price: number;
  is_active: boolean;
  sort_order: number;
}

export interface ServicePayload {
  name?: string;
  description?: string | null;
  duration_minutes?: number | null;
  price?: number | null;
  is_active?: boolean;
  sort_order?: number;
}

export interface ServiceAdminCreatePayload extends ServicePayload {
  doctor_id: number;
  name: string;
}

// ---------- Clinic settings ----------
// multi_doctor: a clinic with several doctors.
// single_doctor: one doctor's own practice with several services.
export type ClinicMode = 'multi_doctor' | 'single_doctor';

export interface ClinicSettings {
  mode: ClinicMode;
  clinic_name: string;
  tagline?: string | null;
  about?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  primary_doctor_id?: number | null;
  primary_doctor?: Doctor | null;
}

export interface ClinicSettingsUpdatePayload {
  mode?: ClinicMode;
  clinic_name?: string;
  tagline?: string | null;
  about?: string | null;
  address?: string | null;
  city?: string | null;
  phone?: string | null;
  primary_doctor_id?: number | null;
}

export interface Appointment {
  id: number;
  doctor_id: number;
  patient_id: number;
  patient: User;
  scheduled_at: string;
  duration_minutes: number;
  status: AppointmentStatus;
  visit_type?: VisitType;
  reason?: string | null;
  service_id?: number | null;
  service?: { id: number; name: string } | null;
  price?: number | null;
}

// ---------- Medical Records (Phase 2) ----------
export type RecordVisibility = 'visible_to_patient' | 'staff_only';

export interface MedicalRecordCreatePayload {
  patient_id: number;
  appointment_id?: number;
  diagnosis?: string;
  notes?: string;
  prescription?: string;
  visibility?: RecordVisibility;
}

export interface MedicalRecordUpdatePayload {
  diagnosis?: string;
  notes?: string;
  prescription?: string;
  visibility?: RecordVisibility;
}

export interface MedicalRecord {
  id: number;
  patient_id: number;
  doctor_id: number;
  appointment_id?: number | null;
  diagnosis?: string | null;
  notes?: string | null;
  prescription?: string | null;
  visibility: RecordVisibility;
  created_at: string;
  updated_at: string;
}

// ---------- Notifications (Phase 3) ----------
export type NotificationChannel = 'sms' | 'email';
export type NotificationStatus = 'sent' | 'failed';

export interface Notification {
  id: number;
  channel: NotificationChannel;
  message: string;
  status: NotificationStatus;
  created_at: string;
}

// ---------- Payments (Phase 4) ----------
export type PaymentStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export interface PaymentInitiatePayload {
  appointment_id: number;
}

export interface Payment {
  id: number;
  appointment_id: number;
  amount: number;
  status: PaymentStatus;
  provider: string;
  transaction_id?: string | null;
  created_at: string;
  paid_at?: string | null;
  // Only in the /payments/initiate response, when the gateway has a payment
  // page to send the patient to (null for the mock gateway).
  redirect_url?: string | null;
}

export interface PaymentVerifyPayload {
  authority: string;
  status: string;
}

// ---------- Video Consultation (Phase 5) ----------
export type VideoSessionStatus = 'scheduled' | 'active' | 'ended';

export interface VideoSession {
  id: number;
  appointment_id: number;
  room_code: string;
  status: VideoSessionStatus;
  started_at?: string | null;
  ended_at?: string | null;
}

// ---------- Profile ----------
export type Gender = 'male' | 'female' | 'prefer_not_to_say';

export interface DoctorProfileUpdatePayload {
  bio?: string;
  visit_duration_minutes?: number;
  visit_price?: number;
}

export interface ProfileUpdatePayload {
  full_name?: string;
  phone?: string;
  date_of_birth?: string; // 'YYYY-MM-DD'
  gender?: Gender;
  address?: string;
  national_id?: string;
  avatar_url?: string;
}
