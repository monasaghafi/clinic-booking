from datetime import datetime, time, date
from typing import Literal, Optional, List

import re

from pydantic import BaseModel, EmailStr, Field, field_validator, model_validator

from app.models import (
    UserRole,
    AppointmentStatus,
    VisitType,
    RecordVisibility,
    Gender,
    NotificationChannel,
    NotificationStatus,
    PaymentStatus,
    VideoSessionStatus,
)


# ---------- Photos ----------
# A photo is either a link (http/https, or a path to an image the frontend
# ships, like images/doctors/doctor-1.svg) or a small uploaded image the
# browser has already resized, sent as a data: URL. SVG uploads are not
# accepted (they can carry scripts).
MAX_PHOTO_LENGTH = 400_000
_PHOTO_URL = re.compile(r"^(https?://|/|images/)[^\s\"'<>]*$")
_PHOTO_DATA = re.compile(r"^data:image/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$")


def check_photo(value: Optional[str]) -> Optional[str]:
    if value is None or value == "":
        return None
    if len(value) > MAX_PHOTO_LENGTH:
        raise ValueError("Photo is too large")
    if not (_PHOTO_URL.match(value) or _PHOTO_DATA.match(value)):
        raise ValueError("Photo must be an image link or an uploaded PNG/JPEG/WebP/GIF image")
    return value


