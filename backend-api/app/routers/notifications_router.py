from typing import List

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("/me", response_model=List[schemas.NotificationOut])
def my_notifications(
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Works for any logged-in role — a patient sees their own reminders,
    a doctor would see any system notifications sent to them, etc."""

    return (
        db.query(models.NotificationLog)
        .filter(models.NotificationLog.user_id == current_user.id)
        .order_by(models.NotificationLog.created_at.desc())
        .all()
    )
