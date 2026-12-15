import { useEffect, useState } from "react";
import { Link, useLocation } from "react-router";
import { QRCodeSVG } from "qrcode.react";
import { api, clock, longDate } from "../api";
import { PinIcon, SkeletonCards } from "../ui";

// A ticket that looks like a holographic festival pass.
// Moving the pointer over it shifts the foil, like tilting a real hologram.
function Pass({ ticket }) {
  const [copied, setCopied] = useState(false);

  function moveFoil(e) {
    const box = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", (e.clientX - box.left) / box.width);
    e.currentTarget.style.setProperty("--my", (e.clientY - box.top) / box.height);
  }

  function copy() {
    navigator.clipboard.writeText(ticket.code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <article className={`pass ${ticket.checked_in_at ? "used" : ""}`} onPointerMove={moveFoil}>
      <div className="pass-foil" aria-hidden="true" />
      <div className="pass-info">
        <span className="pass-type">{ticket.ticket_type}</span>
        <h3>{ticket.event_title}</h3>
        <p className="meta">{longDate(ticket.starts_at)}, {clock(ticket.starts_at)}</p>
        <p className="meta"><PinIcon /> {ticket.venue}</p>
        <p className="pass-id">
          Ticket {ticket.id.slice(0, 8)}
          <button className="link" onClick={copy}>{copied ? "Copied" : "Copy code"}</button>
        </p>
      </div>
      <div className="pass-qr">
        <QRCodeSVG value={ticket.code} size={124} bgColor="#ffffff" fgColor="#13123a" />
        {ticket.checked_in_at && <span className="used-stamp">Used</span>}
      </div>
    </article>
  );
}

export default function MyTickets() {
  const [tickets, setTickets] = useState(null);
  const [error, setError] = useState("");
  const justBooked = useLocation().state?.justBooked;

  useEffect(() => {
    api("/tickets/mine").then(setTickets).catch((e) => setError(e.message));
  }, []);

  return (
    <>
      <h1 className="display">My tickets</h1>
      {justBooked && <p className="success">Booking confirmed. Show the QR code at the gate.</p>}
      {error && <p className="error">{error}</p>}
      {!tickets && !error && <SkeletonCards count={4} />}
      {tickets?.length === 0 && (
        <p className="empty">You don't have any tickets yet. <Link to="/">Find an event</Link></p>
      )}

      <div className="passes">
        {tickets?.map((t) => <Pass key={t.id} ticket={t} />)}
      </div>
    </>
  );
}
