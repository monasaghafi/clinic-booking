from app import models
from tests.conftest import future_day, make_doctor, slot


def add_service(db, doctor, name="اکو", minutes=60, price=900000, active=True, order=0):
    service = models.Service(doctor_id=doctor.id, name=name, duration_minutes=minutes,
                             price=price, is_active=active, sort_order=order)
    db.add(service)
    db.commit()
    db.refresh(service)
    return service


# ---------- settings ----------

def test_settings_default_to_multi_doctor(client):
    body = client.get("/settings").json()
    assert body["mode"] == "multi_doctor"
    assert body["primary_doctor"] is None
    assert body["clinic_name"]


def test_admin_switches_to_single_doctor_mode(client, admin_headers, doctor):
    response = client.put("/admin/settings", json={
        "mode": "single_doctor", "clinic_name": "مطب دکتر تست", "primary_doctor_id": doctor.id,
    }, headers=admin_headers)
    assert response.status_code == 200, response.text
    public = client.get("/settings").json()
    assert public["mode"] == "single_doctor"
    assert public["clinic_name"] == "مطب دکتر تست"
    assert public["primary_doctor"]["id"] == doctor.id


def test_single_doctor_falls_back_to_first_active_doctor(client, admin_headers, doctor):
    client.put("/admin/settings", json={"mode": "single_doctor"}, headers=admin_headers)
    assert client.get("/settings").json()["primary_doctor"]["id"] == doctor.id


def test_single_doctor_mode_needs_a_doctor(client, admin_headers):
    response = client.put("/admin/settings", json={"mode": "single_doctor"}, headers=admin_headers)
    assert response.status_code == 400
    assert client.get("/settings").json()["mode"] == "multi_doctor"


def test_settings_reject_unknown_mode_and_doctor(client, admin_headers):
    assert client.put("/admin/settings", json={"mode": "x"}, headers=admin_headers).status_code == 422
    assert client.put("/admin/settings", json={"primary_doctor_id": 999},
                      headers=admin_headers).status_code == 404


def test_only_admin_can_change_settings(client, patient_headers, doctor_headers):
    for headers in (patient_headers, doctor_headers):
        assert client.put("/admin/settings", json={"clinic_name": "x"},
                          headers=headers).status_code == 403


# ---------- services ----------

def test_public_services_list_only_active_ones_in_order(client, db, doctor):
    add_service(db, doctor, "دوم", order=2)
    add_service(db, doctor, "اول", order=1)
    add_service(db, doctor, "غیرفعال", active=False)
    names = [s["name"] for s in client.get(f"/doctors/{doctor.id}/services").json()]
    assert names == ["اول", "دوم"]


def test_service_falls_back_to_doctor_duration_and_price(client, db, doctor):
    add_service(db, doctor, "ویزیت", minutes=None, price=None)
    service = client.get(f"/doctors/{doctor.id}/services").json()[0]
    assert service["effective_duration"] == doctor.visit_duration_minutes
    assert service["effective_price"] == doctor.visit_price


def test_admin_service_crud(client, admin_headers, doctor):
    created = client.post("/admin/services", json={
        "doctor_id": doctor.id, "name": "لیزر", "duration_minutes": 40, "price": 500000,
    }, headers=admin_headers)
    assert created.status_code == 201, created.text
    service_id = created.json()["id"]

    updated = client.patch(f"/admin/services/{service_id}", json={"price": 600000},
                           headers=admin_headers)
    assert updated.json()["price"] == 600000

    listed = client.get(f"/admin/services?doctor_id={doctor.id}", headers=admin_headers).json()
    assert [s["id"] for s in listed] == [service_id]

    assert client.delete(f"/admin/services/{service_id}", headers=admin_headers).status_code == 204
    assert client.get("/admin/services", headers=admin_headers).json() == []


def test_admin_cannot_add_service_for_missing_doctor(client, admin_headers):
    response = client.post("/admin/services", json={"doctor_id": 999, "name": "x"},
                           headers=admin_headers)
    assert response.status_code == 404


def test_doctor_manages_own_services(client, db, doctor_headers):
    created = client.post("/doctors/me/services", json={"name": "نوار قلب", "duration_minutes": 15},
                          headers=doctor_headers)
    assert created.status_code == 201, created.text
    service_id = created.json()["id"]
    assert client.patch(f"/doctors/me/services/{service_id}", json={"is_active": False},
                        headers=doctor_headers).json()["is_active"] is False
    assert len(client.get("/doctors/me/services", headers=doctor_headers).json()) == 1
    assert client.delete(f"/doctors/me/services/{service_id}",
                         headers=doctor_headers).status_code == 204


def test_doctor_cannot_touch_another_doctors_service(client, db, doctor_headers):
    other = make_doctor(db, email="other@test.com")
    service = add_service(db, other)
    assert client.patch(f"/doctors/me/services/{service.id}", json={"name": "x"},
                        headers=doctor_headers).status_code == 404
    assert client.delete(f"/doctors/me/services/{service.id}",
                         headers=doctor_headers).status_code == 404


# ---------- booking a service ----------

