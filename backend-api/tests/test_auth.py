from app import models
from tests.conftest import PASSWORD, login, make_user


def test_register_creates_patient_even_if_role_is_sent(client):
    response = client.post(
        "/auth/register",
        json={"email": "new@test.com", "password": PASSWORD, "full_name": "New", "role": "admin"},
    )
    assert response.status_code == 201
    assert response.json()["role"] == "patient"


def test_register_rejects_duplicate_email(client, patient):
    response = client.post(
        "/auth/register",
        json={"email": patient.email, "password": PASSWORD, "full_name": "Dup"},
    )
    assert response.status_code == 400


def test_login_and_me(client, patient):
    headers = login(client, patient.email)
    me = client.get("/auth/me", headers=headers)
    assert me.status_code == 200
    assert me.json()["email"] == patient.email


def test_login_wrong_password(client, patient):
    response = client.post("/auth/login", data={"username": patient.email, "password": "nope"})
    assert response.status_code == 401


def test_me_requires_token(client):
    assert client.get("/auth/me").status_code == 401


def test_update_profile(client, patient_headers):
    response = client.patch(
        "/auth/me",
        json={"phone": "09121111111", "gender": "female", "date_of_birth": "1995-05-01"},
        headers=patient_headers,
    )
    assert response.status_code == 200
    body = response.json()
    assert body["phone"] == "09121111111"
    assert body["gender"] == "female"
    assert body["full_name"] == "Patient One"  # untouched


def test_deactivated_user_cannot_login_or_use_old_token(client, db):
    user = make_user(db, "gone@test.com")
    headers = login(client, user.email)
    user.is_active = False
    db.commit()

    assert client.get("/auth/me", headers=headers).status_code == 401
    response = client.post("/auth/login", data={"username": user.email, "password": PASSWORD})
    assert response.status_code == 403


def test_role_guard(client, patient_headers):
    assert client.get("/admin/stats", headers=patient_headers).status_code == 403
    assert client.get("/appointments/doctor-view", headers=patient_headers).status_code == 403


def test_admin_role_value(db):
    admin = make_user(db, "a@test.com", models.UserRole.admin)
    assert admin.role == models.UserRole.admin
