from tests.conftest import login, make_doctor


def create_record(client, headers, patient_id, appointment_id=None, visibility="visible_to_patient"):
    return client.post(
        "/medical-records",
        json={"patient_id": patient_id, "appointment_id": appointment_id, "diagnosis": "Flu",
              "notes": "Rest", "visibility": visibility},
        headers=headers,
    )


def test_visibility_rules(client, patient, booked, doctor_headers, patient_headers, admin_headers):
    assert create_record(client, doctor_headers, patient.id, booked["id"]).status_code == 200
    assert create_record(client, doctor_headers, patient.id, visibility="staff_only").status_code == 200

    mine = client.get("/medical-records/me", headers=patient_headers).json()
    assert len(mine) == 1
    assert mine[0]["visibility"] == "visible_to_patient"

    for headers in (doctor_headers, admin_headers):
        full = client.get(f"/medical-records/patient/{patient.id}", headers=headers).json()
        assert len(full) == 2


def test_patient_cannot_write_or_read_others(client, patient, patient_headers):
    assert create_record(client, patient_headers, patient.id).status_code == 403
    assert client.get(f"/medical-records/patient/{patient.id}",
                      headers=patient_headers).status_code == 403


def test_only_author_can_edit(client, db, patient, doctor_headers):
    record = create_record(client, doctor_headers, patient.id).json()
    updated = client.patch(f"/medical-records/{record['id']}", json={"prescription": "Tea"},
                           headers=doctor_headers)
    assert updated.json()["prescription"] == "Tea"

    make_doctor(db, "other@doc.com")
    other = login(client, "other@doc.com")
    assert client.patch(f"/medical-records/{record['id']}", json={"notes": "x"},
                        headers=other).status_code == 403


def test_appointment_must_match_doctor_and_patient(client, db, patient, booked):
    make_doctor(db, "other@doc.com")
    other = login(client, "other@doc.com")
    assert create_record(client, other, patient.id, booked["id"]).status_code == 400
