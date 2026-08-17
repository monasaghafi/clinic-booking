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

import os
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


def notify_appointment_booked(appointment_id: int) -> None:
    """Fires right after a patient books an appointment. Sends one SMS (if
    the patient has a phone on file) and logs it, so the notification history
    is visible even while using the mock provider.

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
        if not appointment:
            return

        patient = appointment.patient
        doctor_name = appointment.doctor.user.full_name
        message = (
            f"Your appointment with {doctor_name} on "
            f"{appointment.scheduled_at.strftime('%Y-%m-%d %H:%M')} has been booked."
        )

        sent = provider.send_sms(patient.phone or patient.email, message)

        log = models.NotificationLog(
            user_id=patient.id,
            appointment_id=appointment.id,
            channel=models.NotificationChannel.sms,
            message=message,
            status=models.NotificationStatus.sent
            if sent
            else models.NotificationStatus.failed,
        )
        db.add(log)
        db.commit()
    finally:
        db.close()


def notify_appointment_reminder(appointment_id: int) -> None:
    """Would normally be triggered by a scheduled job (e.g. a cron task or
    Celery beat) running periodically and finding appointments starting soon.
    Exposed as its own function so that job just has to call this per
    appointment, instead of re-implementing the message/log logic. Opens its
    own session for the same reason as notify_appointment_booked above."""

    db = SessionLocal()
    try:
        appointment = (
            db.query(models.Appointment)
            .filter(models.Appointment.id == appointment_id)
            .first()
        )
        if not appointment:
            return

        patient = appointment.patient
        doctor_name = appointment.doctor.user.full_name
        message = (
            f"Reminder: you have an appointment with {doctor_name} at "
            f"{appointment.scheduled_at.strftime('%H:%M')} today."
        )

        sent = provider.send_sms(patient.phone or patient.email, message)

        log = models.NotificationLog(
            user_id=patient.id,
            appointment_id=appointment.id,
            channel=models.NotificationChannel.sms,
            message=message,
            status=models.NotificationStatus.sent
            if sent
            else models.NotificationStatus.failed,
        )
        db.add(log)
        db.commit()
    finally:
        db.close()
