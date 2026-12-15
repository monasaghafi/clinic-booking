"""Free-slot calculation shared by the availability endpoint and booking.

Slots are computed on the fly from a doctor's weekly working hours minus
appointments that are already booked (anything not cancelled). Keeping this
in one place means the booking endpoint accepts exactly the slots the
availability endpoint advertises, nothing else.
"""

from datetime import date, datetime, time, timedelta
from typing import List, Optional, Tuple

from sqlalchemy.orm import Session

from app import models


def free_slots(
    db: Session,
    doctor: models.Doctor,
    target_date: date,
    now: Optional[datetime] = None,
    duration_minutes: Optional[int] = None,
) -> List[Tuple[datetime, datetime]]:
    """Returns (start, end) pairs of free slots for `doctor` on `target_date`.
    Slots that start in the past (relative to `now`) are left out.
    `duration_minutes` sizes the slots for a service; by default the doctor's
    own visit duration is used."""

    now = now or datetime.now()
    schedules = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.doctor_id == doctor.id,
            models.DoctorSchedule.day_of_week == target_date.weekday(),
        )
        .order_by(models.DoctorSchedule.start_time)
        .all()
    )
    if not schedules:
        return []

    duration = timedelta(minutes=duration_minutes or doctor.visit_duration_minutes or 30)

    day_start = datetime.combine(target_date, time.min)
    day_end = datetime.combine(target_date, time.max)
    booked = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.doctor_id == doctor.id,
            models.Appointment.scheduled_at >= day_start,
            models.Appointment.scheduled_at <= day_end,
            models.Appointment.status != models.AppointmentStatus.cancelled,
        )
        .all()
    )
    # An existing appointment blocks every slot it overlaps, not only the one
    # starting at the same minute (matters if the visit duration was changed
    # after some appointments were booked).
    booked_ranges = [
        (b.scheduled_at, b.scheduled_at + timedelta(minutes=b.duration_minutes or 30))
        for b in booked
    ]

    slots = []
    seen = set()
    for sched in schedules:
        cursor = datetime.combine(target_date, sched.start_time)
        block_end = datetime.combine(target_date, sched.end_time)
        while cursor + duration <= block_end:
            end = cursor + duration
            overlaps = any(s < end and cursor < e for s, e in booked_ranges)
            if not overlaps and cursor > now and cursor not in seen:
                slots.append((cursor, end))
                seen.add(cursor)
            cursor = end
    slots.sort()
    return slots
