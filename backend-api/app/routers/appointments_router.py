from datetime import datetime
from typing import List

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth
from app import notifications
from app.availability import free_slots
from app.clinic import get_bookable_service

router = APIRouter(prefix="/appointments", tags=["Appointments"])


@router.post("", response_model=schemas.AppointmentOut, status_code=status.HTTP_201_CREATED)
def book_appointment(
    payload: schemas.AppointmentCreate,
    background_tasks: BackgroundTasks,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == payload.doctor_id).first()
    if not doctor or not doctor.user.is_active:
        raise HTTPException(status_code=404, detail="Doctor not found")

    # A service sets its own length and price; a plain visit uses the doctor's.
    service = get_bookable_service(db, doctor, payload.service_id)
    duration = service.effective_duration if service else doctor.visit_duration_minutes
    price = service.effective_price if service else doctor.visit_price

    # Compare as naive local time, the same way slots are generated.
    scheduled_at = payload.scheduled_at.replace(tzinfo=None, second=0, microsecond=0)

    if scheduled_at <= datetime.now():
        raise HTTPException(status_code=400, detail="Cannot book a time in the past")

    # Only slots that the availability endpoint would offer can be booked:
    # inside the doctor's working hours, aligned to the visit length, and not
    # overlapping another (non-cancelled) appointment. This is also what
    # prevents double-booking.
    free_starts = {start for start, _ in free_slots(db, doctor, scheduled_at.date(), duration_minutes=duration)}
    if scheduled_at not in free_starts:
        is_taken = (
            db.query(models.Appointment)
            .filter(
                models.Appointment.doctor_id == payload.doctor_id,
                models.Appointment.scheduled_at == scheduled_at,
                models.Appointment.status != models.AppointmentStatus.cancelled,
            )
            .first()
        )
        if is_taken:
            raise HTTPException(status_code=409, detail="This time slot is already booked")
        raise HTTPException(
            status_code=400, detail="This time is not one of the doctor's available slots"
        )

    appointment = models.Appointment(
        patient_id=current_user.id,
        doctor_id=payload.doctor_id,
        scheduled_at=scheduled_at,
        duration_minutes=duration,
        service_id=service.id if service else None,
        price=price,
        visit_type=payload.visit_type,
        reason=payload.reason,
        status=models.AppointmentStatus.pending,
    )
    db.add(appointment)
    db.commit()
    db.refresh(appointment)

    # Fire the booking confirmation notification in the background so the
    # HTTP response doesn't wait on the (mock or real) SMS/email provider.
    background_tasks.add_task(notifications.notify_appointment_booked, appointment.id)

    return appointment


@router.get("/me", response_model=List[schemas.AppointmentOut])
def my_appointments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    return (
        db.query(models.Appointment)
        .filter(models.Appointment.patient_id == current_user.id)
        .order_by(models.Appointment.scheduled_at)
        .all()
    )


@router.get("/doctor-view", response_model=List[schemas.AppointmentOut])
def doctor_appointments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
):
    doctor_profile = current_user.doctor_profile
    if not doctor_profile:
        raise HTTPException(status_code=400, detail="This user has no doctor profile")

    return (
        db.query(models.Appointment)
        .filter(models.Appointment.doctor_id == doctor_profile.id)
        .order_by(models.Appointment.scheduled_at)
        .all()
    )


@router.post("/{appointment_id}/cancel", response_model=schemas.AppointmentOut)
def cancel_appointment(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    appointment = (
        db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if current_user.role == models.UserRole.patient:
        if appointment.patient_id != current_user.id:
            raise HTTPException(status_code=403, detail="Not your appointment")
    elif current_user.role == models.UserRole.doctor:
        if not current_user.doctor_profile or current_user.doctor_profile.id != appointment.doctor_id:
            raise HTTPException(status_code=403, detail="Not your appointment")
    # Admins can cancel any appointment — no ownership check needed.

    if appointment.status in (models.AppointmentStatus.completed, models.AppointmentStatus.cancelled):
        raise HTTPException(status_code=400, detail="This appointment can no longer be cancelled")

    appointment.status = models.AppointmentStatus.cancelled
    db.commit()
    db.refresh(appointment)
    return appointment


@router.patch("/{appointment_id}/status", response_model=schemas.AppointmentOut)
def update_status(
    appointment_id: int,
    new_status: models.AppointmentStatus,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(
        auth.require_role(models.UserRole.doctor, models.UserRole.admin)
    ),
):
    appointment = (
        db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")

    if current_user.role == models.UserRole.doctor:
        if not current_user.doctor_profile or current_user.doctor_profile.id != appointment.doctor_id:
            raise HTTPException(status_code=403, detail="Not your appointment")

    appointment.status = new_status
    db.commit()
    db.refresh(appointment)
    return appointment
