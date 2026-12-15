import { useState } from "react";
import { useNavigate } from "react-router";
import { api } from "../api";

const emptyTier = { name: "", price: 0, capacity: 100 };
const emptySlot = { time: "", title: "" };

export default function CreateEvent() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ title: "", description: "", venue: "", starts_at: "", ends_at: "" });
  const [tiers, setTiers] = useState([{ ...emptyTier, name: "General" }]);
  const [schedule, setSchedule] = useState([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  // helpers for the editable lists (ticket types and schedule)
  const updateRow = (list, setList, i, key, value) =>
    setList(list.map((row, j) => (j === i ? { ...row, [key]: value } : row)));
  const removeRow = (list, setList, i) => setList(list.filter((_, j) => j !== i));

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const event = await api("/events", {
        method: "POST",
        body: {
          ...form,
          starts_at: new Date(form.starts_at).toISOString(),
          ends_at: new Date(form.ends_at).toISOString(),
          ticket_types: tiers.map((t) => ({ ...t, price: Number(t.price), capacity: Number(t.capacity) })),
          schedule: schedule.filter((s) => s.time && s.title),
        },
      });
      navigate(`/organizer/events/${event.id}`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form className="panel form narrow" onSubmit={submit}>
      <h1 className="display small">Create an event</h1>

      <label>Title<input value={form.title} onChange={set("title")} required /></label>
      <label>Description<textarea rows={3} value={form.description} onChange={set("description")} /></label>
      <label>Venue<input value={form.venue} onChange={set("venue")} placeholder="e.g. Main Auditorium" required /></label>
      <div className="row">
        <label className="grow">Starts<input type="datetime-local" value={form.starts_at} onChange={set("starts_at")} required /></label>
        <label className="grow">Ends<input type="datetime-local" value={form.ends_at} onChange={set("ends_at")} required /></label>
      </div>

      <h2 className="section-title">Ticket types</h2>
      <div className="row list-head muted"><span className="grow">Name</span><span className="w100">Price (₹)</span><span className="w100">Capacity</span><span className="w32" /></div>
      {tiers.map((t, i) => (
        <div className="row" key={i}>
          <input className="grow" value={t.name} onChange={(e) => updateRow(tiers, setTiers, i, "name", e.target.value)} placeholder="e.g. VIP" required />
          <input className="w100" type="number" min="0" value={t.price} onChange={(e) => updateRow(tiers, setTiers, i, "price", e.target.value)} required />
          <input className="w100" type="number" min="1" value={t.capacity} onChange={(e) => updateRow(tiers, setTiers, i, "capacity", e.target.value)} required />
          <button type="button" className="icon-btn" disabled={tiers.length === 1} onClick={() => removeRow(tiers, setTiers, i)} aria-label="Remove">✕</button>
        </div>
      ))}
      <button type="button" className="link left" onClick={() => setTiers([...tiers, { ...emptyTier }])}>+ Add ticket type</button>

      <h2 className="section-title">Schedule <small className="muted">optional</small></h2>
      {schedule.map((s, i) => (
        <div className="row" key={i}>
          <input className="w-time" type="time" value={s.time} onChange={(e) => updateRow(schedule, setSchedule, i, "time", e.target.value)} />
          <input className="grow" value={s.title} onChange={(e) => updateRow(schedule, setSchedule, i, "title", e.target.value)} placeholder="e.g. Doors open" />
          <button type="button" className="icon-btn" onClick={() => removeRow(schedule, setSchedule, i)} aria-label="Remove">✕</button>
        </div>
      ))}
      <button type="button" className="link left" onClick={() => setSchedule([...schedule, { ...emptySlot }])}>+ Add schedule item</button>

      {error && <p className="error">{error}</p>}
      <button className="btn" disabled={busy}>{busy ? "Creating…" : "Create event"}</button>
    </form>
  );
}
