"""Demo data so the app isn't empty on first run.

Logins (password for all: password):
  organizer@festflow.dev   volunteer@festflow.dev   attendee@festflow.dev

seed() runs on an empty database. seed_extras() adds the newer demo content
(more events, feed posts, challenges) and is safe to run on an existing database.
"""

import random
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Challenge, ChallengeEntry, Event, Post, PostLike, ScheduleItem, Ticket, TicketType, User, now
from app.security import hash_password


def build_event(organizer_id, title, description, venue, days_ahead, start_utc, hours, tiers, schedule):
    """start_utc is the start hour in UTC (India is UTC + 5:30)."""
    today = now().replace(hour=0, minute=0, second=0, microsecond=0)
    start = today + timedelta(days=days_ahead, hours=start_utc)
    return Event(
        organizer_id=organizer_id,
        title=title,
        description=description,
        venue=venue,
        starts_at=start,
        ends_at=start + timedelta(hours=hours),
        ticket_types=[TicketType(name=n, price=p, capacity=c) for n, p, c in tiers],
        schedule=[ScheduleItem(time=t, title=s) for t, s in schedule],
    )


def seed(db: Session) -> None:
    if db.scalar(select(User).limit(1)):
        return  # already has data

    password = hash_password("password")
    organizer = User(email="organizer@festflow.dev", full_name="Olivia Organizer", role="organizer", password_hash=password)
    volunteer = User(email="volunteer@festflow.dev", full_name="Vikram Volunteer", role="volunteer", password_hash=password)
    attendee = User(email="attendee@festflow.dev", full_name="Asha Attendee", role="attendee", password_hash=password)
    guests = [
        User(email=f"guest{i}@festflow.dev", full_name=f"Guest {i}", role="attendee", password_hash=password)
        for i in range(1, 21)
    ]
    db.add_all([organizer, volunteer, attendee, *guests])
    db.flush()

    def event(*args):
        return build_event(organizer.id, *args)

    music = event(
        "Campus Music Night",
        "Three local bands, one big stage and food stalls all evening.",
        "Open Air Theatre, Main Campus",
        7, 12.5, 5,  # 12:30 UTC = 18:00 in India
        [("General", 299, 200), ("VIP", 799, 30), ("Front Row", 1499, 5)],
        [("18:00", "Gates open"), ("18:30", "Opening act"), ("20:00", "Headliner"), ("22:30", "Close")],
    )
    tech = event(
        "Tech Talks 2027",
        "Short talks on AI, web development and startups, followed by networking.",
        "Seminar Hall B",
        14, 4.5, 6,  # 10:00 in India
        [("Student", 0, 150), ("Professional", 499, 80)],
        [("10:00", "Welcome"), ("10:15", "Talk: Building with AI"), ("12:00", "Lunch"), ("13:00", "Startup panel")],
    )
    food = event(
        "Street Food Carnival",
        "Forty food stalls, live music and a dessert competition.",
        "City Grounds",
        21, 6.5, 8,  # 12:00 in India
        [("Entry", 99, 500), ("Tasting Pass", 399, 100)],
        [("12:00", "Stalls open"), ("16:00", "Dessert contest"), ("20:00", "Close")],
    )
    db.add_all([music, tech, food])
    db.flush()

    # Some past bookings so the organizer's charts have something to show
    rng = random.Random(42)
    tickets = []
    for ev, n in ((music, 60), (tech, 35), (food, 25)):
        for _ in range(n):
            tier = rng.choice(ev.ticket_types[:2])
            booked = now() - timedelta(days=rng.randint(0, 6), hours=rng.choice([1, 2, 3, 5, 8, 9, 10, 11, 12]))
            tickets.append(Ticket(event_id=ev.id, ticket_type_id=tier.id, owner_id=rng.choice(guests).id, booked_at=booked))
            tier.sold += 1
    # the demo attendee owns two tickets already
    for tier in (music.ticket_types[0], tech.ticket_types[0]):
        tickets.append(Ticket(event_id=tier.event_id, ticket_type_id=tier.id, owner_id=attendee.id))
        tier.sold += 1
    # a few people already checked in for the music night (as if early entry)
    for t in [t for t in tickets if t.event_id == music.id][:12]:
        t.checked_in_at = now()

    db.add_all(tickets)
    db.commit()


# ---------------------------------------------------------------------------
# Extra demo content
# ---------------------------------------------------------------------------

