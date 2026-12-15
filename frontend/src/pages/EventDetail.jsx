import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router";
import { api, clock, longDate, rupees } from "../api";
import { useAuth } from "../auth";
import { ClockIcon, DateStub, Meter, PinIcon } from "../ui";
import usePolling from "../usePolling";
import Feed from "../Feed";

export default function EventDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const [event, setEvent] = useState(null);
  const [tierId, setTierId] = useState(null);
  const [quantity, setQuantity] = useState(1);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  // refresh every 5 seconds so "tickets left" stays live
  usePolling(() => api(`/events/${id}`).then(setEvent).catch((e) => setError(e.message)), 5000, [id]);

  if (!event) return error ? <p className="error">{error}</p> : <div className="skeleton tall" />;

  const tier = event.ticket_types.find((t) => t.id === tierId);
  const maxQty = tier ? Math.min(10, tier.remaining) : 1;

  async function book() {
    setError("");
    setBusy(true);
    try {
      await api("/bookings", { method: "POST", body: { ticket_type_id: tierId, quantity } });
      navigate("/tickets", { state: { justBooked: true } });
    } catch (e) {
      setError(e.message);
      api(`/events/${id}`).then(setEvent);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="detail">
      <section>
        <div className="detail-head">
          <DateStub iso={event.starts_at} large />
          <div>
            <h1 className="display">{event.title}</h1>
            <p className="meta">
              <ClockIcon /> {longDate(event.starts_at)}, {clock(event.starts_at)} to {clock(event.ends_at)}
            </p>
            <p className="meta"><PinIcon /> {event.venue}</p>
          </div>
        </div>

        {event.description && <p className="lead">{event.description}</p>}

        {event.schedule.length > 0 && (
          <>
            <h2 className="section-title">Schedule</h2>
            <ol className="schedule">
              {event.schedule.map((s, i) => (
                <li key={i}>
                  <time>{s.time}</time>
                  <span>{s.title}</span>
                </li>
              ))}
            </ol>
          </>
        )}

        <div className="row between section-title">
          <h2 className="section-title flush">Live feed</h2>
          <Link to="/feed" className="small-text">See all posts</Link>
        </div>
        <Feed eventId={event.id} />
      </section>

      <aside className="panel book-panel">
        <div className="row between">
          <h2 className="section-title flush">Tickets</h2>
          <span className="live"><i /> Live</span>
        </div>

        <div className="tiers">
          {event.ticket_types.map((t) => (
            <label key={t.id} className={`tier ${t.remaining === 0 ? "disabled" : ""} ${t.id === tierId ? "selected" : ""}`}>
              <input
                type="radio"
                name="tier"
                disabled={t.remaining === 0}
                checked={t.id === tierId}
                onChange={() => { setTierId(t.id); setQuantity(1); }}
              />
              <span className="tier-main">
                <span className="row between">
                  <b>{t.name}</b>
                  <b>{rupees(t.price)}</b>
                </span>
                <Meter value={t.sold} max={t.capacity} />
                <small className="muted">{t.remaining === 0 ? "Sold out" : `${t.remaining} of ${t.capacity} left`}</small>
              </span>
            </label>
          ))}
        </div>

        {!user && <p className="hint"><Link to="/login">Log in</Link> with an attendee account to book.</p>}
        {user && user.role !== "attendee" && <p className="hint">Only attendee accounts can book tickets.</p>}
        {user?.role === "attendee" && !tier && <p className="hint">Pick a ticket type to continue.</p>}

        {user?.role === "attendee" && tier && (
          <div className="book-box">
            <div className="row between">
              <span>Quantity</span>
              <div className="stepper">
                <button type="button" aria-label="One less" disabled={quantity <= 1} onClick={() => setQuantity(quantity - 1)}>−</button>
                <output>{quantity}</output>
                <button type="button" aria-label="One more" disabled={quantity >= maxQty} onClick={() => setQuantity(quantity + 1)}>+</button>
              </div>
            </div>
            <div className="row between total">
              <span>Total</span>
              <b>{rupees(tier.price * quantity)}</b>
            </div>
            <button className="btn full" onClick={book} disabled={busy}>
              {busy ? "Booking…" : `Book ${quantity} ticket${quantity > 1 ? "s" : ""}`}
            </button>
          </div>
        )}
        {error && <p className="error">{error}</p>}
      </aside>
    </div>
  );
}
