# FestFlow: a simple event ticketing app

Organizers create events with ticket types. Attendees browse events, book tickets and get QR codes. Volunteers scan the QR codes at the gate. Everyone can chat in a live feed and earn points by completing fest challenges. Remaining tickets update live, and two people can never book the last ticket at the same moment.

![Organizer dashboard](docs/dashboard.png)

## Features

| Role | What they can do |
|---|---|
| **Attendee** | Browse and search events, see live "tickets left", book tickets, view QR tickets, complete challenges with secret codes and climb the leaderboard |
| **Organizer** | Create events with venue, schedule and ticket types (price and capacity), see a live dashboard with sales charts and check-in rate, create challenges, remove feed posts |
| **Volunteer** | Scan tickets with the phone or laptop camera; the app rejects used, fake and wrong-event tickets |
| **Everyone** | Post in the live feed (for the whole fest or for one event), like posts and see new posts appear on their own |

## Screenshots

| Login | Events | Booking | QR tickets |
|---|---|---|---|
| ![](docs/login.png) | ![](docs/events.png) | ![](docs/booking.png) | ![](docs/tickets.png) |

| Live feed | Challenges | Gate scanner |
|---|---|---|
| ![](docs/feed.png) | ![](docs/challenges.png) | ![](docs/scan.png) |

## Design

The logo is an original **FF** emblem: a holographic ticket with two slanted F letters cut through it. It plays a short foil-shine intro when the login page opens and doubles as the browser tab icon.

The interface is themed like a venue at night: deep indigo background with slowly drifting stage-light glows, frosted-glass panels, and one holographic foil gradient (inspired by the hologram on a real ticket) used on buttons, the logo and the tickets. Event cards look like ticket stubs with a perforated edge, and each ticket in *My tickets* is a holographic pass whose foil shifts as you move the pointer over it.

- Fonts: **Unbounded** for headings and **Manrope** for text, loaded from Google Fonts (the app falls back to the system font when offline).
- Fully responsive down to phone width, keyboard focus is visible, and animations switch off when the device is set to reduce motion.

## Tech stack

- **Backend:** Python, FastAPI, SQLAlchemy, SQLite, JWT login, pytest
- **Frontend:** React (Vite), React Router, Recharts for charts, `qrcode.react` to draw QR codes, `html5-qrcode` for camera scanning

## How to run (Windows)

You need **Python 3.10 or newer** and **Node.js 20.19 or newer** (the current LTS version is fine).

**1. Backend** (first terminal):

```powershell
cd backend
python -m venv venv
venv\Scripts\python -m pip install -r requirements.txt
venv\Scripts\python -m uvicorn app.main:app --reload
```

The API runs at http://localhost:8000. Interactive API docs are at **http://localhost:8000/docs**.
On first start the app creates `festflow.db` and fills it with demo events.

**2. Frontend** (second terminal):

```powershell
cd frontend
npm install
npm run dev
```

Open **http://localhost:5173**.

> On Mac/Linux, use `venv/bin/python` instead of `venv\Scripts\python`.

### Demo accounts (password: `password`)

| Role | Email |
|---|---|
| Organizer | organizer@festflow.dev |
| Volunteer | volunteer@festflow.dev |
| Attendee | attendee@festflow.dev |

To reset the demo data, stop the backend, delete `backend/festflow.db` and start it again.

### Try the full flow

1. Log in as the **attendee**, open an event, pick a ticket type and book. Your QR tickets appear on *My Tickets*.
2. Log in as the **volunteer**, open *Scan Tickets*, click **Start camera** and show a QR code. You can also click *copy code* on a ticket and paste it in the box.
3. Scan the same ticket again. It says **"already used"**. Change one letter of the code and it says **"Not a valid FestFlow ticket"**.
4. Log in as the **organizer** and open the event *Dashboard*. Sales and check-ins update every 5 seconds.
5. Open **Feed** and post something. Open the same page in another browser window and watch it appear on its own.
6. Open **Challenges** as the attendee and try the code `EARLYBIRD` on the "Early bird" challenge. Organizers can see every challenge's secret code on that page.

## How it works

### Stopping double-booking (the important part)

The unsafe way is to read how many tickets are left and then save `sold + 1` as a second step. If two people do this at the same moment, both can read "1 left" and both get the ticket.

FestFlow lets the database do the check and the update in **one statement**:

```sql
UPDATE ticket_types
SET sold = sold + :qty
WHERE id = :id AND sold + :qty <= capacity
```

The database runs these writes one at a time. When two requests race for the last ticket, only the first one matches the `WHERE`. The second one changes 0 rows, so the API tells that user "Sorry, not enough tickets left". A `CHECK (sold <= capacity)` constraint on the table is a second safety net.

The test `tests/test_race.py` proves it: **100 simultaneous requests try to book the last 10 tickets, and exactly 10 succeed.**

Check-in uses the same idea (`UPDATE tickets SET checked_in_at = now WHERE id = ? AND checked_in_at IS NULL`), so a ticket scanned at two gates at once only gets in once.

### QR tickets that can't be faked

Each QR code holds `<ticket id>.<signature>`. The signature is an HMAC-SHA256 of the ticket id, made with a secret key that only the server knows. Anyone can read a QR code, but without the key nobody can make a valid one. If any character changes, the signature no longer matches and the ticket is rejected.

### Live updates

The event page and the organizer dashboard fetch fresh numbers every 5 seconds, so "tickets left" and check-in counts update on their own.

## Running the tests

```powershell
cd backend
venv\Scripts\python -m pytest
```

There are 26 tests. They cover login and roles, creating events, pagination, booking, sold-out handling, the overselling safety net, check-in (valid, duplicate, fake and wrong event), the 100-request race, feed posts, likes and delete rights, challenge codes, the leaderboard, and 10 simultaneous challenge submissions earning the points only once.

## Project structure

```
backend/
  app/
    main.py          app setup, creates tables, loads demo data
    models.py        database tables: User, Event, TicketType, ScheduleItem, Ticket,
                     Post, PostLike, Challenge, ChallengeEntry
    schemas.py       request and response shapes (validation)
    security.py      password hashing, JWT tokens, role checks
    qr.py            signing and checking QR codes
    seed.py          demo data
    routers/
      auth.py        register, login, me
      events.py      list, view, create events, organizer stats
      tickets.py     book tickets, my tickets, check-in
      feed.py        live feed: posts, likes, delete
      challenges.py  challenges, secret codes, leaderboard
  tests/             pytest tests
frontend/
  src/
    App.jsx          navigation and routes per role
    api.js           fetch helper
    auth.jsx         login state
    ui.jsx           shared pieces: FF emblem, date stub, meters
    Feed.jsx         the live feed (used on its own page and on each event page)
    pages/           Login, Events, EventDetail, MyTickets, FeedPage, Challenges,
                     OrganizerEvents, CreateEvent, Dashboard, Scan
```

## Notes

- Browsers only allow camera access on `localhost` or over `https://`. To scan with a phone on your Wi-Fi, use the paste-code box, or serve the app over HTTPS.
- Change `JWT_SECRET` and `TICKET_SECRET` (in a `backend/.env` file) before putting this online.