CROWD = [
    "Riya Sharma", "Arjun Mehta", "Sneha Iyer", "Kabir Singh", "Ananya Rao", "Rohan Das",
    "Meera Nair", "Aditya Kulkarni", "Ishita Bose", "Farhan Qureshi", "Tanvi Joshi", "Nikhil Reddy",
]

EXTRA_EVENTS = [
    ("Robotics Expo", "Student-built robots, a line-follower race and a drone obstacle course.",
     "Engineering Block Atrium", 3, 4.5, 7,
     [("Visitor", 0, 300), ("Workshop Pass", 249, 40)],
     [("10:00", "Doors open"), ("11:30", "Line-follower race"), ("14:00", "Drone obstacle course"), ("16:00", "Awards")]),
    ("Stand-up Comedy Night", "Four comics, one mic and a lot of college jokes.",
     "Main Auditorium", 5, 14.0, 2.5,
     [("Balcony", 199, 120), ("Front Stalls", 449, 60)],
     [("19:30", "Show starts"), ("21:45", "Meet the comics")]),
    ("Inter-College Football Final", "The two best college teams in the city play for the trophy.",
     "University Sports Ground", 9, 11.0, 3,
     [("Stands", 49, 800), ("Pitchside", 149, 100)],
     [("16:00", "Gates open"), ("16:30", "Kick-off"), ("18:30", "Trophy ceremony")]),
    ("Photography Walk", "A guided walk through the old city at golden hour, with tips from a pro photographer.",
     "Meet at the Clock Tower", 11, 11.0, 3,
     [("Walker", 149, 40)],
     [("16:30", "Meet and intro"), ("17:00", "Walk begins"), ("19:00", "Photo review over chai")]),
    ("Classical Dance Evening", "Bharatanatyam and Kathak performances by students and guest artists.",
     "Open Air Theatre, Main Campus", 16, 12.5, 3,
     [("General", 0, 400), ("Reserved", 299, 80)],
     [("18:00", "Welcome"), ("18:15", "Bharatanatyam"), ("19:30", "Kathak")]),
    ("Startup Pitch Day", "Student founders pitch to real investors. Vote for the audience favourite.",
     "Incubation Centre", 18, 5.5, 6,
     [("Audience", 99, 150), ("Founder Pass", 0, 20)],
     [("11:00", "Opening keynote"), ("12:00", "Pitch round 1"), ("14:30", "Pitch round 2"), ("16:30", "Results")]),
    ("Esports Showdown", "Campus teams battle it out on the big screen. Bring your loudest cheers.",
     "Student Centre Hall", 24, 8.5, 8,
     [("Spectator", 79, 250), ("Team Entry", 499, 16)],
     [("14:00", "Group stage"), ("18:00", "Semi-finals"), ("20:30", "Grand final")]),
    ("Open Mic Poetry", "Read your own poems or just listen. All languages welcome.",
     "Library Lawn", 27, 12.5, 2,
     [("Listener", 0, 100), ("Performer", 0, 20)],
     [("18:00", "Sign-ups"), ("18:30", "Open mic")]),
    ("Midnight Movie Marathon", "Three cult classics back to back on an outdoor screen, popcorn included.",
     "Hostel Grounds", 30, 15.5, 7,
     [("Bean Bag", 199, 150), ("Blanket Spot", 99, 200)],
     [("21:00", "Film 1"), ("23:30", "Film 2"), ("02:00", "Film 3")]),
]

# (title, description, points, secret code, event title or None)
CHALLENGES = [
    ("Early bird", "Get to Campus Music Night before 6:30 pm. The code is on the welcome board at the gate.",
     50, "EARLYBIRD", "Campus Music Night"),
    ("Ask a speaker", "Ask a question during any talk at Tech Talks 2027. The speaker will tell you the code.",
     40, "CURIOUS", "Tech Talks 2027"),
    ("Food explorer", "Try food from three different stalls at the Street Food Carnival. The third stall has the code.",
     30, "SPICY3", "Street Food Carnival"),
    ("Cheer squad", "Cheer loud at the Inter-College Football Final. A volunteer in the stands hands out the code.",
     30, "GOAL", "Inter-College Football Final"),
    ("Golden hour shot", "Join the Photography Walk and share your best photo in the live feed. Show it to the guide for the code.",
     25, "GOLDEN", "Photography Walk"),
    ("Say hello", "Visit the FestFlow help desk at any event and say hi. The code is written on the desk.",
     10, "HELLO", None),
]

