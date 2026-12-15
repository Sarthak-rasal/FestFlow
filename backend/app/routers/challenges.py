from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session, selectinload

from app.db import get_db
from app.models import Challenge, ChallengeEntry, Event, User
from app.schemas import ChallengeIn, ChallengeOut, CodeIn, EventTag, Leaderboard, LeaderRow
from app.security import optional_user, require_role

router = APIRouter(prefix="/api/challenges", tags=["challenges"])


def to_out(c: Challenge, completions: int, done: bool, viewer: User | None) -> ChallengeOut:
    return ChallengeOut(
        id=c.id,
        title=c.title,
        description=c.description,
        points=c.points,
        event=EventTag(id=c.event.id, title=c.event.title) if c.event else None,
        completions=completions,
        completed_by_me=done,
        code=c.code if viewer and viewer.id == c.created_by else None,
    )


@router.get("", response_model=list[ChallengeOut])
def list_challenges(viewer: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    challenges = db.scalars(
        select(Challenge).options(selectinload(Challenge.event)).order_by(Challenge.points.desc(), Challenge.id)
    ).all()
    counts = dict(
        db.execute(select(ChallengeEntry.challenge_id, func.count()).group_by(ChallengeEntry.challenge_id)).all()
    )
    done = set()
    if viewer:
        done = set(db.scalars(select(ChallengeEntry.challenge_id).where(ChallengeEntry.user_id == viewer.id)))
    return [to_out(c, counts.get(c.id, 0), c.id in done, viewer) for c in challenges]


@router.post("", response_model=ChallengeOut, status_code=201)
def create_challenge(
    data: ChallengeIn,
    user: User = Depends(require_role("organizer")),
    db: Session = Depends(get_db),
):
    if data.event_id and db.get(Event, data.event_id) is None:
        raise HTTPException(404, "Event not found")
    challenge = Challenge(created_by=user.id, **data.model_dump())
    challenge.code = data.code.strip()
    db.add(challenge)
    db.commit()
    db.refresh(challenge)
    return to_out(challenge, 0, False, user)


@router.post("/{challenge_id}/complete", response_model=ChallengeOut)
def complete_challenge(
    challenge_id: int,
    data: CodeIn,
    user: User = Depends(require_role("attendee")),
    db: Session = Depends(get_db),
):
    challenge = db.get(Challenge, challenge_id)
    if challenge is None:
        raise HTTPException(404, "Challenge not found")
    if data.code.strip().lower() != challenge.code.strip().lower():
        raise HTTPException(400, "That code isn't right. Check it and try again.")

    # The (challenge, user) primary key makes the database reject a second entry,
    # so even two clicks at the same moment can only earn the points once.
    db.add(ChallengeEntry(challenge_id=challenge.id, user_id=user.id))
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(409, "You've already completed this challenge")

    completions = db.scalar(select(func.count()).where(ChallengeEntry.challenge_id == challenge.id))
    return to_out(challenge, completions, True, user)


@router.get("/leaderboard", response_model=Leaderboard)
def leaderboard(viewer: User | None = Depends(optional_user), db: Session = Depends(get_db)):
    """Attendees ranked by total challenge points."""
    rows = db.execute(
        select(User.id, User.full_name, func.sum(Challenge.points), func.count())
        .join(ChallengeEntry, ChallengeEntry.user_id == User.id)
        .join(Challenge, Challenge.id == ChallengeEntry.challenge_id)
        .group_by(User.id, User.full_name)
        .order_by(func.sum(Challenge.points).desc(), func.min(ChallengeEntry.completed_at))
    ).all()

    ranked = [
        LeaderRow(rank=i + 1, name=name, points=points, completed=count, is_me=bool(viewer and viewer.id == uid))
        for i, (uid, name, points, count) in enumerate(rows)
    ]
    me = next((r for r in ranked if r.is_me), None)
    return Leaderboard(top=ranked[:10], me=me)
