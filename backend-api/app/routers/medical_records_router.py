from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/medical-records", tags=["Medical Records"])


@router.post(
    "",
    response_model=schemas.MedicalRecordOut,
    dependencies=[Depends(auth.require_role(models.UserRole.doctor))],
)
def create_medical_record(
    payload: schemas.MedicalRecordCreate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Only the doctor who owns the profile can write a record. If an
    appointment_id is given, it must belong to that same doctor+patient pair
    so a doctor can't attach notes to someone else's appointment."""

    doctor_profile = current_user.doctor_profile
    if not doctor_profile:
        raise HTTPException(status_code=400, detail="This user has no doctor profile")

    patient = db.query(models.User).filter(models.User.id == payload.patient_id).first()
    if not patient or patient.role != models.UserRole.patient:
        raise HTTPException(status_code=404, detail="Patient not found")

    if payload.appointment_id:
        appointment = (
            db.query(models.Appointment)
            .filter(models.Appointment.id == payload.appointment_id)
            .first()
        )
        if not appointment:
            raise HTTPException(status_code=404, detail="Appointment not found")
        if (
            appointment.doctor_id != doctor_profile.id
            or appointment.patient_id != payload.patient_id
        ):
            raise HTTPException(
                status_code=400,
                detail="Appointment does not match this doctor/patient pair",
            )

    record = models.MedicalRecord(
        patient_id=payload.patient_id,
        doctor_id=doctor_profile.id,
        appointment_id=payload.appointment_id,
        diagnosis=payload.diagnosis,
        notes=payload.notes,
        prescription=payload.prescription,
        visibility=payload.visibility,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@router.patch(
    "/{record_id}",
    response_model=schemas.MedicalRecordOut,
    dependencies=[Depends(auth.require_role(models.UserRole.doctor))],
)
def update_medical_record(
    record_id: int,
    payload: schemas.MedicalRecordUpdate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    record = (
        db.query(models.MedicalRecord).filter(models.MedicalRecord.id == record_id).first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Medical record not found")

    doctor_profile = current_user.doctor_profile
    if not doctor_profile or record.doctor_id != doctor_profile.id:
        raise HTTPException(status_code=403, detail="Not your medical record")

    update_data = payload.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(record, field, value)

    db.commit()
    db.refresh(record)
    return record


@router.get("/me", response_model=List[schemas.MedicalRecordOut])
def my_medical_records(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    """A patient can only see records marked visible_to_patient — anything
    marked staff_only is filtered out before it ever reaches this response."""

    return (
        db.query(models.MedicalRecord)
        .filter(
            models.MedicalRecord.patient_id == current_user.id,
            models.MedicalRecord.visibility == models.RecordVisibility.visible_to_patient,
        )
        .order_by(models.MedicalRecord.created_at.desc())
        .all()
    )


@router.get(
    "/patient/{patient_id}",
    response_model=List[schemas.MedicalRecordOut],
    dependencies=[
        Depends(auth.require_role(models.UserRole.doctor, models.UserRole.admin))
    ],
)
def patient_medical_history(patient_id: int, db: Session = Depends(get_db)):
    """Doctors and admins see the full history (including staff_only notes)
    so care isn't accidentally hidden from the people treating the patient."""

    return (
        db.query(models.MedicalRecord)
        .filter(models.MedicalRecord.patient_id == patient_id)
        .order_by(models.MedicalRecord.created_at.desc())
        .all()
    )
