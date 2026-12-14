"""Appointment reminders.

`send_due_reminders()` finds upcoming appointments (pending or confirmed)
that start within the next REMINDER_HOURS_BEFORE hours and haven't been
reminded yet, and sends each one a reminder through the notification
provider.

Two ways to run it:
- Automatically: app.main starts `reminder_loop()` in the background, which
  calls it every REMINDER_CHECK_INTERVAL_MINUTES. Turn it off with
  REMINDERS_ENABLED=false (e.g. when running several API workers, so only
  one process sends reminders).
- Manually / from cron:  python -m app.reminders
"""

import asyncio
import os
from datetime import datetime, timedelta
from typing import Optional

from sqlalchemy.orm import Session

from app import models, notifications
from app.database import SessionLocal

REMINDERS_ENABLED = os.getenv("REMINDERS_ENABLED", "true").lower() in ("1", "true", "yes")
REMINDER_HOURS_BEFORE = float(os.getenv("REMINDER_HOURS_BEFORE", "24"))
REMINDER_CHECK_INTERVAL_MINUTES = float(os.getenv("REMINDER_CHECK_INTERVAL_MINUTES", "5"))


def send_due_reminders(
    db: Session,
    now: Optional[datetime] = None,
    hours_before: float = REMINDER_HOURS_BEFORE,
) -> int:
    """Sends every reminder that is due and returns how many were sent."""

    now = now or datetime.now()
    due = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.status.in_(
                [models.AppointmentStatus.pending, models.AppointmentStatus.confirmed]
            ),
            models.Appointment.reminder_sent_at.is_(None),
            models.Appointment.scheduled_at > now,
            models.Appointment.scheduled_at <= now + timedelta(hours=hours_before),
        )
        .order_by(models.Appointment.scheduled_at)
        .all()
    )
    for appointment in due:
        notifications.send_reminder(db, appointment)
    return len(due)


def run_once() -> int:
    db = SessionLocal()
    try:
        return send_due_reminders(db)
    finally:
        db.close()


async def reminder_loop() -> None:
    """Background task started by app.main on startup."""
    while True:
        try:
            # The DB work is synchronous, so keep it off the event loop.
            count = await asyncio.to_thread(run_once)
            if count:
                print(f"[REMINDERS] sent {count} reminder(s)")
        except Exception as exc:  # keep the loop alive if one run fails
            print(f"[REMINDERS] run failed: {exc}")
        await asyncio.sleep(REMINDER_CHECK_INTERVAL_MINUTES * 60)


if __name__ == "__main__":
    print(f"Sent {run_once()} reminder(s).")
