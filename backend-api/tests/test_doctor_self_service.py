from tests.conftest import future_day


def test_doctor_updates_own_profile(client, doctor_headers):
    response = client.patch("/doctors/me", json={"bio": "Hello", "visit_price": 500000},
                            headers=doctor_headers)
    assert response.status_code == 200
    assert response.json()["bio"] == "Hello"
    assert response.json()["visit_price"] == 500000


def test_doctor_manages_own_schedule(client, doctor, doctor_headers):
    schedules = client.get("/doctors/me/schedules", headers=doctor_headers).json()
    assert len(schedules) == 7

    day = future_day()
    today_schedule = next(s for s in schedules if s["day_of_week"] == day.weekday())
    response = client.patch(
        f"/doctors/me/schedules/{today_schedule['id']}",
        json={"start_time": "10:00", "end_time": "11:00"},
        headers=doctor_headers,
    )
    assert response.status_code == 200
    slots = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(day)}).json()
    assert len(slots) == 2

    assert client.delete(f"/doctors/me/schedules/{today_schedule['id']}",
                         headers=doctor_headers).status_code == 204
    slots = client.get(f"/doctors/{doctor.id}/availability", params={"target_date": str(day)}).json()
    assert slots == []

    created = client.post(
        "/doctors/me/schedules",
        json={"day_of_week": day.weekday(), "start_time": "16:00", "end_time": "17:00"},
        headers=doctor_headers,
    )
    assert created.status_code == 200


def test_patient_cannot_use_doctor_endpoints(client, patient_headers):
    assert client.patch("/doctors/me", json={"bio": "x"}, headers=patient_headers).status_code == 403
    assert client.get("/doctors/me/schedules", headers=patient_headers).status_code == 403
