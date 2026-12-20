from tests.conftest import login, make_user


def test_patient_and_doctor_share_one_room(client, booked_online, patient_headers, doctor_headers):
    first = client.post(f"/video-sessions/{booked_online['id']}/start", headers=patient_headers)
    assert first.status_code == 200
    second = client.post(f"/video-sessions/{booked_online['id']}/start", headers=doctor_headers)
    assert second.json()["room_code"] == first.json()["room_code"]

    fetched = client.get(f"/video-sessions/{booked_online['id']}", headers=doctor_headers)
    assert fetched.json()["status"] == "active"

    ended = client.post(f"/video-sessions/{booked_online['id']}/end", headers=doctor_headers)
    assert ended.json()["status"] == "ended"


def test_outsiders_cannot_see_or_end_the_room(client, db, booked_online, patient_headers, admin_headers):
    client.post(f"/video-sessions/{booked_online['id']}/start", headers=patient_headers)
    stranger = make_user(db, "stranger@test.com")
    headers = login(client, stranger.email)
    for h in (headers, admin_headers):
        assert client.post(f"/video-sessions/{booked_online['id']}/start", headers=h).status_code == 403
        assert client.get(f"/video-sessions/{booked_online['id']}", headers=h).status_code == 403
        assert client.post(f"/video-sessions/{booked_online['id']}/end", headers=h).status_code == 403


def test_signaling_relays_between_peers(client):
    with client.websocket_connect("/ws/video/room-1") as a, \
            client.websocket_connect("/ws/video/room-1") as b:
        a.send_text('{"type": "offer", "sdp": "x"}')
        assert b.receive_text() == '{"type": "offer", "sdp": "x"}'
        b.send_text('{"type": "answer"}')
        assert a.receive_text() == '{"type": "answer"}'


def test_in_person_visit_has_no_video_room(client, booked, patient_headers):
    assert booked["visit_type"] == "in_person"
    response = client.post(f"/video-sessions/{booked['id']}/start", headers=patient_headers)
    assert response.status_code == 400


def test_online_visit_type_is_kept(booked_online):
    assert booked_online["visit_type"] == "online"
