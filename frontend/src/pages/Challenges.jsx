import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api } from "../api";
import { useAuth } from "../auth";
import usePolling from "../usePolling";

function ChallengeCard({ challenge, user, onDone }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const updated = await api(`/challenges/${challenge.id}/complete`, { method: "POST", body: { code } });
      onDone(updated);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <article className={`challenge ${challenge.completed_by_me ? "done" : ""}`}>
      <div className="challenge-top">
        <h3>{challenge.title}</h3>
        <span className="points">+{challenge.points}</span>
      </div>
      <p className="challenge-desc">{challenge.description}</p>
      <p className="challenge-meta muted">
        {challenge.event ? <Link to={`/events/${challenge.event.id}`}>{challenge.event.title}</Link> : "Any event"}
        <span>{challenge.completions} completed</span>
      </p>

      {challenge.code && <p className="secret">Secret code: <code>{challenge.code}</code></p>}

      {challenge.completed_by_me ? (
        <p className="done-badge">✓ Completed</p>
      ) : user?.role === "attendee" ? (
        <form className="code-form" onSubmit={submit}>
          <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="Enter the code" aria-label={`Code for ${challenge.title}`} />
          <button className="btn small" disabled={busy || !code.trim()}>{busy ? "Checking…" : "Submit"}</button>
        </form>
      ) : null}
      {error && <p className="error small-text">{error}</p>}
    </article>
  );
}

function NewChallengeForm({ onCreated, onCancel }) {
  const [form, setForm] = useState({ title: "", description: "", points: 25, code: "", event_id: "" });
  const [events, setEvents] = useState([]);
  const [error, setError] = useState("");
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  useEffect(() => {
    api("/events/mine").then(setEvents).catch(() => {});
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      const created = await api("/challenges", {
        method: "POST",
        body: { ...form, points: Number(form.points), event_id: form.event_id ? Number(form.event_id) : null },
      });
      onCreated(created);
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <form className="panel form new-challenge" onSubmit={submit}>
      <h2 className="section-title flush">New challenge</h2>
      <label>Title<input value={form.title} onChange={set("title")} placeholder="e.g. Find the photo booth" required /></label>
      <label>What do people have to do?<textarea rows={2} value={form.description} onChange={set("description")} /></label>
      <div className="row">
        <label className="grow">Points<input type="number" min="1" max="1000" value={form.points} onChange={set("points")} required /></label>
        <label className="grow">Secret code<input value={form.code} onChange={set("code")} placeholder="e.g. SMILE" minLength={3} required /></label>
      </div>
      <label>
        Event (optional)
        <select value={form.event_id} onChange={set("event_id")}>
          <option value="">Any event</option>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
      </label>
      {error && <p className="error">{error}</p>}
      <div className="row">
        <button className="btn">Create challenge</button>
        <button type="button" className="btn ghost" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

function LeaderboardPanel({ board }) {
  if (!board) return <div className="skeleton tall" />;
  const meOutsideTop = board.me && !board.top.some((r) => r.is_me);
  const Row = ({ r }) => (
    <li className={`${r.is_me ? "me" : ""} ${r.rank <= 3 ? `top top${r.rank}` : ""}`}>
      <span className="rank">{r.rank}</span>
      <span className="grow">{r.is_me ? "You" : r.name}<small>{r.completed} done</small></span>
      <b>{r.points}</b>
    </li>
  );
  return (
    <aside className="panel leaderboard">
      <div className="row between">
        <h2 className="section-title flush">Leaderboard</h2>
        <span className="muted small-text">points</span>
      </div>
      {board.top.length === 0 ? (
        <p className="muted">Nobody has scored yet.</p>
      ) : (
        <ol>
          {board.top.map((r) => <Row key={r.rank} r={r} />)}
          {meOutsideTop && <Row r={board.me} />}
        </ol>
      )}
    </aside>
  );
}

export default function Challenges() {
  const { user } = useAuth();
  const [challenges, setChallenges] = useState(null);
  const [board, setBoard] = useState(null);
  const [showForm, setShowForm] = useState(false);
  const [error, setError] = useState("");

  const loadBoard = () => api("/challenges/leaderboard").then(setBoard).catch(() => {});
  useEffect(() => {
    api("/challenges").then(setChallenges).catch((e) => setError(e.message));
  }, []);
  usePolling(loadBoard, 10000); // keep the leaderboard fresh

  function replace(updated) {
    setChallenges((list) => list.map((c) => (c.id === updated.id ? updated : c)));
    loadBoard();
  }

  const myPoints = board?.me?.points ?? 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1 className="display">Challenges</h1>
          <p className="muted intro">Complete fest challenges to earn points. Each one has a secret code you'll find at the event.</p>
        </div>
        {user?.role === "organizer" && !showForm && <button className="btn" onClick={() => setShowForm(true)}>New challenge</button>}
        {user?.role === "attendee" && (
          <div className="my-points"><b>{myPoints}</b><span>your points</span></div>
        )}
      </div>

      {!user && <p className="hint"><Link to="/login">Log in</Link> with an attendee account to take part.</p>}
      {error && <p className="error">{error}</p>}

      <div className="challenges-layout">
        <div>
          {showForm && (
            <NewChallengeForm
              onCreated={(c) => { setChallenges((list) => [c, ...list]); setShowForm(false); }}
              onCancel={() => setShowForm(false)}
            />
          )}
          {!challenges && !error && <div className="skeleton tall" />}
          {challenges?.length === 0 && <p className="empty">No challenges yet.</p>}
          <div className="challenge-grid">
            {challenges?.map((c) => <ChallengeCard key={c.id} challenge={c} user={user} onDone={replace} />)}
          </div>
        </div>
        <LeaderboardPanel board={board} />
      </div>
    </>
  );
}
