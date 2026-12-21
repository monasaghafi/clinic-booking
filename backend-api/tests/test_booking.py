from datetime import datetime, time, timedelta, date

from app import models
from tests.conftest import future_day, login, make_doctor, make_user, slot


def test_availability_lists_slots_from_schedule(client, doctor):
    day = future_day()
    response = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(day)})
    assert response.status_code == 200
    starts = [s["start"] for s in response.json()]
    # 09:00-12:00 with 30 minute visits -> 6 slots
    assert len(starts) == 6
    assert starts[0] == slot(day, 9, 0)
    assert starts[-1] == slot(day, 11, 30)


def test_availability_hides_past_slots(client, doctor):
    yesterday = date.today() - timedelta(days=1)
    response = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(yesterday)})
    assert response.json() == []


def test_booking_removes_slot_and_blocks_double_booking(client, doctor, booked, db):
    day = future_day()
    response = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(day)})
    starts = [s["start"] for s in response.json()]
    assert slot(day, 9, 0) not in starts
    assert len(starts) == 5

    other = make_user(db, "other@test.com")
    headers = login(client, other.email)
    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": slot(day, 9, 0)},
        headers=headers,
    )
    assert response.status_code == 409


def test_booking_outside_working_hours_is_rejected(client, doctor, patient_headers):
    day = future_day()
    for when in (slot(day, 8, 0), slot(day, 12, 0), slot(day, 9, 10)):
        response = client.post(
            "/appointments",
            json={"doctor_id": doctor.id, "scheduled_at": when},
            headers=patient_headers,
        )
        assert response.status_code == 400, when


def test_booking_in_the_past_is_rejected(client, doctor, patient_headers):
    yesterday = date.today() - timedelta(days=1)
    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": slot(yesterday, 9, 0)},
        headers=patient_headers,
    )
    assert response.status_code == 400


def test_cancelled_slot_becomes_free_again(client, doctor, booked, patient_headers):
    response = client.post(f"/appointments/{booked['id']}/cancel", headers=patient_headers)
    assert response.status_code == 200
    assert response.json()["status"] == "cancelled"

    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": booked["scheduled_at"]},
        headers=patient_headers,
    )
    assert response.status_code == 201


def test_existing_longer_appointment_blocks_overlapping_slots(client, db, doctor, patient):
    # Appointment booked when visits were 60 minutes, then the doctor
    # switched to 30 minute visits: both 09:00 and 09:30 must stay blocked.
    day = future_day()
    db.add(models.Appointment(
        patient_id=patient.id, doctor_id=doctor.id,
        scheduled_at=datetime.combine(day, time(9)), duration_minutes=60,
    ))
    db.commit()
    response = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(day)})
    starts = [s["start"] for s in response.json()]
    assert slot(day, 9, 0) not in starts
    assert slot(day, 9, 30) not in starts
    assert slot(day, 10, 0) in starts


def test_deactivated_doctor_is_hidden_and_unbookable(client, db, doctor, patient_headers):
    doctor.user.is_active = False
    db.commit()
    assert client.get("/doctors").json() == []
    response = client.post(
        "/appointments",
        json={"doctor_id": doctor.id, "scheduled_at": slot(future_day())},
        headers=patient_headers,
    )
    assert response.status_code == 404


def test_list_doctors_filters_by_specialty(client, db):
    a = make_doctor(db, "a@doc.com", specialty_name="Cardio")
    make_doctor(db, "b@doc.com", specialty_name="Skin")
    response = client.get("/doctors", params={"specialty_id": a.specialty_id})
    assert [d["id"] for d in response.json()] == [a.id]


def test_patient_and_doctor_views(client, booked, patient_headers, doctor_headers):
    mine = client.get("/appointments/me", headers=patient_headers).json()
    assert [a["id"] for a in mine] == [booked["id"]]
    theirs = client.get("/appointments/doctor-view", headers=doctor_headers).json()
    assert [a["id"] for a in theirs] == [booked["id"]]
    assert theirs[0]["patient"]["full_name"] == "Patient One"


def test_cancel_ownership(client, db, booked):
    stranger = make_user(db, "stranger@test.com")
    headers = login(client, stranger.email)
    assert client.post(f"/appointments/{booked['id']}/cancel", headers=headers).status_code == 403


def test_doctor_updates_status_of_own_appointment_only(client, db, booked, doctor_headers):
    response = client.patch(
        f"/appointments/{booked['id']}/status",
        params={"new_status": "completed"},
        headers=doctor_headers,
    )
    assert response.status_code == 200
    assert response.json()["status"] == "completed"

    make_doctor(db, "other@doc.com")
    other = login(client, "other@doc.com")
    response = client.patch(
        f"/appointments/{booked['id']}/status",
        params={"new_status": "cancelled"},
        headers=other,
    )
    assert response.status_code == 403


def test_completed_appointment_cannot_be_cancelled(client, booked, doctor_headers, patient_headers):
    client.patch(f"/appointments/{booked['id']}/status", params={"new_status": "completed"},
                 headers=doctor_headers)
    response = client.post(f"/appointments/{booked['id']}/cancel", headers=patient_headers)
    assert response.status_code == 400
