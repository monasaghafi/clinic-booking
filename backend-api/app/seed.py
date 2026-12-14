"""Creates the first admin account and, optionally, demo data.

The public /auth/register endpoint only ever creates patients, so the first
admin has to come from somewhere else: this script. Run it from backend-api/:

    python -m app.seed                       # admin only
    python -m app.seed --demo                # admin + sample specialties, doctors, schedules, a patient
    python -m app.seed --email me@clinic.ir --password 'S3cret!'

The admin's email/password can also come from ADMIN_EMAIL / ADMIN_PASSWORD
(the Docker setup uses these). Running it again is safe: anything that
already exists (matched by email or name) is left as it is.
"""

import argparse
import os
from datetime import time

from sqlalchemy.orm import Session

from app import models
from app.auth import hash_password
from app.database import SessionLocal
from app.migrations import run_migrations

DEFAULT_ADMIN_EMAIL = "admin@clinic.example"
DEFAULT_ADMIN_PASSWORD = "admin12345"
DEMO_PASSWORD = "demo12345"

DEMO_SPECIALTIES = [
    ("قلب و عروق", "تشخیص و درمان بیماری‌های قلب و عروق"),
    ("پوست و مو", "مشکلات پوست، مو و ناخن"),
    ("اطفال", "مراقبت و درمان کودکان"),
    ("داخلی", "بیماری‌های داخلی بزرگسالان"),
]

# (email, full name, specialty, bio, visit minutes, price in Toman, [(weekday, start, end)])
# Weekdays use Python's convention: 0=Monday ... 5=Saturday, 6=Sunday.
DEMO_DOCTORS = [
    (
        "dr.ahmadi@clinic.example",
        "دکتر سارا احمدی",
        "قلب و عروق",
        "متخصص قلب و عروق با ۱۲ سال سابقه",
        30,
        450000,
        [(5, time(9), time(13)), (0, time(9), time(13)), (2, time(16), time(20))],
    ),
    (
        "dr.karimi@clinic.example",
        "دکتر علی کریمی",
        "پوست و مو",
        "متخصص پوست، مو و زیبایی",
        20,
        380000,
        [(6, time(10), time(14)), (1, time(10), time(14)), (3, time(16), time(19))],
    ),
    (
        "dr.rahimi@clinic.example",
        "دکتر مریم رحیمی",
        "اطفال",
        "فوق تخصص بیماری‌های کودکان",
        30,
        400000,
        [(5, time(15), time(19)), (1, time(9), time(12)), (3, time(9), time(12))],
    ),
    (
        "dr.hosseini@clinic.example",
        "دکتر رضا حسینی",
        "داخلی",
        "متخصص بیماری‌های داخلی",
        15,
        300000,
        [(5, time(8), time(12)), (6, time(8), time(12)), (0, time(8), time(12)), (2, time(8), time(12))],
    ),
]

DEMO_PATIENT = ("patient@clinic.example", "نگار محمدی", "09120000000")


def ensure_admin(db: Session, email: str, password: str, full_name: str = "مدیر سیستم") -> bool:
    """Creates the admin if no user has this email. Returns True if created."""
    if db.query(models.User).filter(models.User.email == email).first():
        return False
    db.add(
        models.User(
            email=email,
            hashed_password=hash_password(password),
            full_name=full_name,
            role=models.UserRole.admin,
        )
    )
    db.commit()
    return True


def seed_demo(db: Session) -> None:
    specialties = {}
    for name, description in DEMO_SPECIALTIES:
        specialty = db.query(models.Specialty).filter(models.Specialty.name == name).first()
        if not specialty:
            specialty = models.Specialty(name=name, description=description)
            db.add(specialty)
            db.flush()
        specialties[name] = specialty

    for email, full_name, specialty_name, bio, minutes, price, hours in DEMO_DOCTORS:
        if db.query(models.User).filter(models.User.email == email).first():
            continue
        user = models.User(
            email=email,
            hashed_password=hash_password(DEMO_PASSWORD),
            full_name=full_name,
            role=models.UserRole.doctor,
        )
        db.add(user)
        db.flush()
        doctor = models.Doctor(
            user_id=user.id,
            specialty_id=specialties[specialty_name].id,
            bio=bio,
            visit_duration_minutes=minutes,
            visit_price=price,
        )
        db.add(doctor)
        db.flush()
        for weekday, start, end in hours:
            db.add(
                models.DoctorSchedule(
                    doctor_id=doctor.id, day_of_week=weekday, start_time=start, end_time=end
                )
            )

    email, full_name, phone = DEMO_PATIENT
    if not db.query(models.User).filter(models.User.email == email).first():
        db.add(
            models.User(
                email=email,
                hashed_password=hash_password(DEMO_PASSWORD),
                full_name=full_name,
                phone=phone,
                role=models.UserRole.patient,
            )
        )
    db.commit()


def main() -> None:
    parser = argparse.ArgumentParser(description="Create the first admin and optional demo data.")
    parser.add_argument("--email", default=os.getenv("ADMIN_EMAIL", DEFAULT_ADMIN_EMAIL))
    parser.add_argument("--password", default=os.getenv("ADMIN_PASSWORD", DEFAULT_ADMIN_PASSWORD))
    parser.add_argument("--demo", action="store_true", help="also add sample doctors and a patient")
    args = parser.parse_args()

    run_migrations()
    db = SessionLocal()
    try:
        if ensure_admin(db, args.email, args.password):
            print(f"Admin created: {args.email}")
        else:
            print(f"Admin already exists: {args.email}")
        if args.demo:
            seed_demo(db)
            print(f"Demo data ready. Doctors and the patient use the password: {DEMO_PASSWORD}")
            print(f"  patient: {DEMO_PATIENT[0]}")
            for doctor in DEMO_DOCTORS:
                print(f"  doctor:  {doctor[0]}")
    finally:
        db.close()


if __name__ == "__main__":
    main()
