from tests.conftest import login, make_user


def test_pay_confirms_appointment(client, booked, patient_headers):
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers)
    assert payment.status_code == 200
    body = payment.json()
    assert body["status"] == "pending"
    assert body["amount"] == 200000

    confirmed = client.post(f"/payments/{body['id']}/confirm", headers=patient_headers)
    assert confirmed.status_code == 200
    assert confirmed.json()["status"] == "paid"

    appointments = client.get("/appointments/me", headers=patient_headers).json()
    assert appointments[0]["status"] == "confirmed"

    # confirming again is harmless, paying again is refused
    again = client.post(f"/payments/{body['id']}/confirm", headers=patient_headers)
    assert again.status_code == 200
    assert client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                       headers=patient_headers).status_code == 400

    history = client.get("/payments/me", headers=patient_headers).json()
    assert [p["id"] for p in history] == [body["id"]]


def test_cannot_pay_for_someone_else(client, db, booked, patient_headers):
    stranger = make_user(db, "stranger@test.com")
    headers = login(client, stranger.email)
    assert client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                       headers=headers).status_code == 403

    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    assert client.post(f"/payments/{payment['id']}/confirm", headers=headers).status_code == 403


def test_cannot_pay_for_cancelled_appointment(client, booked, patient_headers):
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    client.post(f"/appointments/{booked['id']}/cancel", headers=patient_headers)

    assert client.post(f"/payments/{payment['id']}/confirm",
                       headers=patient_headers).status_code == 400
    assert client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                       headers=patient_headers).status_code == 400


# ---------------- ZarinPal (HTTP calls are faked) ----------------

import httpx  # noqa: E402
import pytest  # noqa: E402

from app import payments  # noqa: E402


class FakeZarinPal:
    def __init__(self, verify_code=100):
        self.verify_code = verify_code
        self.calls = []

    def __call__(self, url, json, headers, timeout):
        self.calls.append((url, json))
        if url.endswith("/request.json"):
            body = {"data": {"code": 100, "authority": "A000000000000000000000000000000ABCDE"},
                    "errors": []}
        else:
            body = {"data": {"code": self.verify_code, "ref_id": 12345}, "errors": []}
        return httpx.Response(200, json=body)


@pytest.fixture
def zarinpal(monkeypatch):
    fake = FakeZarinPal()
    monkeypatch.setattr(httpx, "post", fake)
    monkeypatch.setattr(payments, "gateway",
                        payments.ZarinPalGateway("x" * 36, sandbox=True))
    return fake


def test_zarinpal_redirect_and_verify(client, booked, patient_headers, zarinpal):
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    assert payment["provider"] == "zarinpal"
    assert payment["redirect_url"] == (
        "https://sandbox.zarinpal.com/pg/StartPay/A000000000000000000000000000000ABCDE")
    request_url, request_body = zarinpal.calls[0]
    assert request_url == "https://sandbox.zarinpal.com/pg/v4/payment/request.json"
    assert request_body["amount"] == 200000
    assert request_body["currency"] == "IRT"

    verified = client.post(
        "/payments/verify",
        json={"authority": payment["transaction_id"], "status": "OK"},
        headers=patient_headers,
    )
    assert verified.status_code == 200, verified.text
    assert verified.json()["status"] == "paid"
    verify_url, verify_body = zarinpal.calls[1]
    assert verify_url.endswith("/pg/v4/payment/verify.json")
    assert verify_body["authority"] == payment["transaction_id"]
    assert client.get("/appointments/me", headers=patient_headers).json()[0]["status"] == "confirmed"


def test_zarinpal_cancelled_on_gateway_page(client, booked, patient_headers, zarinpal):
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    response = client.post("/payments/verify",
                           json={"authority": payment["transaction_id"], "status": "NOK"},
                           headers=patient_headers)
    assert response.status_code == 400
    assert len(zarinpal.calls) == 1  # verify.json never called
    history = client.get("/payments/me", headers=patient_headers).json()
    assert history[0]["status"] == "failed"


def test_zarinpal_verify_rejected(client, booked, patient_headers, zarinpal):
    zarinpal.verify_code = -51
    payment = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                          headers=patient_headers).json()
    response = client.post("/payments/verify",
                           json={"authority": payment["transaction_id"], "status": "OK"},
                           headers=patient_headers)
    assert response.status_code == 400
    assert client.get("/appointments/me", headers=patient_headers).json()[0]["status"] == "pending"


def test_zarinpal_unreachable_returns_502(client, booked, patient_headers, monkeypatch):
    def boom(*args, **kwargs):
        raise httpx.ConnectError("no route")

    monkeypatch.setattr(httpx, "post", boom)
    monkeypatch.setattr(payments, "gateway", payments.ZarinPalGateway("x" * 36))
    response = client.post("/payments/initiate", json={"appointment_id": booked["id"]},
                           headers=patient_headers)
    assert response.status_code == 502