# (author: "organizer" | "volunteer" | crowd index, text, event title or None)
POSTS = [
    (0, "Can't wait for the movie marathon. Bean bags all the way!", "Midnight Movie Marathon"),
    (1, "The photography walk last year was amazing. Highly recommend it if you're new to the city.", "Photography Walk"),
    ("organizer", "New challenge: say hello at the help desk for 10 easy points. Check the Challenges page.", None),
    (2, "Anyone want to team up for the challenges? I've got three done so far.", None),
    (3, "Our team made it into the Esports Showdown! Come cheer for us in the grand final.", "Esports Showdown"),
    (4, "Front stall tickets for the comedy night are going fast. Just booked two.", "Stand-up Comedy Night"),
    ("organizer", "Yes! More than half the stalls are fully vegetarian, and every stall marks its veg options.", "Street Food Carnival"),
    (5, "Is the Street Food Carnival veg-friendly? Asking for my whole hostel.", "Street Food Carnival"),
    ("volunteer", "Volunteers: meet at the main gate 30 minutes before doors open, with your phone charged for scanning.", None),
    (6, "Tech Talks has a free Student pass. Grabbed mine already, the AI talk looks great.", "Tech Talks 2027"),
    (7, "Who else is going to the headliner set? Looking for people to go with.", "Campus Music Night"),
    ("organizer", "Gates open at 6 pm for Campus Music Night. Keep your QR ticket ready on your phone to get in faster.", "Campus Music Night"),
]


def seed_extras(db: Session) -> None:
    organizer = db.scalar(select(User).where(User.email == "organizer@festflow.dev"))
    if organizer is None:
        return
    volunteer = db.scalar(select(User).where(User.email == "volunteer@festflow.dev"))
    attendee = db.scalar(select(User).where(User.email == "attendee@festflow.dev"))
    rng = random.Random(7)

    # people who post, like, buy tickets and take part in challenges
    password = None
    crowd = []
    for name in CROWD:
        email = f"{name.split()[0].lower()}@festflow.dev"
        user = db.scalar(select(User).where(User.email == email))
        if user is None:
            password = password or hash_password("password")
            user = User(email=email, full_name=name, role="attendee", password_hash=password)
            db.add(user)
        crowd.append(user)
    db.flush()

    # more events, each with some tickets already sold
    existing = set(db.scalars(select(Event.title)))
    for args in EXTRA_EVENTS:
        if args[0] in existing:
            continue
        ev = build_event(organizer.id, *args)
        db.add(ev)
        db.flush()
        for tier in ev.ticket_types:
            for _ in range(int(tier.capacity * rng.uniform(0.05, 0.45))):
                booked = now() - timedelta(days=rng.randint(0, 6), hours=rng.randint(0, 14))
                db.add(Ticket(event_id=ev.id, ticket_type_id=tier.id, owner_id=rng.choice(crowd).id, booked_at=booked))
                tier.sold += 1

    events = {e.title: e for e in db.scalars(select(Event))}

    if db.scalar(select(Challenge).limit(1)) is None:
        challenges = []
        for title, description, points, code, event_title in CHALLENGES:
            ev = events.get(event_title)
            challenges.append(Challenge(
                created_by=organizer.id, title=title, description=description, points=points, code=code,
                event_id=ev.id if ev else None,
            ))
        db.add_all(challenges)
        db.flush()
        for person in crowd:
            for c in rng.sample(challenges, rng.randint(0, 4)):
                db.add(ChallengeEntry(challenge_id=c.id, user_id=person.id,
                                      completed_at=now() - timedelta(hours=rng.randint(1, 72))))
        if attendee:  # the demo attendee has done the easy one, so you can see a completed challenge
            db.add(ChallengeEntry(challenge_id=challenges[-1].id, user_id=attendee.id))

    if db.scalar(select(Post).limit(1)) is None:
        authors = {"organizer": organizer, "volunteer": volunteer or organizer}
        for i, (who, text, event_title) in enumerate(POSTS):
            author = authors[who] if isinstance(who, str) else crowd[who]
            ev = events.get(event_title)
            post = Post(author_id=author.id, event_id=ev.id if ev else None, text=text,
                        created_at=now() - timedelta(minutes=(len(POSTS) - i) * 37))
            db.add(post)
            db.flush()
            for fan in rng.sample(crowd, rng.randint(0, 9)):
                db.add(PostLike(post_id=post.id, user_id=fan.id))

    db.commit()
