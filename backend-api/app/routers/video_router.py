"""
Video consultation: session management + WebRTC signaling.

Design: WebRTC itself is peer-to-peer (the doctor's and patient's browsers
send audio/video directly to each other) — a backend server is only needed
to help the two sides find each other and exchange connection setup
messages before that direct link is established. That "help them find each
other" job is called signaling, and it's what the WebSocket endpoint below
does: both browsers connect to /ws/video/{room_code} and the server simply
relays whatever one side sends to the other (SDP offers/answers and ICE
candidates). No media ever flows through this server.

The actual camera/microphone + RTCPeerConnection code lives in the browser
(Angular), since a Python backend has no camera to test with. See the
frontend integration guide for the matching Angular service.
"""

import secrets
from datetime import datetime
from typing import Dict, List

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy.orm import Session

from app.database import get_db
from app import models, schemas, auth

router = APIRouter(tags=["Video Consultation"])


def _get_own_appointment(db: Session, appointment_id: int, user: models.User) -> models.Appointment:
    """Loads the appointment and makes sure `user` is its patient or doctor.
    Admins are not participants in a call, so they are refused too."""
    appointment = (
        db.query(models.Appointment).filter(models.Appointment.id == appointment_id).first()
    )
    if not appointment:
        raise HTTPException(status_code=404, detail="Appointment not found")

    is_patient = user.id == appointment.patient_id
    is_doctor = bool(user.doctor_profile and user.doctor_profile.id == appointment.doctor_id)
    if not (is_patient or is_doctor):
        raise HTTPException(status_code=403, detail="Not your appointment")
    return appointment


@router.post("/video-sessions/{appointment_id}/start", response_model=schemas.VideoSessionOut)
def start_video_session(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    """Either the patient or the doctor on this appointment can start the
    session — whoever joins first effectively creates the room, the other
    side then fetches the same room_code via GET below."""

    appointment = _get_own_appointment(db, appointment_id, current_user)
    if appointment.status == models.AppointmentStatus.cancelled:
        raise HTTPException(status_code=400, detail="This appointment was cancelled")
    if appointment.visit_type != models.VisitType.online:
        raise HTTPException(status_code=400, detail="This is an in-person visit")

    session = (
        db.query(models.VideoSession)
        .filter(models.VideoSession.appointment_id == appointment_id)
        .first()
    )
    if session:
        if session.status == models.VideoSessionStatus.scheduled:
            session.status = models.VideoSessionStatus.active
            session.started_at = datetime.utcnow()
            db.commit()
            db.refresh(session)
        return session

    session = models.VideoSession(
        appointment_id=appointment_id,
        room_code=secrets.token_urlsafe(12),
        status=models.VideoSessionStatus.active,
        started_at=datetime.utcnow(),
    )
    db.add(session)
    db.commit()
    db.refresh(session)
    return session


@router.get("/video-sessions/{appointment_id}", response_model=schemas.VideoSessionOut)
def get_video_session(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _get_own_appointment(db, appointment_id, current_user)
    session = (
        db.query(models.VideoSession)
        .filter(models.VideoSession.appointment_id == appointment_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="No video session for this appointment yet")
    return session


@router.post("/video-sessions/{appointment_id}/end", response_model=schemas.VideoSessionOut)
def end_video_session(
    appointment_id: int,
    db: Session = Depends(get_db),
    current_user: models.User = Depends(auth.get_current_user),
):
    _get_own_appointment(db, appointment_id, current_user)
    session = (
        db.query(models.VideoSession)
        .filter(models.VideoSession.appointment_id == appointment_id)
        .first()
    )
    if not session:
        raise HTTPException(status_code=404, detail="No video session for this appointment")

    session.status = models.VideoSessionStatus.ended
    session.ended_at = datetime.utcnow()
    db.commit()
    db.refresh(session)
    return session


# ---------------- WebRTC signaling (WebSocket) ----------------

class SignalingRoomManager:
    """Keeps track of which WebSocket connections belong to which room_code,
    so a message from one participant can be relayed to the other(s)."""

    def __init__(self):
        self.rooms: Dict[str, List[WebSocket]] = {}

    async def join(self, room_code: str, websocket: WebSocket):
        await websocket.accept()
        self.rooms.setdefault(room_code, []).append(websocket)

    def leave(self, room_code: str, websocket: WebSocket):
        if room_code in self.rooms and websocket in self.rooms[room_code]:
            self.rooms[room_code].remove(websocket)
            if not self.rooms[room_code]:
                del self.rooms[room_code]

    async def relay(self, room_code: str, sender: WebSocket, message: str):
        for peer in self.rooms.get(room_code, []):
            if peer is not sender:
                await peer.send_text(message)


room_manager = SignalingRoomManager()


@router.websocket("/ws/video/{room_code}")
async def video_signaling(websocket: WebSocket, room_code: str):
    """Both the doctor's and patient's browsers connect here with the same
    room_code (obtained from the /video-sessions endpoints above). Whatever
    JSON one side sends (an SDP offer/answer or an ICE candidate) gets
    forwarded verbatim to the other side — this server never inspects or
    stores the contents, it's a pure relay."""

    await room_manager.join(room_code, websocket)
    try:
        while True:
            message = await websocket.receive_text()
            await room_manager.relay(room_code, websocket, message)
    except WebSocketDisconnect:
        room_manager.leave(room_code, websocket)
