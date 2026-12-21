import enum
from datetime import datetime

from sqlalchemy import (
    Column,
    Integer,
    String,
    Boolean,
    DateTime,
    Date,
    ForeignKey,
    Enum,
    Time,
    Text,
)
from sqlalchemy.orm import relationship

from app.database import Base


class UserRole(str, enum.Enum):
    patient = "patient"
    doctor = "doctor"
    admin = "admin"


class Gender(str, enum.Enum):
    male = "male"
    female = "female"
    prefer_not_to_say = "prefer_not_to_say"


class AppointmentStatus(str, enum.Enum):
    pending = "pending"
    confirmed = "confirmed"
    completed = "completed"
    cancelled = "cancelled"


class VisitType(str, enum.Enum):
    """How the visit happens: at the clinic, or as a video call through
    the app (see app/routers/video_router.py)."""

    in_person = "in_person"
    online = "online"


class RecordVisibility(str, enum.Enum):
    """Controls whether a patient can see this record themselves.
    Some clinics want certain notes visible only to staff (e.g. internal
    observations), so this isn't hardcoded to "always visible"."""

    visible_to_patient = "visible_to_patient"
    staff_only = "staff_only"


class NotificationChannel(str, enum.Enum):
    sms = "sms"
    email = "email"


class NotificationStatus(str, enum.Enum):
    sent = "sent"
    failed = "failed"


class PaymentStatus(str, enum.Enum):
    pending = "pending"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"


class VideoSessionStatus(str, enum.Enum):
    scheduled = "scheduled"
    active = "active"
    ended = "ended"


class User(Base):
    """Every person in the system (patient, doctor, or admin) has a User row.
    Doctor-specific fields live in the related Doctor table (one-to-one).
    Profile fields below (date_of_birth, gender, address) apply mainly to
    patients, but are kept on User rather than a separate table since every
    role can fill out basic profile info."""

    __tablename__ = "users"

    id = Column(Integer, primary_key=True, index=True)
    email = Column(String, unique=True, index=True, nullable=False)
    hashed_password = Column(String, nullable=False)
    full_name = Column(String, nullable=False)
    phone = Column(String, nullable=True)
    role = Column(Enum(UserRole), nullable=False, default=UserRole.patient)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime, default=datetime.utcnow)

    # Profile fields (Phase: user profile)
    date_of_birth = Column(Date, nullable=True)
    gender = Column(Enum(Gender), nullable=True)
    address = Column(Text, nullable=True)
    national_id = Column(String, nullable=True)
    avatar_url = Column(String, nullable=True)

    doctor_profile = relationship("Doctor", back_populates="user", uselist=False)
    appointments_as_patient = relationship(
        "Appointment", back_populates="patient", foreign_keys="Appointment.patient_id"
    )


class Specialty(Base):
    __tablename__ = "specialties"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String, unique=True, nullable=False)
    description = Column(Text, nullable=True)

    doctors = relationship("Doctor", back_populates="specialty")


class ClinicMode(str, enum.Enum):
    """How the public site and booking flow are presented.
    multi_doctor: a clinic with several doctors (pick a doctor, then a time).
    single_doctor: one doctor's own practice (pick a service, then a time)."""

    multi_doctor = "multi_doctor"
    single_doctor = "single_doctor"


class ClinicSettings(Base):
    """Site-wide settings, edited by the admin. Always a single row (id=1),
    created on first read with the defaults below."""

    __tablename__ = "clinic_settings"

    id = Column(Integer, primary_key=True)
    # Plain string (not a DB enum) so new modes don't need an enum migration;
    # the API only accepts ClinicMode values.
    mode = Column(String, nullable=False, default=ClinicMode.multi_doctor.value)
    clinic_name = Column(String, nullable=False, default="کلینیک آنلاین")
    tagline = Column(String, nullable=True)
    about = Column(Text, nullable=True)
    address = Column(Text, nullable=True)
    # City the clinic is in: used in page titles such as "cardiologist in Tehran".
    city = Column(String, nullable=True)
    phone = Column(String, nullable=True)
    # The doctor the site is about in single_doctor mode.
    primary_doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=True)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    primary_doctor = relationship("Doctor")


class Doctor(Base):
    """Extra profile info for users with role=doctor."""

    __tablename__ = "doctors"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), unique=True, nullable=False)
    specialty_id = Column(Integer, ForeignKey("specialties.id"), nullable=False)
    bio = Column(Text, nullable=True)
    visit_duration_minutes = Column(Integer, default=30)
    visit_price = Column(Integer, default=0)  # smallest currency unit

    user = relationship("User", back_populates="doctor_profile")
    specialty = relationship("Specialty", back_populates="doctors")
    schedules = relationship("DoctorSchedule", back_populates="doctor")
    appointments = relationship("Appointment", back_populates="doctor")
    services = relationship(
        "Service", back_populates="doctor", order_by="[Service.sort_order, Service.id]"
    )


