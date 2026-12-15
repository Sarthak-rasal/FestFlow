import pytest
from sqlalchemy.exc import IntegrityError

from app.db import SessionLocal
from app.models import TicketType
from conftest import make_event


def book(client, headers, ticket_type_id, quantity=1):
    return client.post("/api/bookings", headers=headers, json={"ticket_type_id": ticket_type_id, "quantity": quantity})


def test_booking_issues_tickets_and_reduces_capacity(client, organizer, attendee):
    event = make_event(client, organizer, capacity=10)
    tier = event["ticket_types"][0]

    res = book(client, attendee, tier["id"], 3)
    assert res.status_code == 201
    assert len(res.json()) == 3

    tier_now = client.get(f"/api/events/{event['id']}").json()["ticket_types"][0]
    assert tier_now["sold"] == 3 and tier_now["remaining"] == 7
    assert len(client.get("/api/tickets/mine", headers=attendee).json()) == 3


def test_cannot_book_more_than_remaining(client, organizer, attendee):
    tier = make_event(client, organizer, capacity=2)["ticket_types"][0]
    assert book(client, attendee, tier["id"], 2).status_code == 201
    res = book(client, attendee, tier["id"], 1)
    assert res.status_code == 409


def test_only_attendees_can_book(client, organizer, volunteer):
    tier = make_event(client, organizer)["ticket_types"][0]
    assert book(client, volunteer, tier["id"]).status_code == 403


def test_database_refuses_overselling(client, organizer):
    """Even if the code had a bug, the CHECK constraint stops sold > capacity."""
    tier = make_event(client, organizer, capacity=5)["ticket_types"][0]
    with SessionLocal() as db:
        db.get(TicketType, tier["id"]).sold = 6
        with pytest.raises(IntegrityError):
            db.commit()


def test_checkin_valid_then_duplicate(client, organizer, attendee, volunteer):
    event = make_event(client, organizer)
    code = book(client, attendee, event["ticket_types"][0]["id"]).json()[0]["code"]

    first = client.post("/api/checkin", headers=volunteer, json={"event_id": event["id"], "code": code}).json()
    assert first["result"] == "ok"

    second = client.post("/api/checkin", headers=volunteer, json={"event_id": event["id"], "code": code}).json()
    assert second["result"] == "already_used"


def test_checkin_rejects_forged_code(client, organizer, attendee, volunteer):
    event = make_event(client, organizer)
    code = book(client, attendee, event["ticket_types"][0]["id"]).json()[0]["code"]
    ticket_id = code.split(".")[0]

    for fake in [f"{ticket_id}.0000000000000000", "hello", f"{ticket_id}"]:
        res = client.post("/api/checkin", headers=volunteer, json={"event_id": event["id"], "code": fake}).json()
        assert res["result"] == "fake", fake


def test_checkin_rejects_ticket_for_other_event(client, organizer, attendee, volunteer):
    event_a = make_event(client, organizer, title="A")
    event_b = make_event(client, organizer, title="B")
    code = book(client, attendee, event_a["ticket_types"][0]["id"]).json()[0]["code"]
    res = client.post("/api/checkin", headers=volunteer, json={"event_id": event_b["id"], "code": code}).json()
    assert res["result"] == "wrong_event"


def test_attendees_cannot_check_in_tickets(client, organizer, attendee):
    event = make_event(client, organizer)
    code = book(client, attendee, event["ticket_types"][0]["id"]).json()[0]["code"]
    res = client.post("/api/checkin", headers=attendee, json={"event_id": event["id"], "code": code})
    assert res.status_code == 403
