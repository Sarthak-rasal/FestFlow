import math
from collections import Counter
from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Event, ScheduleItem, Ticket, TicketType, User, now
from app.schemas import EventIn, EventOut, EventPage, EventStats, TierStats
from app.security import require_role

router = APIRouter(prefix="/api/events", tags=["events"])

PAGE_SIZE = 9


def load_event(db: Session, event_id: int) -> Event:
    event = db.scalar(
        select(Event)
        .where(Event.id == event_id)
        .options(selectinload(Event.ticket_types), selectinload(Event.schedule))
    )
    if event is None:
        raise HTTPException(404, "Event not found")
    return event


@router.get("", response_model=EventPage)
def list_events(
    page: int = Query(1, ge=1),
    page_size: int = Query(PAGE_SIZE, ge=1, le=50),
    search: str = "",
    db: Session = Depends(get_db),
):
    """Upcoming events, soonest first, 9 per page by default."""
    query = select(Event).where(Event.ends_at >= now())
    if search:
        query = query.where(Event.title.ilike(f"%{search}%"))

    total = db.scalar(select(func.count()).select_from(query.subquery()))
    events = db.scalars(
        query.order_by(Event.starts_at)
        .offset((page - 1) * page_size)
        .limit(page_size)
        .options(selectinload(Event.ticket_types), selectinload(Event.schedule))
    ).all()
    return EventPage(items=events, total=total, page=page, pages=max(1, math.ceil(total / page_size)))


@router.get("/mine", response_model=list[EventOut])
def my_events(user: User = Depends(require_role("organizer")), db: Session = Depends(get_db)):
    return db.scalars(
        select(Event)
        .where(Event.organizer_id == user.id)
        .order_by(Event.starts_at)
        .options(selectinload(Event.ticket_types), selectinload(Event.schedule))
    ).all()


@router.get("/{event_id}", response_model=EventOut)
def get_event(event_id: int, db: Session = Depends(get_db)):
    return load_event(db, event_id)


@router.post("", response_model=EventOut, status_code=201)
def create_event(
    data: EventIn,
    user: User = Depends(require_role("organizer")),
    db: Session = Depends(get_db),
):
    event = Event(
        organizer_id=user.id,
        title=data.title,
        description=data.description,
        venue=data.venue,
        starts_at=data.starts_at,
        ends_at=data.ends_at,
        ticket_types=[TicketType(**t.model_dump()) for t in data.ticket_types],
        schedule=[ScheduleItem(**s.model_dump()) for s in data.schedule],
    )
    db.add(event)
    db.commit()
    return load_event(db, event.id)


@router.get("/{event_id}/stats", response_model=EventStats)
def event_stats(
    event_id: int,
    tz_offset: int = Query(0, description="Your timezone in minutes ahead of UTC, e.g. 330 for India"),
    user: User = Depends(require_role("organizer")),
    db: Session = Depends(get_db),
):
    """Numbers for the organizer dashboard: sales, check-ins and charts."""
    event = load_event(db, event_id)
    if event.organizer_id != user.id:
        raise HTTPException(403, "This is not your event")

    tickets = db.scalars(select(Ticket).where(Ticket.event_id == event_id)).all()
    prices = {t.id: t.price for t in event.ticket_types}
    sold = len(tickets)
    checked_in = sum(1 for t in tickets if t.checked_in_at)
    capacity = sum(t.capacity for t in event.ticket_types)

    # group sales by the organizer's local day and hour
    shift = timedelta(minutes=tz_offset)
    local_times = [t.booked_at + shift for t in tickets]
    by_day = Counter(t.strftime("%Y-%m-%d") for t in local_times)
    by_hour = Counter(t.hour for t in local_times)

    return EventStats(
        event_id=event.id,
        title=event.title,
        capacity=capacity,
        sold=sold,
        remaining=capacity - sold,
        checked_in=checked_in,
        check_in_rate=round(100 * checked_in / sold, 1) if sold else 0.0,
        revenue=sum(prices[t.ticket_type_id] for t in tickets),
        tiers=[TierStats(name=t.name, sold=t.sold, capacity=t.capacity) for t in event.ticket_types],
        sales_by_day=[{"day": d, "tickets": n} for d, n in sorted(by_day.items())],
        sales_by_hour=[{"hour": h, "tickets": by_hour.get(h, 0)} for h in range(24)],
    )
