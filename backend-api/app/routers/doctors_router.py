from datetime import datetime, date, time, timedelta
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app import auth, models, schemas

router = APIRouter(prefix="/doctors", tags=["Doctors"])


@router.get("", response_model=List[schemas.DoctorOut])
def list_doctors(
    specialty_id: Optional[int] = None, db: Session = Depends(get_db)
):
    # Deactivated doctors (admin-disabled accounts) shouldn't be bookable —
    # admin's own doctor management list uses GET /admin/doctors instead,
    # which returns everyone regardless of active status.
    query = db.query(models.Doctor).join(models.User).filter(models.User.is_active.is_(True))
    if specialty_id:
        query = query.filter(models.Doctor.specialty_id == specialty_id)
    return query.all()


@router.patch("/me", response_model=schemas.DoctorOut)
def update_my_doctor_profile(
    payload: schemas.DoctorProfileUpdate,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    """A doctor editing their own clinical profile (bio, visit duration/price).
    Specialty is not editable here — that stays an admin-only action."""

    doctor = (
        db.query(models.Doctor)
        .filter(models.Doctor.user_id == current_user.id)
        .first()
    )
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(doctor, field, value)

    db.commit()
    db.refresh(doctor)
    return doctor


@router.get("/me/schedules", response_model=List[schemas.ScheduleOut])
def list_my_schedules(
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")

    return (
        db.query(models.DoctorSchedule)
        .filter(models.DoctorSchedule.doctor_id == doctor.id)
        .order_by(models.DoctorSchedule.day_of_week)
        .all()
    )


@router.post("/me/schedules", response_model=schemas.ScheduleOut)
def add_my_schedule(
    payload: schemas.ScheduleCreate,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")

    schedule = models.DoctorSchedule(
        doctor_id=doctor.id,
        day_of_week=payload.day_of_week,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return schedule


@router.patch("/me/schedules/{schedule_id}", response_model=schemas.ScheduleOut)
def update_my_schedule(
    schedule_id: int,
    payload: schemas.ScheduleUpdate,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")

    schedule = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.id == schedule_id,
            models.DoctorSchedule.doctor_id == doctor.id,
        )
        .first()
    )
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(schedule, field, value)

    db.commit()
    db.refresh(schedule)
    return schedule


@router.delete("/me/schedules/{schedule_id}", status_code=204)
def delete_my_schedule(
    schedule_id: int,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")

    schedule = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.id == schedule_id,
            models.DoctorSchedule.doctor_id == doctor.id,
        )
        .first()
    )
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    db.delete(schedule)
    db.commit()


@router.get("/{doctor_id}", response_model=schemas.DoctorOut)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return doctor


@router.get("/{doctor_id}/availability", response_model=List[schemas.AvailableSlot])
def get_availability(
    doctor_id: int,
    target_date: date = Query(..., description="Date to check availability for, e.g. 2026-08-20"),
    db: Session = Depends(get_db),
):
    """Computes free appointment slots for a doctor on a given date,
    based on their weekly working hours minus any already-booked appointments."""

    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    day_of_week = target_date.weekday()  # Monday=0 .. Sunday=6
    schedules = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.doctor_id == doctor_id,
            models.DoctorSchedule.day_of_week == day_of_week,
        )
        .all()
    )
    if not schedules:
        return []

    duration = timedelta(minutes=doctor.visit_duration_minutes)

    # Existing appointments for that doctor on that date (excluding cancelled ones)
    day_start = datetime.combine(target_date, time.min)
    day_end = datetime.combine(target_date, time.max)
    booked = (
        db.query(models.Appointment)
        .filter(
            models.Appointment.doctor_id == doctor_id,
            models.Appointment.scheduled_at >= day_start,
            models.Appointment.scheduled_at <= day_end,
            models.Appointment.status != models.AppointmentStatus.cancelled,
        )
        .all()
    )
    booked_starts = {b.scheduled_at for b in booked}

    slots = []
    for sched in schedules:
        cursor = datetime.combine(target_date, sched.start_time)
        block_end = datetime.combine(target_date, sched.end_time)
        while cursor + duration <= block_end:
            if cursor not in booked_starts:
                slots.append(schemas.AvailableSlot(start=cursor, end=cursor + duration))
            cursor += duration

    return slots
