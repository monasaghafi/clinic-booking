from datetime import date
from typing import List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.database import get_db
from app import clinic, models, schemas, auth

router = APIRouter(
    prefix="/admin",
    tags=["Admin"],
    dependencies=[Depends(auth.require_role(models.UserRole.admin))],
)


@router.post("/specialties", response_model=schemas.SpecialtyOut)
def create_specialty(payload: schemas.SpecialtyCreate, db: Session = Depends(get_db)):
    existing = db.query(models.Specialty).filter(models.Specialty.name == payload.name).first()
    if existing:
        raise HTTPException(status_code=400, detail="Specialty already exists")
    specialty = models.Specialty(name=payload.name, description=payload.description)
    db.add(specialty)
    db.commit()
    db.refresh(specialty)
    return specialty


@router.get("/specialties", response_model=List[schemas.SpecialtyOut])
def list_specialties(db: Session = Depends(get_db)):
    return db.query(models.Specialty).all()


@router.patch("/specialties/{specialty_id}", response_model=schemas.SpecialtyOut)
def update_specialty(
    specialty_id: int, payload: schemas.SpecialtyUpdate, db: Session = Depends(get_db)
):
    specialty = db.query(models.Specialty).filter(models.Specialty.id == specialty_id).first()
    if not specialty:
        raise HTTPException(status_code=404, detail="Specialty not found")

    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(specialty, field, value)

    db.commit()
    db.refresh(specialty)
    return specialty


@router.delete("/specialties/{specialty_id}", status_code=204)
def delete_specialty(specialty_id: int, db: Session = Depends(get_db)):
    specialty = db.query(models.Specialty).filter(models.Specialty.id == specialty_id).first()
    if not specialty:
        raise HTTPException(status_code=404, detail="Specialty not found")

    in_use = db.query(models.Doctor).filter(models.Doctor.specialty_id == specialty_id).first()
    if in_use:
        raise HTTPException(
            status_code=400,
            detail="Cannot delete a specialty that still has doctors assigned to it",
        )

    db.delete(specialty)
    db.commit()


@router.get("/doctors", response_model=List[schemas.DoctorOut])
def list_doctors_admin(db: Session = Depends(get_db)):
    # Unlike the public GET /doctors (which hides deactivated doctors from
    # patients), admin needs to see everyone to be able to reactivate them.
    return db.query(models.Doctor).all()


@router.post("/doctors", response_model=schemas.DoctorOut)
def create_doctor(payload: schemas.DoctorCreate, db: Session = Depends(get_db)):
    existing_user = db.query(models.User).filter(models.User.email == payload.email).first()
    if existing_user:
        raise HTTPException(status_code=400, detail="Email already registered")

    specialty = (
        db.query(models.Specialty).filter(models.Specialty.id == payload.specialty_id).first()
    )
    if not specialty:
        raise HTTPException(status_code=404, detail="Specialty not found")

    user = models.User(
        email=payload.email,
        hashed_password=auth.hash_password(payload.password),
        full_name=payload.full_name,
        phone=payload.phone,
        role=models.UserRole.doctor,
    )
    db.add(user)
    db.flush()  # get user.id before commit

    doctor = models.Doctor(
        user_id=user.id,
        specialty_id=payload.specialty_id,
        bio=payload.bio,
        visit_duration_minutes=payload.visit_duration_minutes,
        visit_price=payload.visit_price,
    )
    db.add(doctor)
    db.commit()
    db.refresh(doctor)
    return doctor


@router.patch("/doctors/{doctor_id}", response_model=schemas.DoctorOut)
def update_doctor_admin(
    doctor_id: int, payload: schemas.DoctorAdminUpdate, db: Session = Depends(get_db)
):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    data = payload.model_dump(exclude_unset=True)
    is_active = data.pop("is_active", None)
    if "avatar_url" in data:
        doctor.user.avatar_url = data.pop("avatar_url")

    if "specialty_id" in data:
        specialty = (
            db.query(models.Specialty).filter(models.Specialty.id == data["specialty_id"]).first()
        )
        if not specialty:
            raise HTTPException(status_code=404, detail="Specialty not found")

    for field, value in data.items():
        setattr(doctor, field, value)

    # Deactivating stands in for "delete" here — appointments, medical
    # records, and payments all reference this doctor by id, so removing
    # the row would break that history. Login itself also checks is_active.
    if is_active is not None:
        doctor.user.is_active = is_active

    db.commit()
    db.refresh(doctor)
    return doctor


@router.post("/doctors/{doctor_id}/schedules", response_model=schemas.ScheduleOut)
def add_schedule(
    doctor_id: int, payload: schemas.ScheduleCreate, db: Session = Depends(get_db)
):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    schedule = models.DoctorSchedule(
        doctor_id=doctor_id,
        day_of_week=payload.day_of_week,
        start_time=payload.start_time,
        end_time=payload.end_time,
    )
    db.add(schedule)
    db.commit()
    db.refresh(schedule)
    return schedule


