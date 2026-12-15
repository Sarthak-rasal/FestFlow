import { Link, Navigate, NavLink, Route, Routes, useLocation } from "react-router";
import { useAuth } from "./auth";
import { Logo } from "./ui";
import Login from "./pages/Login";
import Events from "./pages/Events";
import EventDetail from "./pages/EventDetail";
import MyTickets from "./pages/MyTickets";
import OrganizerEvents from "./pages/OrganizerEvents";
import CreateEvent from "./pages/CreateEvent";
import Dashboard from "./pages/Dashboard";
import Scan from "./pages/Scan";
import FeedPage from "./pages/FeedPage";
import Challenges from "./pages/Challenges";

// Only let users with the right role open a page
function Protected({ roles, children }) {
  const { user } = useAuth();
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to="/" replace />;
  return children;
}

export default function App() {
  const { user, logout } = useAuth();
  const location = useLocation();

  return (
    <>
      {/* slow-moving coloured lights behind everything, like a stage */}
      <div className="stage-lights" aria-hidden="true">
        <span /><span /><span />
      </div>

      <header className="nav">
        <Link to="/" className="brand"><Logo /></Link>
        <nav>
          <NavLink to="/" end>Events</NavLink>
          <NavLink to="/feed">Feed</NavLink>
          <NavLink to="/challenges">Challenges</NavLink>
          {user?.role === "attendee" && <NavLink to="/tickets">My tickets</NavLink>}
          {user?.role === "organizer" && <NavLink to="/organizer">My events</NavLink>}
          {(user?.role === "volunteer" || user?.role === "organizer") && <NavLink to="/scan">Scan tickets</NavLink>}
        </nav>
        <div className="nav-user">
          {user ? (
            <>
              <span className="who">
                <span className="avatar">{user.full_name[0]}</span>
                <span>
                  {user.full_name}
                  <small>{user.role}</small>
                </span>
              </span>
              <button className="btn small ghost" onClick={logout}>Log out</button>
            </>
          ) : (
            <Link className="btn small" to="/login">Log in</Link>
          )}
        </div>
      </header>

      {/* key = path, so each page plays its entrance animation */}
      <main className="container page" key={location.pathname}>
        <Routes>
          <Route path="/" element={<Events />} />
          <Route path="/login" element={<Login />} />
          <Route path="/events/:id" element={<EventDetail />} />
          <Route path="/feed" element={<FeedPage />} />
          <Route path="/challenges" element={<Challenges />} />
          <Route path="/tickets" element={<Protected roles={["attendee"]}><MyTickets /></Protected>} />
          <Route path="/organizer" element={<Protected roles={["organizer"]}><OrganizerEvents /></Protected>} />
          <Route path="/organizer/new" element={<Protected roles={["organizer"]}><CreateEvent /></Protected>} />
          <Route path="/organizer/events/:id" element={<Protected roles={["organizer"]}><Dashboard /></Protected>} />
          <Route path="/scan" element={<Protected roles={["volunteer", "organizer"]}><Scan /></Protected>} />
          <Route path="*" element={<p className="muted">This page doesn't exist. <Link to="/">See upcoming events</Link></p>} />
        </Routes>
      </main>
    </>
  );
}