# ---------- Auth ----------
class UserRegister(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: Optional[str] = None
    role: UserRole = UserRole.patient


class UserLogin(BaseModel):
    email: EmailStr
    password: str


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class UserOut(BaseModel):
    id: int
    # Plain str on output: emails are validated when they come in, and one
    # odd stored address must never break a whole list response.
    email: str
    full_name: str
    phone: Optional[str] = None
    role: UserRole
    is_active: bool
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    address: Optional[str] = None
    national_id: Optional[str] = None
    avatar_url: Optional[str] = None

    class Config:
        from_attributes = True


# ---------- Profile ----------
class ProfileUpdate(BaseModel):
    """All fields optional — the person only sends what they're changing."""

    full_name: Optional[str] = None
    phone: Optional[str] = None
    date_of_birth: Optional[date] = None
    gender: Optional[Gender] = None
    address: Optional[str] = None
    national_id: Optional[str] = None
    avatar_url: Optional[str] = None

    @field_validator("avatar_url")
    @classmethod
    def _check_avatar(cls, value: Optional[str]) -> Optional[str]:
        return check_photo(value)


# ---------- Specialty ----------
class SpecialtyOut(BaseModel):
    id: int
    name: str
    description: Optional[str] = None

    class Config:
        from_attributes = True


class SpecialtyCreate(BaseModel):
    name: str
    description: Optional[str] = None


class SpecialtyUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None


# ---------- Doctor ----------
class DoctorCreate(BaseModel):
    email: EmailStr
    password: str
    full_name: str
    phone: Optional[str] = None
    specialty_id: int
    bio: Optional[str] = None
    visit_duration_minutes: int = 30
    visit_price: int = 0


class DoctorOut(BaseModel):
    id: int
    bio: Optional[str] = None
    visit_duration_minutes: int
    visit_price: int
    user: UserOut
    specialty: SpecialtyOut

    class Config:
        from_attributes = True


class DoctorProfileUpdate(BaseModel):
    """Lets a doctor edit their own clinical profile. All fields optional,
    so the client only sends what changed. Specialty reassignment is
    intentionally not exposed here — that stays an admin-only action."""

    bio: Optional[str] = None
    visit_duration_minutes: Optional[int] = None
    visit_price: Optional[int] = None


class ScheduleCreate(BaseModel):
    day_of_week: int = Field(ge=0, le=6)  # 0=Monday .. 6=Sunday
    start_time: time
    end_time: time

    @model_validator(mode="after")
    def check_times(self):
        if self.start_time >= self.end_time:
            raise ValueError("start_time must be before end_time")
        return self


class ScheduleOut(ScheduleCreate):
    id: int

    class Config:
        from_attributes = True


class ScheduleUpdate(BaseModel):
    day_of_week: Optional[int] = Field(default=None, ge=0, le=6)
    start_time: Optional[time] = None
    end_time: Optional[time] = None


class DoctorAdminUpdate(BaseModel):
    """Admin-only doctor edit — unlike DoctorProfileUpdate (the doctor's own
    self-service endpoint), this can reassign specialty and toggle the
    underlying account's is_active flag (used instead of a hard delete,
    since appointments/records/payments all reference the doctor by id)."""

    specialty_id: Optional[int] = None
    bio: Optional[str] = None
    visit_duration_minutes: Optional[int] = None
    visit_price: Optional[int] = None
    is_active: Optional[bool] = None
    # The doctor's photo (stored on their user account).
    avatar_url: Optional[str] = None

    @field_validator("avatar_url")
    @classmethod
    def _check_avatar(cls, value: Optional[str]) -> Optional[str]:
        return check_photo(value)


class AdminStats(BaseModel):
    total_patients: int
    total_doctors: int
    total_specialties: int
    appointments_today: int
    pending_appointments: int
    confirmed_appointments: int
    total_revenue: int


# ---------- Services ----------
class ServiceCreate(BaseModel):
    name: str = Field(min_length=1)
    description: Optional[str] = None
    # Empty = use the doctor's visit duration / price.
    duration_minutes: Optional[int] = Field(default=None, ge=5, le=480)
    price: Optional[int] = Field(default=None, ge=0)
    is_active: bool = True
    sort_order: int = 0


class ServiceAdminCreate(ServiceCreate):
    doctor_id: int


class ServiceUpdate(BaseModel):
    name: Optional[str] = Field(default=None, min_length=1)
    description: Optional[str] = None
    duration_minutes: Optional[int] = Field(default=None, ge=5, le=480)
    price: Optional[int] = Field(default=None, ge=0)
    is_active: Optional[bool] = None
    sort_order: Optional[int] = None


class ServiceOut(BaseModel):
    id: int
    doctor_id: int
    name: str
    description: Optional[str] = None
    duration_minutes: Optional[int] = None
    price: Optional[int] = None
    # What a patient actually gets: the service's own values, or the
    # doctor's defaults when those are empty.
    effective_duration: int
    effective_price: int
    is_active: bool
    sort_order: int

    class Config:
        from_attributes = True


# ---------- Clinic settings ----------
ClinicModeValue = Literal["multi_doctor", "single_doctor"]


class ClinicSettingsUpdate(BaseModel):
    mode: Optional[ClinicModeValue] = None
    clinic_name: Optional[str] = Field(default=None, min_length=1)
    tagline: Optional[str] = None
    about: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    primary_doctor_id: Optional[int] = None


class ClinicSettingsOut(BaseModel):
    mode: ClinicModeValue
    clinic_name: str
    tagline: Optional[str] = None
    about: Optional[str] = None
    address: Optional[str] = None
    city: Optional[str] = None
    phone: Optional[str] = None
    primary_doctor_id: Optional[int] = None
    # Filled in single_doctor mode: the doctor the site is about.
    primary_doctor: Optional[DoctorOut] = None


# ---------- Appointment ----------
class AppointmentCreate(BaseModel):
    doctor_id: int
    scheduled_at: datetime
    visit_type: VisitType = VisitType.in_person
    reason: Optional[str] = None
    service_id: Optional[int] = None


class AppointmentServiceOut(BaseModel):
    id: int
    name: str

    class Config:
        from_attributes = True


class AppointmentOut(BaseModel):
    id: int
    doctor_id: int
    patient_id: int
    patient: UserOut
    scheduled_at: datetime
    duration_minutes: int
    status: AppointmentStatus
    visit_type: VisitType = VisitType.in_person
    reason: Optional[str] = None
    service_id: Optional[int] = None
    service: Optional[AppointmentServiceOut] = None
    price: Optional[int] = None

    class Config:
        from_attributes = True


class AvailableSlot(BaseModel):
    start: datetime
    end: datetime


# ---------- Medical Records ----------
class MedicalRecordCreate(BaseModel):
    patient_id: int
    appointment_id: Optional[int] = None
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    prescription: Optional[str] = None
    visibility: RecordVisibility = RecordVisibility.visible_to_patient


class MedicalRecordUpdate(BaseModel):
    """All fields optional, so a doctor can patch just what changed."""

    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    prescription: Optional[str] = None
    visibility: Optional[RecordVisibility] = None


class MedicalRecordOut(BaseModel):
    id: int
    patient_id: int
    doctor_id: int
    appointment_id: Optional[int] = None
    diagnosis: Optional[str] = None
    notes: Optional[str] = None
    prescription: Optional[str] = None
    visibility: RecordVisibility
    created_at: datetime
    updated_at: datetime

    class Config:
        from_attributes = True


# ---------- Notifications (Phase 3) ----------
class NotificationOut(BaseModel):
    id: int
    channel: NotificationChannel
    message: str
    status: NotificationStatus
    created_at: datetime

    class Config:
        from_attributes = True


# ---------- Payments (Phase 4) ----------
class PaymentInitiate(BaseModel):
    appointment_id: int


class PaymentVerify(BaseModel):
    """The query parameters a gateway (ZarinPal) adds to the callback URL."""

    authority: str
    status: str


class PaymentOut(BaseModel):
    id: int
    appointment_id: int
    amount: int
    status: PaymentStatus
    provider: str
    transaction_id: Optional[str] = None
    created_at: datetime
    paid_at: Optional[datetime] = None
    # Only set in the /payments/initiate response, when the gateway has a
    # payment page to send the patient to (null for the mock gateway).
    redirect_url: Optional[str] = None

    class Config:
        from_attributes = True


# ---------- Video Consultation (Phase 5) ----------
class VideoSessionOut(BaseModel):
    id: int
    appointment_id: int
    room_code: str
    status: VideoSessionStatus
    started_at: Optional[datetime] = None
    ended_at: Optional[datetime] = None

    class Config:
        from_attributes = True