@router.get("/doctors/{doctor_id}/schedules", response_model=List[schemas.ScheduleOut])
def list_schedules(doctor_id: int, db: Session = Depends(get_db)):
    doctor = db.query(models.Doctor).filter(models.Doctor.id == doctor_id).first()
    if not doctor:
        raise HTTPException(status_code=404, detail="Doctor not found")

    return (
        db.query(models.DoctorSchedule)
        .filter(models.DoctorSchedule.doctor_id == doctor_id)
        .order_by(models.DoctorSchedule.day_of_week)
        .all()
    )


@router.patch("/doctors/{doctor_id}/schedules/{schedule_id}", response_model=schemas.ScheduleOut)
def update_schedule(
    doctor_id: int,
    schedule_id: int,
    payload: schemas.ScheduleUpdate,
    db: Session = Depends(get_db),
):
    schedule = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.id == schedule_id,
            models.DoctorSchedule.doctor_id == doctor_id,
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


@router.delete("/doctors/{doctor_id}/schedules/{schedule_id}", status_code=204)
def delete_schedule(doctor_id: int, schedule_id: int, db: Session = Depends(get_db)):
    schedule = (
        db.query(models.DoctorSchedule)
        .filter(
            models.DoctorSchedule.id == schedule_id,
            models.DoctorSchedule.doctor_id == doctor_id,
        )
        .first()
    )
    if not schedule:
        raise HTTPException(status_code=404, detail="Schedule not found")

    db.delete(schedule)
    db.commit()


@router.get("/services", response_model=List[schemas.ServiceOut])
def list_services(doctor_id: Optional[int] = None, db: Session = Depends(get_db)):
    query = db.query(models.Service)
    if doctor_id is not None:
        query = query.filter(models.Service.doctor_id == doctor_id)
    return query.order_by(
        models.Service.doctor_id, models.Service.sort_order, models.Service.id
    ).all()


@router.post("/services", response_model=schemas.ServiceOut, status_code=201)
def create_service(payload: schemas.ServiceAdminCreate, db: Session = Depends(get_db)):
    if db.get(models.Doctor, payload.doctor_id) is None:
        raise HTTPException(status_code=404, detail="Doctor not found")
    service = models.Service(**payload.model_dump())
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


@router.patch("/services/{service_id}", response_model=schemas.ServiceOut)
def update_service(
    service_id: int, payload: schemas.ServiceUpdate, db: Session = Depends(get_db)
):
    service = db.get(models.Service, service_id)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    for field, value in payload.model_dump(exclude_unset=True).items():
        setattr(service, field, value)
    db.commit()
    db.refresh(service)
    return service


@router.delete("/services/{service_id}", status_code=204)
def delete_service(service_id: int, db: Session = Depends(get_db)):
    service = db.get(models.Service, service_id)
    if service is None:
        raise HTTPException(status_code=404, detail="Service not found")
    clinic.delete_service(db, service)


@router.get("/appointments", response_model=List[schemas.AppointmentOut])
def list_all_appointments(
    status: Optional[models.AppointmentStatus] = Query(None),
    db: Session = Depends(get_db),
):
    query = db.query(models.Appointment)
    if status:
        query = query.filter(models.Appointment.status == status)
    return query.order_by(models.Appointment.scheduled_at.desc()).all()


@router.get("/stats", response_model=schemas.AdminStats)
def get_stats(db: Session = Depends(get_db)):
    total_patients = (
        db.query(models.User).filter(models.User.role == models.UserRole.patient).count()
    )
    total_doctors = db.query(models.Doctor).count()
    total_specialties = db.query(models.Specialty).count()
    appointments_today = (
        db.query(models.Appointment)
        .filter(func.date(models.Appointment.scheduled_at) == date.today())
        .count()
    )
    pending_appointments = (
        db.query(models.Appointment)
        .filter(models.Appointment.status == models.AppointmentStatus.pending)
        .count()
    )
    confirmed_appointments = (
        db.query(models.Appointment)
        .filter(models.Appointment.status == models.AppointmentStatus.confirmed)
        .count()
    )
    total_revenue = (
        db.query(func.coalesce(func.sum(models.Payment.amount), 0))
        .filter(models.Payment.status == models.PaymentStatus.paid)
        .scalar()
    )

    return schemas.AdminStats(
        total_patients=total_patients,
        total_doctors=total_doctors,
        total_specialties=total_specialties,
        appointments_today=appointments_today,
        pending_appointments=pending_appointments,
        confirmed_appointments=confirmed_appointments,
        total_revenue=total_revenue,
    )
