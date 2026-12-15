from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app import auth, clinic, models, schemas
from app.database import get_db

router = APIRouter(tags=["Clinic settings"])


@router.get("/settings", response_model=schemas.ClinicSettingsOut)
def read_settings(db: Session = Depends(get_db)):
    """Public: the frontend reads this on startup to decide how the site looks
    (a multi-doctor clinic, or one doctor's own practice)."""
    return clinic.settings_out(db, clinic.get_settings(db))


@router.put(
    "/admin/settings",
    response_model=schemas.ClinicSettingsOut,
    dependencies=[Depends(auth.require_role(models.UserRole.admin))],
)
def update_settings(payload: schemas.ClinicSettingsUpdate, db: Session = Depends(get_db)):
    settings = clinic.get_settings(db)
    changes = payload.model_dump(exclude_unset=True)

    if changes.get("primary_doctor_id") is not None:
        doctor = db.get(models.Doctor, changes["primary_doctor_id"])
        if doctor is None:
            raise HTTPException(status_code=404, detail="Doctor not found")

    for field, value in changes.items():
        setattr(settings, field, value)

    if settings.mode == models.ClinicMode.single_doctor.value and not clinic.primary_doctor(db, settings):
        db.rollback()
        raise HTTPException(
            status_code=400, detail="Single-doctor mode needs at least one active doctor"
        )

    db.commit()
    db.refresh(settings)
    return clinic.settings_out(db, settings)
