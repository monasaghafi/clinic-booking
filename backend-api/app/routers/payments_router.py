from datetime import datetime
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
    """Creates a pending payment. For a real gateway the response carries a
    redirect_url: the frontend sends the patient there to pay."""

    appointment = (
        db.query(models.Appointment)
        .filter(models.Appointment.id == payload.appointment_id)
        .first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")
    if appointment.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your appointment")
    if appointment.status in (
        models.AppointmentStatus.cancelled,
        models.AppointmentStatus.completed,
    ):
        raise HTTPException(status_code=400, detail="This appointment can no longer be paid")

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

    gateway = payments_service.gateway
    # The price fixed at booking time (older appointments have none stored).
    amount = appointment.price if appointment.price is not None else appointment.doctor.visit_price
    try:
        result = gateway.initiate_payment(
            amount=amount,
            description=(
                f"{appointment.service.name if appointment.service else 'ویزیت'} "
                f"{appointment.doctor.user.full_name} - نوبت #{appointment.id}"
            ),
            callback_url=payments_service.PAYMENT_CALLBACK_URL,
            mobile=current_user.phone,
            email=current_user.email,
        )
    except payments_service.PaymentError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    payment = models.Payment(
        appointment_id=appointment.id,
        amount=amount,
        status=models.PaymentStatus.pending,
        provider=gateway.name,
        transaction_id=result.transaction_id,
    )
    db.add(payment)
    db.commit()
    db.refresh(payment)
    # Not stored: it is only needed once, to send the patient to the gateway.
    payment.redirect_url = result.redirect_url
    return payment


def _confirm(db: Session, payment: models.Payment, current_user: models.User) -> models.Payment:
    if payment.appointment.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your payment")
    if payment.status == models.PaymentStatus.paid:
        # Confirming twice (e.g. a double click or a refresh of the callback
        # page) just returns the already-paid payment.
        return payment
    if payment.status != models.PaymentStatus.pending:
        raise HTTPException(status_code=400, detail="This payment can no longer be confirmed")
    if payment.appointment.status == models.AppointmentStatus.cancelled:
        raise HTTPException(status_code=400, detail="This appointment was cancelled")

    verified = payments_service.gateway.verify_payment(payment.transaction_id, payment.amount)
    if not verified:
        payment.status = models.PaymentStatus.failed
        db.commit()
        raise HTTPException(status_code=400, detail="Payment verification failed")

    payment.status = models.PaymentStatus.paid
    payment.paid_at = datetime.utcnow()
    # A confirmed payment also confirms the appointment itself
    payment.appointment.status = models.AppointmentStatus.confirmed

    db.commit()
    db.refresh(payment)
    return payment


@router.post("/{payment_id}/confirm", response_model=schemas.PaymentOut)
def confirm_payment(
    payment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    """Used by the mock flow, which has no payment page: the frontend calls
    this right after initiate. The gateway is still asked to verify, so with
    a real gateway this only succeeds once the patient has actually paid."""

    payment = db.query(models.Payment).filter(models.Payment.id == payment_id).first()
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    return _confirm(db, payment, current_user)


@router.post("/verify", response_model=schemas.PaymentOut)
def verify_payment_callback(
    payload: schemas.PaymentVerify,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.require_role(models.UserRole.patient)),
):
    """Called by the frontend's callback page with the Authority and Status
    query parameters the gateway sent the patient back with."""

    payment = (
        db.query(models.Payment)
        .filter(models.Payment.transaction_id == payload.authority)
        .first()
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    if payment.appointment.patient_id != current_user.id:
        raise HTTPException(status_code=403, detail="Not your payment")

    if payload.status.upper() != "OK" and payment.status == models.PaymentStatus.pending:
        # The patient cancelled on the gateway page, or the bank declined.
        payment.status = models.PaymentStatus.failed
        db.commit()
        raise HTTPException(status_code=400, detail="Payment was not completed")

    return _confirm(db, payment, current_user)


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
