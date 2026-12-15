import { useState } from "react";
import { Link, useParams } from "react-router";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { api } from "../api";
import { Meter } from "../ui";
import usePolling from "../usePolling";

const BAR = "#7cf5ff";
const AXIS = "#a3a0d6";
const GRID = "rgba(190, 184, 255, 0.12)";
const tzOffset = -new Date().getTimezoneOffset(); // e.g. 330 for India

// Circle that fills up as people check in
function CheckInRing({ rate, checkedIn, sold }) {
  const r = 52;
  const length = 2 * Math.PI * r;
  return (
    <div className="ring">
      <svg viewBox="0 0 128 128" aria-hidden="true">
        <defs>
          <linearGradient id="holo" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#7cf5ff" />
            <stop offset="0.5" stopColor="#b78cff" />
            <stop offset="1" stopColor="#ff8ad8" />
          </linearGradient>
        </defs>
        <circle cx="64" cy="64" r={r} className="ring-track" />
        <circle
          cx="64" cy="64" r={r}
          className="ring-fill"
          strokeDasharray={length}
          strokeDashoffset={length * (1 - rate / 100)}
        />
      </svg>
      <div className="ring-label">
        <b>{rate}%</b>
        <small>checked in</small>
      </div>
      <p className="muted small-text">{checkedIn} of {sold} tickets scanned</p>
    </div>
  );
}

function SimpleBarChart({ data, xKey, tickFormatter }) {
  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 8, right: 8, left: -20, bottom: 0 }}>
        <CartesianGrid vertical={false} stroke={GRID} />
        <XAxis dataKey={xKey} tickFormatter={tickFormatter} tick={{ fontSize: 12, fill: AXIS }} axisLine={false} tickLine={false} />
        <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: AXIS }} axisLine={false} tickLine={false} />
        <Tooltip
          cursor={{ fill: "rgba(124, 245, 255, 0.08)" }}
          labelFormatter={tickFormatter}
          formatter={(v) => [v, "Tickets"]}
          contentStyle={{ background: "#1e1d52", border: "1px solid rgba(190,184,255,0.28)", borderRadius: 12, color: "#edebff" }}
          labelStyle={{ color: "#a3a0d6" }}
          itemStyle={{ color: "#edebff" }}
        />
        <Bar dataKey="tickets" fill={BAR} radius={[4, 4, 0, 0]} maxBarSize={36} animationDuration={700} />
      </BarChart>
    </ResponsiveContainer>
  );
}

const shortDay = (d) => new Date(`${d}T00:00`).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
const hourLabel = (h) => `${h % 12 || 12}${h < 12 ? "am" : "pm"}`;

export default function Dashboard() {
  const { id } = useParams();
  const [stats, setStats] = useState(null);
  const [error, setError] = useState("");

  // refresh every 5 seconds so sales and check-ins update while the event runs
  usePolling(
    () => api(`/events/${id}/stats?tz_offset=${tzOffset}`).then(setStats).catch((e) => setError(e.message)),
    5000,
    [id]
  );

  if (!stats) return error ? <p className="error">{error}</p> : <div className="skeleton tall" />;

  return (
    <>
      <Link to="/organizer" className="back">Back to my events</Link>
      <div className="page-head">
        <h1 className="display">{stats.title}</h1>
        <span className="live"><i /> Live, updates every 5 seconds</span>
      </div>

      <section className="panel overview">
        <CheckInRing rate={stats.check_in_rate} checkedIn={stats.checked_in} sold={stats.sold} />
        <dl className="figures">
          <div>
            <dt>Tickets sold</dt>
            <dd>{stats.sold}<small> of {stats.capacity}</small></dd>
          </div>
          <div>
            <dt>Still available</dt>
            <dd>{stats.remaining}</dd>
          </div>
          <div>
            <dt>Revenue</dt>
            <dd>₹{stats.revenue.toLocaleString("en-IN")}</dd>
          </div>
        </dl>
      </section>

      <div className="charts">
        <section className="panel">
          <h2 className="section-title flush">Ticket types</h2>
          {stats.tiers.map((t) => (
            <div key={t.name} className="tier-row">
              <div className="row between">
                <span>{t.name}</span>
                <span className="muted">{t.sold} of {t.capacity}</span>
              </div>
              <Meter value={t.sold} max={t.capacity} />
            </div>
          ))}
        </section>

        <section className="panel">
          <h2 className="section-title flush">Sales over time</h2>
          {stats.sales_by_day.length ? (
            <SimpleBarChart data={stats.sales_by_day} xKey="day" tickFormatter={shortDay} />
          ) : (
            <p className="empty">No tickets sold yet. Sales will show up here as people book.</p>
          )}
        </section>

        <section className="panel wide">
          <h2 className="section-title flush">Peak booking hours</h2>
          {stats.sold ? (
            <SimpleBarChart data={stats.sales_by_hour} xKey="hour" tickFormatter={hourLabel} />
          ) : (
            <p className="empty">Once people start booking, you'll see which hours are busiest.</p>
          )}
        </section>
      </div>
    </>
  );
}
