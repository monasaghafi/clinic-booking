import os
import tempfile
from datetime import date, datetime, time, timedelta

# Must be set before the app is imported: the engine is created at import time.
# Tests use a throwaway SQLite file unless TEST_DATABASE_URL points at a
# (disposable!) PostgreSQL database; every table in it is dropped per test.
_db_dir = tempfile.mkdtemp(prefix="clinic-tests-")
os.environ["DATABASE_URL"] = os.getenv("TEST_DATABASE_URL", f"sqlite:///{_db_dir}/test.db")
os.environ["REMINDERS_ENABLED"] = "false"
os.environ["RUN_MIGRATIONS_ON_STARTUP"] = "false"
os.environ.setdefault("PAYMENT_GATEWAY", "mock")

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import models  # noqa: E402
from app.auth import hash_password  # noqa: E402
from app.database import Base, SessionLocal, engine  # noqa: E402
from app.main import app  # noqa: E402

PASSWORD = "secret123"


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(bind=engine)
    Base.metadata.create_all(bind=engine)
    yield


@pytest.fixture
def db():
    session = SessionLocal()
    try:
        yield session
    finally:
        session.close()


@pytest.fixture
def client():
    # Not used as a context manager, so the startup hooks (migrations and the
    # reminder loop) don't run; fresh_db builds the schema instead.
    return TestClient(app)


def login(client, email, password=PASSWORD):
    response = client.post("/auth/login", data={"username": email, "password": password})
    assert response.status_code == 200, response.text
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def make_user(db, email, role=models.UserRole.patient, full_name="Test User", phone=None):
    user = models.User(
        email=email,
        hashed_password=hash_password(PASSWORD),
        full_name=full_name,
        role=role,
        phone=phone,
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    return user


def make_doctor(db, email="doc@test.com", full_name="Dr. Test", minutes=30, price=200000,
                start=time(9), end=time(12), specialty_name="General"):
    specialty = db.query(models.Specialty).filter_by(name=specialty_name).first()
    if not specialty:
        specialty = models.Specialty(name=specialty_name)
        db.add(specialty)
        db.flush()
    user = make_user(db, email, models.UserRole.doctor, full_name)
    doctor = models.Doctor(
        user_id=user.id, specialty_id=specialty.id,
        visit_duration_minutes=minutes, visit_price=price,
    )
    db.add(doctor)
    db.flush()
    # Works every day of the week, so any test date has slots.
    for weekday in range(7):
        db.add(models.DoctorSchedule(doctor_id=doctor.id, day_of_week=weekday,
                                     start_time=start, end_time=end))
    db.commit()
    db.refresh(doctor)
    return doctor


def future_day(days=2) -> date:
    return date.today() + timedelta(days=days)


def slot(day: date, hour=9, minute=0) -> str:
    return datetime.combine(day, time(hour, minute)).isoformat()


@pytest.fixture
def admin(db):
    return make_user(db, "admin@test.com", models.UserRole.admin, "Admin")


@pytest.fixture
def admin_headers(client, admin):
    return login(client, admin.email)


@pytest.fixture
def doctor(db):
    return make_doctor(db)


@pytest.fixture
def doctor_headers(client, doctor):
    return login(client, "doc@test.com")


@pytest.fixture
def patient(db):
    return make_user(db, "patient@test.com", full_name="Patient One", phone="09120000000")


@pytest.fixture
def patient_headers(client, patient):
    return login(client, patient.email)


@pytest.fixture
def booked(client, doctor, patient_headers):
    """An appointment the patient booked with the doctor, two days from now at 09:00."""
    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": slot(future_day())},
        headers=patient_headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


@pytest.fixture
def booked_online(client, doctor, patient_headers):
    """Like `booked`, but the patient chose an online (video) visit."""
    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": slot(future_day()), "visit_type": "online"},
        headers=patient_headers,
    )
    assert response.status_code == 201, response.text
    return response.json()
