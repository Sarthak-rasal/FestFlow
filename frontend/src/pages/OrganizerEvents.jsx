import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, clock, longDate } from "../api";
import { DateStub, Meter, SkeletonCards } from "../ui";

export default function OrganizerEvents() {
  const [events, setEvents] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/events/mine").then(setEvents).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <div className="page-head">
        <h1 className="display">My events</h1>
        <Link to="/organizer/new" className="btn">Create event</Link>
      </div>
      {error && <p className="error">{error}</p>}
      {!events && !error && <SkeletonCards count={3} />}
      {events?.length === 0 && (
        <p className="empty">You haven't created any events yet. <Link to="/organizer/new">Create your first event</Link></p>
      )}

      <div className="event-rows">
        {events?.map((e) => {
          const sold = e.ticket_types.reduce((s, t) => s + t.sold, 0);
          const capacity = e.ticket_types.reduce((s, t) => s + t.capacity, 0);
          return (
            <Link key={e.id} to={`/organizer/events/${e.id}`} className="event-row">
              <DateStub iso={e.starts_at} />
              <div className="grow">
                <h3>{e.title}</h3>
                <p className="meta">{longDate(e.starts_at)}, {clock(e.starts_at)}, {e.venue}</p>
              </div>
              <div className="event-row-sales">
                <span><b>{sold}</b> <span className="muted">of {capacity} sold</span></span>
                <Meter value={sold} max={capacity} />
              </div>
              <span className="btn small ghost">Dashboard</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
