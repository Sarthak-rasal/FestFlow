from conftest import make_event, signup


def test_register_and_login(client):
    signup(client, "attendee", "asha@test.dev")
    res = client.post("/api/auth/login", json={"email": "asha@test.dev", "password": "secret123"})
    assert res.status_code == 200
    token = res.json()["access_token"]

    me = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert me.json()["role"] == "attendee"


def test_wrong_password_rejected(client):
    signup(client, "attendee", "asha@test.dev")
    res = client.post("/api/auth/login", json={"email": "asha@test.dev", "password": "nope-nope"})
    assert res.status_code == 401


def test_duplicate_email_rejected(client):
    signup(client, "attendee", "asha@test.dev")
    res = client.post(
        "/api/auth/register",
        json={"email": "asha@test.dev", "full_name": "A", "password": "secret123", "role": "attendee"},
    )
    assert res.status_code == 400


def test_endpoints_need_login(client):
    assert client.get("/api/tickets/mine").status_code == 401


def test_only_organizers_create_events(client, organizer, attendee):
    make_event(client, organizer)
    res = client.post("/api/events", headers=attendee, json={})
    assert res.status_code == 403


def test_list_events_is_paginated(client, organizer):
    for i in range(12):
        make_event(client, organizer, title=f"Event {i}")
    page1 = client.get("/api/events?page=1").json()
    page2 = client.get("/api/events?page=2").json()
    assert page1["total"] == 12 and page1["pages"] == 2
    assert len(page1["items"]) == 9 and len(page2["items"]) == 3


def test_stats_only_for_own_events(client, organizer):
    event = make_event(client, organizer)
    other = signup(client, "organizer", "other@test.dev")
    assert client.get(f"/api/events/{event['id']}/stats", headers=organizer).status_code == 200
    assert client.get(f"/api/events/{event['id']}/stats", headers=other).status_code == 403
