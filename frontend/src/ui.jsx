// Small building blocks shared by the pages.
import { useId } from "react";

// Ticket outline with a notch on each side
const TICKET = "M12 0H108A12 12 0 0 1 120 12V31A9 9 0 0 0 120 49V68A12 12 0 0 1 108 80H12A12 12 0 0 1 0 68V49A9 9 0 0 0 0 31V12A12 12 0 0 1 12 0Z";
// Two slanted F letters, cut out of the ticket
const LETTERS = "M33 18H59V27H42V36H54V44H42V62H33ZM61 18H87V27H70V36H82V44H70V62H61Z";

// The FestFlow "FF" emblem: a holographic ticket with FF cut through it.
// `shine` plays a one-off foil sweep (used on the login screen).
export function FFMark({ className = "", shine = false }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg className={`ff-mark ${className}`} viewBox="0 0 120 80" role="img" aria-label="FestFlow">
      <defs>
        <linearGradient id={`holo${id}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7cf5ff" />
          <stop offset="0.4" stopColor="#b78cff" />
          <stop offset="0.75" stopColor="#ff8ad8" />
          <stop offset="1" stopColor="#ffe08a" />
        </linearGradient>
        <linearGradient id={`shine${id}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff" stopOpacity="0" />
          <stop offset="0.5" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        <mask id={`cut${id}`}>
          <path d={TICKET} fill="#fff" />
          <path d={LETTERS} fill="#000" transform="translate(8.5 0) skewX(-12)" />
        </mask>
      </defs>
      <g mask={`url(#cut${id})`}>
        <rect width="120" height="80" fill={`url(#holo${id})`} />
        {shine && <rect className="ff-shine" x="-70" y="-10" width="50" height="100" fill={`url(#shine${id})`} transform="skewX(-20)" />}
      </g>
    </svg>
  );
}

export function Logo() {
  return (
    <span className="logo">
      <FFMark className="logo-mark" />
      FestFlow
    </span>
  );
}

export function PinIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="9.5" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function ClockIcon() {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
      <path d="M12 7.5V12l3 2" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

// The day/month block on the left of event cards, like the stub of a ticket
export function DateStub({ iso, large = false }) {
  const d = new Date(iso);
  return (
    <div className={`stub ${large ? "large" : ""}`}>
      <span className="stub-day">{d.getDate()}</span>
      <span className="stub-month">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
    </div>
  );
}

// Thin bar showing how full something is
export function Meter({ value, max, tone = "" }) {
  const pct = max ? Math.min(100, (100 * value) / max) : 0;
  return (
    <div className={`meter ${tone}`} role="img" aria-label={`${value} of ${max}`}>
      <div style={{ width: `${pct}%` }} />
    </div>
  );
}

export function SkeletonCards({ count = 6 }) {
  return (
    <div className="grid">
      {Array.from({ length: count }, (_, i) => (
        <div key={i} className="skeleton" style={{ animationDelay: `${i * 80}ms` }} />
      ))}
    </div>
  );
}
