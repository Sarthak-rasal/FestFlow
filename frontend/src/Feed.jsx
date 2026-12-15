import { useEffect, useState } from "react";
import { Link } from "react-router";
import { api, timeAgo } from "./api";
import { useAuth } from "./auth";
import usePolling from "./usePolling";

const MAX = 280;

function HeartIcon({ filled }) {
  return (
    <svg className="icon" viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M12 20s-7.5-4.6-7.5-10.1A4.4 4.4 0 0 1 12 7.4a4.4 4.4 0 0 1 7.5 2.5C19.5 15.4 12 20 12 20z"
        fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round"
      />
    </svg>
  );
}

function PostCard({ post, onLike, onDelete, showEvent }) {
  return (
    <article className="post">
      <span className={`avatar ${post.author.role}`}>{post.author.name[0]}</span>
      <div className="post-body">
        <header>
          <b>{post.author.name}</b>
          {post.author.role !== "attendee" && <span className={`role-chip ${post.author.role}`}>{post.author.role}</span>}
          <time className="muted">{timeAgo(post.created_at)}</time>
        </header>
        <p className="post-text">{post.text}</p>
        <footer>
          <button className={`like ${post.liked_by_me ? "on" : ""}`} onClick={() => onLike(post)} aria-pressed={post.liked_by_me}>
            <HeartIcon filled={post.liked_by_me} /> {post.likes}
          </button>
          {showEvent && post.event && <Link className="event-tag" to={`/events/${post.event.id}`}>{post.event.title}</Link>}
          {post.can_delete && <button className="link muted-link" onClick={() => onDelete(post)}>Delete</button>}
        </footer>
      </div>
    </article>
  );
}

// The live feed. Pass eventId to show only one event's posts (used on the event page).
export default function Feed({ eventId = null }) {
  const { user } = useAuth();
  const [posts, setPosts] = useState(null);
  const [events, setEvents] = useState([]);
  const [text, setText] = useState("");
  const [about, setAbout] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const load = () =>
    api(`/posts?limit=40${eventId ? `&event_id=${eventId}` : ""}`).then(setPosts).catch((e) => setError(e.message));

  // check for new posts every 5 seconds
  usePolling(load, 5000, [eventId]);

  // on the main feed, people can pick which event their post is about
  useEffect(() => {
    if (!eventId) api("/events?page_size=50").then((d) => setEvents(d.items)).catch(() => {});
  }, [eventId]);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const post = await api("/posts", {
        method: "POST",
        body: { text, event_id: eventId || (about ? Number(about) : null) },
      });
      setPosts((list) => [post, ...(list || [])]);
      setText("");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function like(post) {
    if (!user) return setError("Log in to like posts.");
    // update straight away so the button feels instant, then use the server's numbers
    const flip = (p) => (p.id === post.id ? { ...p, liked_by_me: !p.liked_by_me, likes: p.likes + (p.liked_by_me ? -1 : 1) } : p);
    setPosts((list) => list.map(flip));
    try {
      const res = await api(`/posts/${post.id}/like`, { method: "POST" });
      setPosts((list) => list.map((p) => (p.id === post.id ? { ...p, likes: res.likes, liked_by_me: res.liked } : p)));
    } catch (err) {
      setError(err.message);
    }
  }

  async function remove(post) {
    try {
      await api(`/posts/${post.id}`, { method: "DELETE" });
      setPosts((list) => list.filter((p) => p.id !== post.id));
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="feed">
      {user ? (
        <form className="composer panel" onSubmit={submit}>
          <span className={`avatar ${user.role}`}>{user.full_name[0]}</span>
          <div className="composer-main">
            <textarea
              rows={2}
              maxLength={MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={eventId ? "Say something about this event" : "What's happening at the fest?"}
              aria-label="Write a post"
            />
            <div className="composer-bar">
              {!eventId && (
                <select value={about} onChange={(e) => setAbout(e.target.value)} aria-label="Post about">
                  <option value="">General</option>
                  {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
                </select>
              )}
              <span className={`count ${text.length > MAX - 20 ? "warn" : ""}`}>{MAX - text.length}</span>
              <button className="btn small" disabled={busy || !text.trim()}>{busy ? "Posting…" : "Post"}</button>
            </div>
          </div>
        </form>
      ) : (
        <p className="hint"><Link to="/login">Log in</Link> to post and like.</p>
      )}

      {error && <p className="error">{error}</p>}
      {posts && posts.length === 0 && <p className="empty">No posts yet. Be the first to say something.</p>}
      {!posts && !error && <div className="skeleton" />}

      <div className="posts">
        {posts?.map((p) => <PostCard key={p.id} post={p} onLike={like} onDelete={remove} showEvent={!eventId} />)}
      </div>
    </div>
  );
}
