from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, update
from sqlalchemy.orm import Session, selectinload

from app.config import settings
from app.db import get_db
from app.models import Ticket, TicketType, User, now
from app.qr import make_code, read_code
from app.schemas import BookIn, CheckInIn, CheckInOut, TicketOut
from app.security import require_role

router = APIRouter(prefix="/api", tags=["tickets"])


def ticket_out(t: Ticket) -> TicketOut:
    return TicketOut(
        id=t.id,
        code=make_code(t.id),
        event_id=t.event_id,
        event_title=t.event.title,
        venue=t.event.venue,
        starts_at=t.event.starts_at,
        ticket_type=t.ticket_type.name,
        checked_in_at=t.checked_in_at,
    )


@router.post("/bookings", response_model=list[TicketOut], status_code=201)
def book_tickets(
    data: BookIn,
    user: User = Depends(require_role("attendee")),
    db: Session = Depends(get_db),
):
    if data.quantity > settings.max_tickets_per_booking:
        raise HTTPException(400, f"You can book at most {settings.max_tickets_per_booking} tickets at once")

    ticket_type = db.get(TicketType, data.ticket_type_id)
    if ticket_type is None:
        raise HTTPException(404, "Ticket type not found")
    if ticket_type.event.ends_at < now():
        raise HTTPException(400, "This event is over")

    # THE IMPORTANT PART: preventing double-booking.
    #
    # Reading "remaining" and then saving "sold + 1" in two steps is not safe:
    # two people could both read "1 left" and both get a ticket.
    # Instead we let the database check and add in ONE statement:
    #
    #   UPDATE ticket_types SET sold = sold + qty
    #   WHERE id = ? AND sold + qty <= capacity
    #
    # The database runs one such write at a time, so when two requests race for
    # the last ticket, only the first matches the WHERE. The second updates
    # 0 rows and gets "sold out". The CHECK constraint on the table
    # (sold <= capacity) is a second safety net.
    result = db.execute(
        update(TicketType)
        .where(
            TicketType.id == ticket_type.id,
            TicketType.sold + data.quantity <= TicketType.capacity,
        )
        .values(sold=TicketType.sold + data.quantity)
    )
    if result.rowcount == 0:
        db.rollback()
        raise HTTPException(409, "Sorry, not enough tickets left")

    tickets = [
        Ticket(event_id=ticket_type.event_id, ticket_type_id=ticket_type.id, owner_id=user.id)
        for _ in range(data.quantity)
    ]
    db.add_all(tickets)
    db.commit()  # the seat count and the tickets are saved together, or not at all
    return [ticket_out(t) for t in tickets]


@router.get("/tickets/mine", response_model=list[TicketOut])
def my_tickets(user: User = Depends(require_role("attendee")), db: Session = Depends(get_db)):
    tickets = db.scalars(
        select(Ticket)
        .where(Ticket.owner_id == user.id)
        .order_by(Ticket.booked_at.desc())
        .options(selectinload(Ticket.event), selectinload(Ticket.ticket_type))
    ).all()
    return [ticket_out(t) for t in tickets]


@router.post("/checkin", response_model=CheckInOut)
def check_in(
    data: CheckInIn,
    user: User = Depends(require_role("volunteer", "organizer")),
    db: Session = Depends(get_db),
):
    # 1. Is the QR code genuine? (checks the signature, no database needed)
    ticket_id = read_code(data.code)
    ticket = db.get(Ticket, ticket_id) if ticket_id else None
    if ticket is None:
        return CheckInOut(result="fake", message="Not a valid FestFlow ticket")

    # 2. Is it for this event?
    if ticket.event_id != data.event_id:
        return CheckInOut(result="wrong_event", message=f"This ticket is for {ticket.event.title}")

    # 3. Mark it used, but only if it hasn't been used already.
    #    Same one-statement trick as booking, so a ticket scanned at two gates
    #    at the same moment is only let in once.
    result = db.execute(
        update(Ticket)
        .where(Ticket.id == ticket.id, Ticket.checked_in_at.is_(None))
        .values(checked_in_at=now())
    )
    db.commit()
    db.refresh(ticket)

    details = {
        "attendee": ticket.owner.full_name,
        "ticket_type": ticket.ticket_type.name,
        "checked_in_at": ticket.checked_in_at,
    }
    if result.rowcount == 0:
        return CheckInOut(result="already_used", message="This ticket was already used", **details)
    return CheckInOut(result="ok", message="Welcome in!", **details)
