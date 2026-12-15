import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, clock, longDate, rupees } from "../api";
import { DateStub, Meter, PinIcon, SkeletonCards } from "../ui";

// what to show as the price on a card
const priceLabel = (event) => {
  const prices = event.ticket_types.map((t) => t.price);
  if (prices.every((p) => p === 0)) return "Free entry";
  if (prices.includes(0)) return "Free option";
  return `From ${rupees(Math.min(...prices))}`;
};

const totals = (event) => ({
  remaining: event.ticket_types.reduce((s, t) => s + t.remaining, 0),
  capacity: event.ticket_types.reduce((s, t) => s + t.capacity, 0),
});

// Ticks every second until the event starts
function Countdown({ to }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const left = Math.max(0, new Date(to) - now);
  const parts = [
    [Math.floor(left / 86400000), "days"],
    [Math.floor(left / 3600000) % 24, "hrs"],
    [Math.floor(left / 60000) % 60, "min"],
    [Math.floor(left / 1000) % 60, "sec"],
  ];
  return (
    <div className="countdown" aria-label="Time until the event starts">
      {parts.map(([n, label]) => (
        <div key={label}>
          <span>{String(n).padStart(2, "0")}</span>
          <small>{label}</small>
        </div>
      ))}
    </div>
  );
}

function FeaturedEvent({ event }) {
  const { remaining, capacity } = totals(event);
  return (
    <Link to={`/events/${event.id}`} className="featured">
      <div className="featured-info">
        <p className="featured-kicker">Next up</p>
        <h2>{event.title}</h2>
        <p className="meta">
          {longDate(event.starts_at)}, {clock(event.starts_at)}
          <br />
          <PinIcon /> {event.venue}
        </p>
        <div className="featured-actions">
          <span className="btn">Get tickets</span>
          <span className="muted">{priceLabel(event)}</span>
          <span className="muted">{remaining} of {capacity} left</span>
        </div>
      </div>
      <Countdown to={event.starts_at} />
    </Link>
  );
}

function EventCard({ event }) {
  const { remaining, capacity } = totals(event);
  return (
    <Link to={`/events/${event.id}`} className="event-card">
      <DateStub iso={event.starts_at} />
      <div className="event-card-body">
        <h3>{event.title}</h3>
        <p className="meta"><PinIcon /> {event.venue}</p>
        <Meter value={capacity - remaining} max={capacity} />
        <div className="row between small-text">
          <b>{priceLabel(event)}</b>
          {remaining > 0 ? <span className="muted">{remaining} left</span> : <span className="sold-out">Sold out</span>}
        </div>
      </div>
    </Link>
  );
}

export default function Events() {
  const [data, setData] = useState(null);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    api(`/events?page=${page}&search=${encodeURIComponent(search)}`)
      .then(setData)
      .catch((e) => setError(e.message));
  }, [page, search]);

  // show the soonest event big at the top of the first page
  const showFeatured = data && page === 1 && !search && data.items.length > 0;
  const featured = showFeatured ? data.items[0] : null;
  const rest = data ? (showFeatured ? data.items.slice(1) : data.items) : [];

  return (
    <>
      <div className="page-head hero-head">
        <h1 className="display">What's on</h1>
        <input
          className="search"
          type="search"
          placeholder="Search events"
          aria-label="Search events"
          value={search}
          onChange={(e) => { setSearch(e.target.value); setPage(1); }}
        />
      </div>

      {error && <p className="error">{error}</p>}
      {!data && !error && <SkeletonCards />}
      {data && data.items.length === 0 && (
        <p className="empty">No events match "{search}". Try a different word.</p>
      )}

      {featured && <FeaturedEvent event={featured} />}

      <div className="grid">
        {rest.map((event) => <EventCard key={event.id} event={event} />)}
      </div>

      {data && data.pages > 1 && (
        <div className="pager">
          <button className="btn small ghost" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
          <span className="muted">Page {data.page} of {data.pages}</span>
          <button className="btn small ghost" disabled={page === data.pages} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </>
  );
}
