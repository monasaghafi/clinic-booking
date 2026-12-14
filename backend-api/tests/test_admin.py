from tests.conftest import PASSWORD, future_day, login, slot


def test_specialty_crud(client, admin_headers):
    created = client.post("/admin/specialties", json={"name": "Cardio"}, headers=admin_headers)
    assert created.status_code == 200
    sid = created.json()["id"]
    assert client.post("/admin/specialties", json={"name": "Cardio"},
                       headers=admin_headers).status_code == 400

    renamed = client.patch(f"/admin/specialties/{sid}", json={"name": "Heart"}, headers=admin_headers)
    assert renamed.json()["name"] == "Heart"
    assert client.delete(f"/admin/specialties/{sid}", headers=admin_headers).status_code == 204
    assert client.get("/admin/specialties", headers=admin_headers).json() == []


def test_cannot_delete_specialty_in_use(client, admin_headers, doctor):
    response = client.delete(f"/admin/specialties/{doctor.specialty_id}", headers=admin_headers)
    assert response.status_code == 400


def test_create_doctor_and_schedule(client, admin_headers):
    sid = client.post("/admin/specialties", json={"name": "Skin"}, headers=admin_headers).json()["id"]
    response = client.post(
        "/admin/doctors",
        json={"email": "new@doc.com", "password": PASSWORD, "full_name": "Dr New",
              "specialty_id": sid, "visit_duration_minutes": 20, "visit_price": 300000},
        headers=admin_headers,
    )
    assert response.status_code == 200
    doctor = response.json()
    assert doctor["user"]["role"] == "doctor"

    day = future_day()
    response = client.post(
        f"/admin/doctors/{doctor['id']}/schedules",
        json={"day_of_week": day.weekday(), "start_time": "10:00", "end_time": "11:00"},
        headers=admin_headers,
    )
    assert response.status_code == 200
    slots = client.get(f"/doctors/{doctor['id']}/availability",
                       params={"target_date": str(day)}).json()
    assert len(slots) == 3  # 20 minute visits in one hour

    # the new doctor can log in
    login(client, "new@doc.com")


def test_schedule_validation(client, admin_headers, doctor):
    bad_times = client.post(
        f"/admin/doctors/{doctor.id}/schedules",
        json={"day_of_week": 1, "start_time": "12:00", "end_time": "09:00"},
        headers=admin_headers,
    )
    assert bad_times.status_code == 422
    bad_day = client.post(
        f"/admin/doctors/{doctor.id}/schedules",
        json={"day_of_week": 7, "start_time": "09:00", "end_time": "12:00"},
        headers=admin_headers,
    )
    assert bad_day.status_code == 422

    schedule_id = doctor.schedules[0].id
    bad_update = client.patch(
        f"/admin/doctors/{doctor.id}/schedules/{schedule_id}",
        json={"end_time": "08:00"},
        headers=admin_headers,
    )
    assert bad_update.status_code == 422


def test_deactivate_and_reactivate_doctor(client, admin_headers, doctor):
    response = client.patch(f"/admin/doctors/{doctor.id}", json={"is_active": False},
                            headers=admin_headers)
    assert response.json()["user"]["is_active"] is False
    assert client.get("/doctors").json() == []
    assert len(client.get("/admin/doctors", headers=admin_headers).json()) == 1

    client.patch(f"/admin/doctors/{doctor.id}", json={"is_active": True}, headers=admin_headers)
    assert len(client.get("/doctors").json()) == 1


def test_stats_and_all_appointments(client, admin_headers, booked, patient_headers):
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    client.post(f"/payments/{payment['id']}/confirm", headers=patient_headers)

    stats = client.get("/admin/stats", headers=admin_headers).json()
    assert stats["total_patients"] == 1
    assert stats["total_doctors"] == 1
    assert stats["confirmed_appointments"] == 1
    assert stats["total_revenue"] == 200000

    confirmed = client.get("/admin/appointments", params={"status": "confirmed"},
                           headers=admin_headers).json()
    assert [a["id"] for a in confirmed] == [booked["id"]]