class Service(Base):
    """Something a doctor offers that can be booked on its own (e.g. a regular
    visit, an echocardiogram, a laser session). Duration and price are
    optional: when left empty the doctor's own visit duration/price apply."""

    __tablename__ = "services"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False, index=True)
    name = Column(String, nullable=False)
    description = Column(Text, nullable=True)
    duration_minutes = Column(Integer, nullable=True)
    price = Column(Integer, nullable=True)  # smallest currency unit (Toman)
    is_active = Column(Boolean, nullable=False, default=True)
    sort_order = Column(Integer, nullable=False, default=0)

    doctor = relationship("Doctor", back_populates="services")

    @property
    def effective_duration(self) -> int:
        return self.duration_minutes or self.doctor.visit_duration_minutes or 30

    @property
    def effective_price(self) -> int:
        return self.price if self.price is not None else (self.doctor.visit_price or 0)


class DoctorSchedule(Base):
    """Recurring weekly working hours for a doctor.
    day_of_week: 0=Monday ... 6=Sunday (Python's datetime.weekday() convention)."""

    __tablename__ = "doctor_schedules"

    id = Column(Integer, primary_key=True, index=True)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    day_of_week = Column(Integer, nullable=False)
    start_time = Column(Time, nullable=False)
    end_time = Column(Time, nullable=False)

    doctor = relationship("Doctor", back_populates="schedules")


class Appointment(Base):
    __tablename__ = "appointments"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    scheduled_at = Column(DateTime, nullable=False)
    duration_minutes = Column(Integer, default=30)
    status = Column(Enum(AppointmentStatus), default=AppointmentStatus.pending)
    visit_type = Column(
        Enum(VisitType), nullable=False, default=VisitType.in_person, server_default="in_person"
    )
    reason = Column(Text, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    # Set once the "your appointment is coming up" reminder has gone out
    # (see app/reminders.py), so it is never sent twice.
    reminder_sent_at = Column(DateTime, nullable=True)
    # The booked service (null for a plain visit) and the price at booking
    # time, so later price changes don't alter what this patient pays.
    service_id = Column(Integer, ForeignKey("services.id"), nullable=True)
    price = Column(Integer, nullable=True)

    patient = relationship(
        "User", back_populates="appointments_as_patient", foreign_keys=[patient_id]
    )
    doctor = relationship("Doctor", back_populates="appointments")
    service = relationship("Service")
    medical_record = relationship(
        "MedicalRecord", back_populates="appointment", uselist=False
    )


class MedicalRecord(Base):
    """A doctor's note for a patient, optionally tied to a specific appointment.
    Kept as its own table (rather than fields on Appointment) because a
    patient's medical history should persist and be queryable independently
    of appointment scheduling data."""

    __tablename__ = "medical_records"

    id = Column(Integer, primary_key=True, index=True)
    patient_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    doctor_id = Column(Integer, ForeignKey("doctors.id"), nullable=False)
    appointment_id = Column(
        Integer, ForeignKey("appointments.id"), unique=True, nullable=True
    )

    diagnosis = Column(String, nullable=True)
    notes = Column(Text, nullable=True)
    prescription = Column(Text, nullable=True)
    visibility = Column(
        Enum(RecordVisibility), default=RecordVisibility.visible_to_patient
    )

    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    patient = relationship("User", foreign_keys=[patient_id])
    doctor = relationship("Doctor")
    appointment = relationship("Appointment", back_populates="medical_record")


class NotificationLog(Base):
    """Records every reminder/notification the system has sent (or tried to
    send). Kept even for a mock provider so the patient-facing notification
    history and the developer's debugging both have something to read from."""

    __tablename__ = "notification_logs"

    id = Column(Integer, primary_key=True, index=True)
    user_id = Column(Integer, ForeignKey("users.id"), nullable=False)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=True)
    channel = Column(Enum(NotificationChannel), nullable=False)
    message = Column(Text, nullable=False)
    status = Column(Enum(NotificationStatus), default=NotificationStatus.sent)
    created_at = Column(DateTime, default=datetime.utcnow)

    user = relationship("User")
    appointment = relationship("Appointment")


class Payment(Base):
    """One row per payment attempt for an appointment. A single appointment
    could have more than one attempt (e.g. a failed try followed by a
    successful one), so this is a separate table rather than fields on
    Appointment."""

    __tablename__ = "payments"

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(Integer, ForeignKey("appointments.id"), nullable=False)
    amount = Column(Integer, nullable=False)  # smallest currency unit (e.g. Toman)
    status = Column(Enum(PaymentStatus), default=PaymentStatus.pending)
    provider = Column(String, default="mock")
    transaction_id = Column(String, unique=True, nullable=True)
    created_at = Column(DateTime, default=datetime.utcnow)
    paid_at = Column(DateTime, nullable=True)

    appointment = relationship("Appointment")


class VideoSession(Base):
    """A video-consultation "room" tied to one appointment. The room_code is
    the shared identifier both the doctor's and patient's browser use to
    join the same WebRTC signaling channel (see routers/video_router.py)."""

    __tablename__ = "video_sessions"

    id = Column(Integer, primary_key=True, index=True)
    appointment_id = Column(
        Integer, ForeignKey("appointments.id"), unique=True, nullable=False
    )
    room_code = Column(String, unique=True, nullable=False)
    status = Column(Enum(VideoSessionStatus), default=VideoSessionStatus.scheduled)
    started_at = Column(DateTime, nullable=True)
    ended_at = Column(DateTime, nullable=True)

    appointment = relationship("Appointment")
