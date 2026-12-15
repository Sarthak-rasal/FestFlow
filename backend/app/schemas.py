from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, model_validator


class ORM(BaseModel):
    model_config = ConfigDict(from_attributes=True)


# ---------- auth ----------
class RegisterIn(BaseModel):
    email: EmailStr
    full_name: str = Field(min_length=1, max_length=120)
    password: str = Field(min_length=6, max_length=72)
    role: Literal["organizer", "volunteer", "attendee"] = "attendee"


class LoginIn(BaseModel):
    email: EmailStr
    password: str


class UserOut(ORM):
    id: int
    email: str
    full_name: str
    role: str


class TokenOut(BaseModel):
    access_token: str
    user: UserOut


# ---------- events ----------
class TicketTypeIn(BaseModel):
    name: str = Field(min_length=1, max_length=100)
    price: int = Field(ge=0)
    capacity: int = Field(gt=0)


class TicketTypeOut(ORM):
    id: int
    name: str
    price: int
    capacity: int
    sold: int
    remaining: int


class ScheduleItemIn(BaseModel):
    time: str = Field(min_length=1, max_length=10)
    title: str = Field(min_length=1, max_length=200)


class ScheduleItemOut(ORM):
    time: str
    title: str


class EventIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = ""
    venue: str = Field(min_length=1, max_length=200)
    starts_at: datetime
    ends_at: datetime
    ticket_types: list[TicketTypeIn] = Field(min_length=1)
    schedule: list[ScheduleItemIn] = []

    @model_validator(mode="after")
    def check_times(self):
        if self.ends_at <= self.starts_at:
            raise ValueError("End time must be after start time")
        return self


class EventOut(ORM):
    id: int
    organizer_id: int
    title: str
    description: str
    venue: str
    starts_at: datetime
    ends_at: datetime
    ticket_types: list[TicketTypeOut]
    schedule: list[ScheduleItemOut]


class EventPage(BaseModel):
    items: list[EventOut]
    total: int
    page: int
    pages: int


# ---------- bookings & tickets ----------
class BookIn(BaseModel):
    ticket_type_id: int
    quantity: int = Field(ge=1)


class TicketOut(BaseModel):
    id: str
    code: str  # what goes inside the QR
    event_id: int
    event_title: str
    venue: str
    starts_at: datetime
    ticket_type: str
    checked_in_at: datetime | None


class CheckInIn(BaseModel):
    event_id: int
    code: str


class CheckInOut(BaseModel):
    result: Literal["ok", "already_used", "fake", "wrong_event"]
    message: str
    attendee: str | None = None
    ticket_type: str | None = None
    checked_in_at: datetime | None = None


# ---------- stats ----------
class TierStats(BaseModel):
    name: str
    sold: int
    capacity: int


class EventStats(BaseModel):
    event_id: int
    title: str
    capacity: int
    sold: int
    remaining: int
    checked_in: int
    check_in_rate: float  # percent of sold tickets that have checked in
    revenue: int
    tiers: list[TierStats]
    sales_by_day: list[dict]   # [{"day": "2026-12-13", "tickets": 4}]
    sales_by_hour: list[dict]  # [{"hour": 18, "tickets": 7}]


# ---------- live feed ----------
class PostIn(BaseModel):
    text: str = Field(min_length=1, max_length=280)
    event_id: int | None = None


class Author(BaseModel):
    id: int
    name: str
    role: str


class EventTag(BaseModel):
    id: int
    title: str


class PostOut(BaseModel):
    id: int
    text: str
    created_at: datetime
    author: Author
    event: EventTag | None
    likes: int
    liked_by_me: bool
    can_delete: bool


class LikeOut(BaseModel):
    likes: int
    liked: bool


# ---------- challenges ----------
class ChallengeIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    description: str = Field("", max_length=500)
    points: int = Field(ge=1, le=1000)
    code: str = Field(min_length=3, max_length=40)
    event_id: int | None = None


class ChallengeOut(BaseModel):
    id: int
    title: str
    description: str
    points: int
    event: EventTag | None
    completions: int
    completed_by_me: bool
    code: str | None = None  # only shown to the organizer who made it


class CodeIn(BaseModel):
    code: str = Field(min_length=1, max_length=40)


class LeaderRow(BaseModel):
    rank: int
    name: str
    points: int
    completed: int
    is_me: bool = False


class Leaderboard(BaseModel):
    top: list[LeaderRow]
    me: LeaderRow | None = None
