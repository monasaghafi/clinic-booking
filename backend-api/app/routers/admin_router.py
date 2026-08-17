from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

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
