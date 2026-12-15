import threading
from concurrent.futures import ThreadPoolExecutor

from conftest import make_event, signup


# ---------- live feed ----------
def test_posting_needs_login(client):
    assert client.post("/api/posts", json={"text": "hi"}).status_code == 401


def test_post_shows_up_in_feed_and_event_feed(client, organizer, attendee):
    event = make_event(client, organizer)
    client.post("/api/posts", headers=attendee, json={"text": "See you there!", "event_id": event["id"]})
    client.post("/api/posts", headers=attendee, json={"text": "General chat"})

    everything = client.get("/api/posts").json()
    assert [p["text"] for p in everything] == ["General chat", "See you there!"]  # newest first

    event_feed = client.get(f"/api/posts?event_id={event['id']}").json()
    assert [p["text"] for p in event_feed] == ["See you there!"]
    assert event_feed[0]["event"]["title"] == event["title"]


def test_empty_or_too_long_posts_rejected(client, attendee):
    assert client.post("/api/posts", headers=attendee, json={"text": "   "}).status_code == 400
    assert client.post("/api/posts", headers=attendee, json={"text": "x" * 281}).status_code == 422


def test_like_toggles(client, attendee, volunteer):
    post = client.post("/api/posts", headers=attendee, json={"text": "Like me"}).json()
    like = client.post(f"/api/posts/{post['id']}/like", headers=volunteer).json()
    assert like == {"likes": 1, "liked": True}
    unlike = client.post(f"/api/posts/{post['id']}/like", headers=volunteer).json()
    assert unlike == {"likes": 0, "liked": False}


def test_only_author_or_organizer_can_delete(client, organizer, attendee):
    post = client.post("/api/posts", headers=attendee, json={"text": "Mine"}).json()
    other = signup(client, "attendee", "other@test.dev")
    assert client.delete(f"/api/posts/{post['id']}", headers=other).status_code == 403
    assert client.delete(f"/api/posts/{post['id']}", headers=organizer).status_code == 204
    assert client.get("/api/posts").json() == []


# ---------- challenges ----------
def new_challenge(client, organizer, points=50, code="SECRET"):
    res = client.post(
        "/api/challenges",
        headers=organizer,
        json={"title": "Find the stall", "description": "Look around", "points": points, "code": code},
    )
    assert res.status_code == 201, res.text
    return res.json()


def test_only_organizers_create_challenges(client, attendee):
    res = client.post("/api/challenges", headers=attendee, json={"title": "x", "points": 5, "code": "abc"})
    assert res.status_code == 403


def test_code_is_hidden_from_attendees(client, organizer, attendee):
    new_challenge(client, organizer)
    assert client.get("/api/challenges", headers=organizer).json()[0]["code"] == "SECRET"
    assert client.get("/api/challenges", headers=attendee).json()[0]["code"] is None


def test_wrong_code_rejected_right_code_accepted_once(client, organizer, attendee):
    c = new_challenge(client, organizer)
    url = f"/api/challenges/{c['id']}/complete"

    assert client.post(url, headers=attendee, json={"code": "nope"}).status_code == 400
    done = client.post(url, headers=attendee, json={"code": "secret"})  # not case-sensitive
    assert done.status_code == 200 and done.json()["completed_by_me"]
    assert client.post(url, headers=attendee, json={"code": "SECRET"}).status_code == 409


def test_double_submit_at_same_moment_counts_once(client, organizer, attendee):
    c = new_challenge(client, organizer, points=40)
    start = threading.Barrier(10)

    def submit(_):
        start.wait()
        return client.post(f"/api/challenges/{c['id']}/complete", headers=attendee, json={"code": "SECRET"}).status_code

    with ThreadPoolExecutor(max_workers=10) as pool:
        results = list(pool.map(submit, range(10)))

    assert results.count(200) == 1 and results.count(409) == 9
    board = client.get("/api/challenges/leaderboard", headers=attendee).json()
    assert board["me"]["points"] == 40


def test_leaderboard_ranks_by_points(client, organizer):
    big = new_challenge(client, organizer, points=100, code="BIG")
    small = new_challenge(client, organizer, points=10, code="SMALL")
    asha = signup(client, "attendee", "asha@test.dev")
    ravi = signup(client, "attendee", "ravi@test.dev")
    client.post(f"/api/challenges/{small['id']}/complete", headers=asha, json={"code": "SMALL"})
    client.post(f"/api/challenges/{big['id']}/complete", headers=ravi, json={"code": "BIG"})
    client.post(f"/api/challenges/{small['id']}/complete", headers=ravi, json={"code": "SMALL"})

    top = client.get("/api/challenges/leaderboard").json()["top"]
    assert [(r["rank"], r["points"]) for r in top] == [(1, 110), (2, 10)]
