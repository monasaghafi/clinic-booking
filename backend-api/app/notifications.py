"""
Notification service for appointment reminders and confirmations.

Design: a small abstract-ish interface (`NotificationProvider`) so the rest
of the app calls `notify_sms(...)` / `notify_email(...)` without caring which
real provider is wired up. By default we use `MockProvider`, which just logs
to the `notification_logs` table (and stdout) — this means the whole booking
flow, including "sending" a confirmation, works out of the box with zero
external accounts or API keys.

To go live with a real provider:
- SMS: implement a `TwilioProvider` using the `twilio` package
  (https://www.twilio.com/docs/sms/quickstart/python), read
  TWILIO_ACCOUNT_SID / TWILIO_AUTH_TOKEN / TWILIO_FROM_NUMBER from env
- Email: implement a `SendGridProvider` using `sendgrid` package
  (https://github.com/sendgrid/sendgrid-python), read SENDGRID_API_KEY from env
Then swap `provider = MockProvider()` below for the real one(s).
"""

from datetime import datetime

from sqlalchemy.orm import Session

from app import models
from app.database import SessionLocal


class NotificationProvider:
    def send_sms(self, to: str, message: str) -> bool:
        raise NotImplementedError

    def send_email(self, to: str, subject: str, body: str) -> bool:
        raise NotImplementedError


class MockProvider(NotificationProvider):
    """Doesn't call any external API — just prints to the console.
    This is what makes Phase 3 runnable without any provider credentials."""

    def send_sms(self, to: str, message: str) -> bool:
        print(f"[MOCK SMS] to={to}: {message}")
        return True

    def send_email(self, to: str, subject: str, body: str) -> bool:
        print(f"[MOCK EMAIL] to={to} subject={subject}: {body}")
        return True


provider: NotificationProvider = MockProvider()


def _format_when(appointment: models.Appointment) -> str:
    return appointment.scheduled_at.strftime("%Y/%m/%d ساعت %H:%M")


def _send_and_log(db: Session, appointment: models.Appointment, message: str) -> bool:
    """Sends one SMS to the patient (falls back to their email address as the
    recipient if no phone is on file) and records it in notification_logs, so
    the patient's notification history works even with the mock provider."""

    patient = appointment.patient
    try:
        sent = provider.send_sms(patient.phone or patient.email, message)
    except Exception as exc:  # a provider outage must not crash the caller
        print(f"[NOTIFICATIONS] send failed for appointment {appointment.id}: {exc}")
        sent = False

    db.add(
        models.NotificationLog(
            user_id=patient.id,
            appointment_id=appointment.id,
            channel=models.NotificationChannel.sms,
            message=message,
            status=models.NotificationStatus.sent
            if sent
            else models.NotificationStatus.failed,
        )
    )
    db.commit()
    return sent


def booked_message(appointment: models.Appointment) -> str:
    return (
        f"نوبت شما با {appointment.doctor.user.full_name} "
        f"برای {_format_when(appointment)} ثبت شد."
    )


def reminder_message(appointment: models.Appointment) -> str:
    return (
        f"یادآوری: نوبت شما با {appointment.doctor.user.full_name} "
        f"در {_format_when(appointment)} است."
    )


def send_reminder(db: Session, appointment: models.Appointment) -> bool:
    """Sends the reminder for one appointment using the caller's session and
    marks it as reminded, so the scheduler never sends it twice."""

    sent = _send_and_log(db, appointment, reminder_message(appointment))
    appointment.reminder_sent_at = datetime.utcnow()
    db.commit()
    return sent


def notify_appointment_booked(appointment_id: int) -> None:
    """Fires right after a patient books an appointment.

    Takes an appointment_id (not the ORM object) and opens its own DB
    session: this runs as a FastAPI BackgroundTask, which executes *after*
    the HTTP response is sent — by then the request's own `db` session has
    already been closed by the `get_db` dependency, so reusing it here would
    raise a DetachedInstanceError."""

    db = SessionLocal()
    try:
        appointment = (
            db.query(models.Appointment)
            .filter(models.Appointment.id == appointment_id)
            .first()
        )
        if appointment:
            _send_and_log(db, appointment, booked_message(appointment))
    finally:
        db.close()


def notify_appointment_reminder(appointment_id: int) -> None:
    """Sends a reminder for a single appointment in its own session. The
    periodic job in app/reminders.py is what normally triggers reminders."""

    db = SessionLocal()
    try:
        appointment = (
            db.query(models.Appointment)
            .filter(models.Appointment.id == appointment_id)
            .first()
        )
        if appointment:
            send_reminder(db, appointment)
    finally:
        db.close()
