"""Clinic-wide settings and the services doctors offer.

The site can run in two modes (see models.ClinicMode): a multi-doctor clinic,
or a single doctor's own practice that offers several services. The mode only
changes how the site is presented and booked; the data model is the same.
"""

from typing import Optional

from fastapi import HTTPException
from sqlalchemy.orm import Session

from app import models, schemas

SETTINGS_ID = 1


def get_settings(db: Session) -> models.ClinicSettings:
    """Returns the settings row, creating it with defaults on first use."""
    settings = db.get(models.ClinicSettings, SETTINGS_ID)
    if settings is None:
        settings = models.ClinicSettings(
            id=SETTINGS_ID,
            mode=models.ClinicMode.multi_doctor.value,
            clinic_name="کلینیک آنلاین",
        )
        db.add(settings)
        db.commit()
        db.refresh(settings)
    return settings


def _active_doctor(doctor: Optional[models.Doctor]) -> Optional[models.Doctor]:
    return doctor if doctor is not None and doctor.user.is_active else None


def primary_doctor(db: Session, settings: models.ClinicSettings) -> Optional[models.Doctor]:
    """The doctor a single-doctor site is about: the one the admin picked, or
    (if none was picked, or that one was deactivated) the first active doctor."""
    chosen = _active_doctor(settings.primary_doctor)
    if chosen:
        return chosen
    return (
        db.query(models.Doctor)
        .join(models.User)
        .filter(models.User.is_active.is_(True))
        .order_by(models.Doctor.id)
        .first()
    )


def settings_out(db: Session, settings: models.ClinicSettings) -> schemas.ClinicSettingsOut:
    doctor = (
        primary_doctor(db, settings)
        if settings.mode == models.ClinicMode.single_doctor.value
        else None
    )
    return schemas.ClinicSettingsOut(
        mode=settings.mode,
        clinic_name=settings.clinic_name,
        tagline=settings.tagline,
        about=settings.about,
        address=settings.address,
        city=settings.city,
        phone=settings.phone,
        primary_doctor_id=settings.primary_doctor_id,
        primary_doctor=schemas.DoctorOut.model_validate(doctor) if doctor else None,
    )


def get_bookable_service(
    db: Session, doctor: models.Doctor, service_id: Optional[int]
) -> Optional[models.Service]:
    """Validates a service_id sent with a booking or availability request.
    None means a plain visit with the doctor's own duration and price."""
    if service_id is None:
        return None
    service = db.get(models.Service, service_id)
    if service is None or service.doctor_id != doctor.id or not service.is_active:
        raise HTTPException(status_code=404, detail="Service not found for this doctor")
    return service


def delete_service(db: Session, service: models.Service) -> None:
    """Hard-deletes a service nobody booked yet; one that appointments refer
    to is deactivated instead, so their history keeps its name."""
    used = (
        db.query(models.Appointment.id)
        .filter(models.Appointment.service_id == service.id)
        .first()
    )
    if used:
        service.is_active = False
    else:
        db.delete(service)
    db.commit()
