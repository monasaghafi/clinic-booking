from datetime import datetime, time, timedelta

from app import models, notifications
from app.reminders import send_due_reminders
from tests.conftest import future_day


def add_appointment(db, doctor, patient, when, status=models.AppointmentStatus.confirmed):
    appointment = models.Appointment(
        patient_id=patient.id, doctor_id=doctor.id, scheduled_at=when, status=status,
        duration_minutes=30,
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)
    return appointment


def test_booking_sends_confirmation(client, booked, patient_headers):
    history = client.get("/notifications/me", headers=patient_headers).json()
    assert len(history) == 1
    assert "ثبت شد" in history[0]["message"]
    assert history[0]["status"] == "sent"


def test_reminders_are_sent_once_for_upcoming_appointments(db, doctor, patient):
    now = datetime.combine(future_day(), time(8))
    soon = add_appointment(db, doctor, patient, now + timedelta(hours=2))
    later = add_appointment(db, doctor, patient, now + timedelta(days=3))
    cancelled = add_appointment(db, doctor, patient, now + timedelta(hours=3),
                                status=models.AppointmentStatus.cancelled)
    past = add_appointment(db, doctor, patient, now - timedelta(hours=1))

    assert send_due_reminders(db, now=now, hours_before=24) == 1
    assert send_due_reminders(db, now=now, hours_before=24) == 0  # never twice

    db.refresh(soon)
    assert soon.reminder_sent_at is not None
    for other in (later, cancelled, past):
        db.refresh(other)
        assert other.reminder_sent_at is None

    logs = db.query(models.NotificationLog).filter_by(appointment_id=soon.id).all()
    assert len(logs) == 1
    assert logs[0].message.startswith("یادآوری")


def test_failed_provider_is_logged_not_raised(db, doctor, patient, monkeypatch):
    class Broken(notifications.NotificationProvider):
        def send_sms(self, to, message):
            raise RuntimeError("provider down")

    monkeypatch.setattr(notifications, "provider", Broken())
    appointment = add_appointment(db, doctor, patient, datetime.now() + timedelta(hours=1))
    assert send_due_reminders(db) == 1
    log = db.query(models.NotificationLog).filter_by(appointment_id=appointment.id).one()
    assert log.status == models.NotificationStatus.failed
