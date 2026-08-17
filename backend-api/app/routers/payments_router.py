from typing import List

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth
from app import payments as payments_service

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post("/initiate", response_model=schemas.PaymentOut)
def initiate_payment(
    payload: schemas.PaymentInitiate,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    appointment = (
        db.query(models.Appointment)
        .filter(models.Appointment.id == payload.appointment_id)
        .first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appointment.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")

    existing_paid = (
        db.query(models.Payment)
        .filter(
            models.Payment.appointment_id == appointment.id,
            models.Payment.status == models.PaymentStatus.paid,
        )
        .first()
    )
    if existing_paid:
        raise HTTPException(status_code=400, detail="This appointment is already paid")

    amount = appointment.doctor.visit_price
    gateway_response = payments_service.gateway.initiate_payment(amount)

    payment = models.Payment(
        appointment_id=appointment.id,
        amount=amount,
        status=models.PaymentStatus.pending,
        provider="mock",
        transaction_id=gateway_response["transaction_id"],
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    return payment


@router.post("/{payment_id}/confirm", response_model=schemas.PaymentOut)
def confirm_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    """Simulates the gateway's callback after the patient completes payment.
    With a real gateway this would be called by your callback_url handler,
    verified against the gateway's servers, not called directly by the
    client — but for this mock flow, calling it directly is what stands in
    for "the patient finished paying on the mock checkout page"."""

    payment = db.query(models.Payment).filter(models.Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.appointment.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your payment")

    verified = payments_service.gateway.verify_payment(payment.transaction_id)
    if not verified:
        payment.status = models.PaymentStatus.failed
        db.commit()
        raise HTTPException(status_code=400, detail="Payment verification failed")

    from datetime import datetime

    payment.status = models.PaymentStatus.paid
    payment.paid_at = datetime.utcnow()

    # A confirmed payment also confirms the appointment itself
    payment.appointment.status = models.AppointmentStatus.confirmed

    db.commit()
    db.refresh(payment)
    return payment


@router.get("/me", response_model=List[schemas.PaymentOut])
def my_payments(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    return (
        db.query(models.Payment)
        .join(models.Appointment)
        .filter(models.Appointment.patient_id == current_user.id)
        .order_by(models.Payment.created_at.desc())
        .all()
    )
