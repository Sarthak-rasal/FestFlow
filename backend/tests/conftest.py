import os
import tempfile
from datetime import datetime, timedelta, timezone

# Use a throwaway database file for tests (must be set before the app is imported)
os.environ["DATABASE_URL"] = f"sqlite:///{tempfile.gettempdir()}/festflow_test.db"
os.environ["SEED_DEMO_DATA"] = "false"

import pytest  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app.db import Base, engine  # noqa: E402
from app.main import app  # noqa: E402


@pytest.fixture(autouse=True)
def fresh_db():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)
    yield


@pytest.fixture
def client():
    with TestClient(app) as c:
        yield c


def signup(client, role, email=None):
    """Register a user and return auth headers for them."""
    res = client.post(
        "/api/auth/register",
        json={"email": email or f"{role}@test.dev", "full_name": role.title(), "password": "secret123", "role": role},
    )
    assert res.status_code == 201, res.text
    return {"Authorization": f"Bearer {res.json()['access_token']}"}


@pytest.fixture
def organizer(client):
    return signup(client, "organizer")


@pytest.fixture
def attendee(client):
    return signup(client, "attendee")


@pytest.fixture
def volunteer(client):
    return signup(client, "volunteer")


def make_event(client, headers, capacity=50, title="Test Fest"):
    start = datetime.now(timezone.utc) + timedelta(days=3)
    res = client.post(
        "/api/events",
        headers=headers,
        json={
            "title": title,
            "venue": "Main Hall",
            "starts_at": start.isoformat(),
            "ends_at": (start + timedelta(hours=4)).isoformat(),
            "ticket_types": [{"name": "General", "price": 200, "capacity": capacity}],
            "schedule": [{"time": "18:00", "title": "Doors open"}],
        },
    )
    assert res.status_code == 201, res.text
    return res.json()
