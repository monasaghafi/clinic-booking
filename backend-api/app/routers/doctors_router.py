from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session

from app.database import get_db
from app import auth, clinic, models, schemas
from app.availability import free_slots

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
    if schedule.start_time >= schedule.end_time:
        db.rollback()
        raise HTTPException(status_code=422, detail="start_time must be before end_time")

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


def _my_doctor(db: Session, current_user: models.User) -> models.Doctor:
    doctor = db.query(models.Doctor).filter(models.Doctor.user_id == current_user.id).first()
    if not doctor:
        raise HTTPException(status_code=400, detail="No doctor profile for this user")
    return doctor


def _my_service(db: Session, doctor: models.Doctor, service_id: int) -> models.Service:
    service = db.get(models.Service, service_id)
    if service is None or service.doctor_id != doctor.id:
        raise HTTPException(status_code=404, detail="Service not found")
    return service


@router.get("/me/services", response_model=List[schemas.ServiceOut])
def list_my_services(
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    """All of the doctor's services, including deactivated ones."""
    return _my_doctor(db, current_user).services


@router.post("/me/services", response_model=schemas.ServiceOut, status_code=201)
def add_my_service(
    payload: schemas.ServiceCreate,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    doctor = _my_doctor(db, current_user)
    service = models.Service(doctor_id=doctor.id, **payload.model_dump())
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.patch("/me/services/{service_id}", response_model=schemas.ServiceOut)
def update_my_service(
    service_id: int,
    payload: schemas.ServiceUpdate,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    service = _my_service(db, _my_doctor(db, current_user), service_id)
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    return service


@router.delete("/me/services/{service_id}", status_code=204)
def delete_my_service(
    service_id: int,
    current_user: models.User = Depends(auth.require_role(models.UserRole.doctor)),
    db: Session = Depends(get_db),
):
    clinic.delete_service(db, _my_service(db, _my_doctor(db, current_user), service_id))


@router.get("/{doctor_id}", response_model=schemas.DoctorOut)
def get_doctor(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return doctor


@router.get("/{doctor_id}/services", response_model=List[schemas.ServiceOut])
def list_doctor_services(doctor_id: int, db: Session = Depends(get_db)):
    """Public: the services a patient can book with this doctor."""
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor or not doctor.user.is_active:
        raise HTTPException(status_code=404, detail="Doctor not found")
    return [service for service in doctor.services if service.is_active]


@router.get("/{doctor_id}/availability", response_model=List[schemas.AvailableSlot])
def get_availability(
    doctor_id: int,
    target_date: date = Query(..., description="Date to check availability for, e.g. 2026-08-20"),
    service_id: Optional[int] = Query(None, description="Slots sized for this service"),
    db: Session = Depends(get_db),
):
    """Computes free appointment slots for a doctor on a given date,
    based on their weekly working hours minus any already-booked appointments."""

    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor or not doctor.user.is_active:
        raise HTTPException(status_code=404, detail="Doctor not found")

    service = clinic.get_bookable_service(db, doctor, service_id)
    duration = service.effective_duration if service else None
    return [
        schemas.AvailableSlot(start=start, end=end)
        for start, end in free_slots(db, doctor, target_date, duration_minutes=duration)
    ]
