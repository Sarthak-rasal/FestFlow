"""The headline test: 100 people try to grab the last 10 tickets at the same moment."""

import threading
from concurrent.futures import ThreadPoolExecutor

from conftest import make_event


def test_100_simultaneous_bookings_for_last_10_tickets(client, organizer, attendee):
    event = make_event(client, organizer, capacity=10)
    tier_id = event["ticket_types"][0]["id"]

    start_together = threading.Barrier(100)

    def try_to_book(_):
        start_together.wait()  # all 100 threads fire at once
        res = client.post("/api/bookings", headers=attendee, json={"ticket_type_id": tier_id, "quantity": 1})
        return res.status_code

    with ThreadPoolExecutor(max_workers=100) as pool:
        results = list(pool.map(try_to_book, range(100)))

    assert results.count(201) == 10   # exactly 10 succeed
    assert results.count(409) == 90   # everyone else is told it's sold out

    tier = client.get(f"/api/events/{event['id']}").json()["ticket_types"][0]
    assert tier["sold"] == 10 and tier["remaining"] == 0
    assert len(client.get("/api/tickets/mine", headers=attendee).json()) == 10
