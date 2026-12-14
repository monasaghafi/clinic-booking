from tests.conftest import login, make_user


def test_patient_and_doctor_share_one_room(client, booked, patient_headers, doctor_headers):
    first = client.post(f"/video-sessions/{booked['id']}/start", headers=patient_headers)
    assert first.status_code == 200
    second = client.post(f"/video-sessions/{booked['id']}/start", headers=doctor_headers)
    assert second.json()["room_code"] == first.json()["room_code"]

    fetched = client.get(f"/video-sessions/{booked['id']}", headers=doctor_headers)
    assert fetched.json()["status"] == "active"

    ended = client.post(f"/video-sessions/{booked['id']}/end", headers=doctor_headers)
    assert ended.json()["status"] == "ended"


def test_outsiders_cannot_see_or_end_the_room(client, db, booked, patient_headers, admin_headers):
    client.post(f"/video-sessions/{booked['id']}/start", headers=patient_headers)
    stranger = make_user(db, "stranger@test.com")
    headers = login(client, stranger.email)
    for h in (headers, admin_headers):
        assert client.post(f"/video-sessions/{booked['id']}/start", headers=h).status_code == 403
        assert client.get(f"/video-sessions/{booked['id']}", headers=h).status_code == 403
        assert client.post(f"/video-sessions/{booked['id']}/end", headers=h).status_code == 403


def test_signaling_relays_between_peers(client):
    with client.websocket_connect("/ws/video/room-1") as a, \
            client.websocket_connect("/ws/video/room-1") as b:
        a.send_text('{"type": "offer", "sdp": "x"}')
        assert b.receive_text() == '{"type": "offer", "sdp": "x"}'
        b.send_text('{"type": "answer"}')
        assert a.receive_text() == '{"type": "answer"}'