def test_availability_is_sized_for_the_service(client, db, doctor):
    service = add_service(db, doctor, minutes=60)
    day = future_day()
    plain = client.get(f"/doctors/{doctor.id}/availability?target_date={day}").json()
    sized = client.get(
        f"/doctors/{doctor.id}/availability?target_date={day}&service_id={service.id}"
    ).json()
    assert len(plain) == 6  # 09:00-12:00 in 30-minute visits
    assert [s["start"][11:16] for s in sized] == ["09:00", "10:00", "11:00"]


def test_booking_a_service_uses_its_duration_and_price(client, db, doctor, patient_headers):
    service = add_service(db, doctor, minutes=60, price=900000)
    response = client.post("/appointments", json={
        "doctor_id": doctor.id, "scheduled_at": slot(future_day(), 10), "service_id": service.id,
    }, headers=patient_headers)
    assert response.status_code == 201, response.text
    body = response.json()
    assert body["duration_minutes"] == 60
    assert body["price"] == 900000
    assert body["service"]["name"] == service.name

    # The hour is now blocked for plain 30-minute visits too.
    starts = [s["start"][11:16] for s in client.get(
        f"/doctors/{doctor.id}/availability?target_date={future_day()}").json()]
    assert "10:00" not in starts and "10:30" not in starts

    payment = client.post("/payments/initiate", json={"appointment_id": body["id"]},
                          headers=patient_headers)
    assert payment.json()["amount"] == 900000


def test_price_is_fixed_at_booking_time(client, db, doctor, patient_headers):
    service = add_service(db, doctor, minutes=30, price=100000)
    booked = client.post("/appointments", json={
        "doctor_id": doctor.id, "scheduled_at": slot(future_day()), "service_id": service.id,
    }, headers=patient_headers).json()
    service.price = 999999
    db.commit()
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers)
    assert payment.json()["amount"] == 100000


def test_service_slot_must_fit_the_service_length(client, db, doctor, patient_headers):
    service = add_service(db, doctor, minutes=60)
    # 11:30 is a valid 30-minute slot but a 60-minute service would run past 12:00.
    response = client.post("/appointments", json={
        "doctor_id": doctor.id, "scheduled_at": slot(future_day(), 11, 30), "service_id": service.id,
    }, headers=patient_headers)
    assert response.status_code == 400


def test_cannot_book_inactive_or_foreign_service(client, db, doctor, patient_headers):
    inactive = add_service(db, doctor, active=False)
    other = make_doctor(db, email="other@test.com")
    foreign = add_service(db, other)
    for service in (inactive, foreign):
        response = client.post("/appointments", json={
            "doctor_id": doctor.id, "scheduled_at": slot(future_day()), "service_id": service.id,
        }, headers=patient_headers)
        assert response.status_code == 404


def test_deleting_a_booked_service_deactivates_it(client, db, doctor, admin_headers, patient_headers):
    service = add_service(db, doctor, minutes=30)
    client.post("/appointments", json={
        "doctor_id": doctor.id, "scheduled_at": slot(future_day()), "service_id": service.id,
    }, headers=patient_headers)
    assert client.delete(f"/admin/services/{service.id}", headers=admin_headers).status_code == 204
    db.expire_all()
    kept = db.get(models.Service, service.id)
    assert kept is not None and kept.is_active is False
    appointments = client.get("/appointments/me", headers=patient_headers).json()
    assert appointments[0]["service"]["name"] == service.name


def test_plain_booking_still_works_and_stores_price(client, doctor, booked):
    assert booked["service_id"] is None
    assert booked["price"] == doctor.visit_price
    assert booked["duration_minutes"] == doctor.visit_duration_minutes


# ---------- photos ----------

PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGNgYGD4DwABBAEAwS2OUAAAAABJRU5ErkJggg=="


def test_admin_sets_doctor_photo(client, admin_headers, doctor):
    for photo in (PNG, "images/doctors/doctor-1.svg", "https://cdn.example.com/a.jpg"):
        response = client.patch(f"/admin/doctors/{doctor.id}", json={"avatar_url": photo},
                                headers=admin_headers)
        assert response.status_code == 200, response.text
        assert response.json()["user"]["avatar_url"] == photo
    cleared = client.patch(f"/admin/doctors/{doctor.id}", json={"avatar_url": ""}, headers=admin_headers)
    assert cleared.json()["user"]["avatar_url"] is None


def test_doctor_sets_own_photo(client, doctor_headers):
    response = client.patch("/auth/me", json={"avatar_url": PNG}, headers=doctor_headers)
    assert response.status_code == 200
    assert response.json()["avatar_url"] == PNG


def test_unsafe_or_huge_photos_are_rejected(client, admin_headers, doctor):
    bad = [
        "javascript:alert(1)",
        "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
        "data:text/html;base64,PGI+",
        "data:image/png;base64," + "A" * 400_001,
    ]
    for photo in bad:
        response = client.patch(f"/admin/doctors/{doctor.id}", json={"avatar_url": photo},
                                headers=admin_headers)
        assert response.status_code == 422, photo[:40]
