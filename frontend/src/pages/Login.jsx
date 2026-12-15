import { useState } from "react";
import { useNavigate } from "react-router";
import { useAuth } from "../auth";
import { FFMark } from "../ui";

const ROLES = [
  ["attendee", "Attendee", "Book tickets"],
  ["organizer", "Organizer", "Run events"],
  ["volunteer", "Volunteer", "Scan tickets"],
];

const DEMO = [
  ["Organizer", "organizer@festflow.dev"],
  ["Volunteer", "volunteer@festflow.dev"],
  ["Attendee", "attendee@festflow.dev"],
];

export default function Login() {
  const { login, register } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ email: "", password: "", full_name: "", role: "attendee" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      if (mode === "login") await login(form.email, form.password);
      else await register(form);
      navigate("/");
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-hero">
        <FFMark className="ff-hero" shine />
        <p className="auth-wordmark">FestFlow</p>
        <p className="auth-tagline">Book tickets, get in with a QR code and keep up with everything happening at your fest.</p>
      </div>

    <div className="auth-box panel">
      <h1 className="display small">{mode === "login" ? "Welcome back" : "Create your account"}</h1>

      <form onSubmit={submit} className="form">
        {mode === "register" && (
          <>
            <label>Full name<input value={form.full_name} onChange={set("full_name")} required /></label>
            <fieldset className="roles">
              <legend>I want to</legend>
              {ROLES.map(([value, label, hint]) => (
                <label key={value} className={form.role === value ? "selected" : ""}>
                  <input type="radio" name="role" value={value} checked={form.role === value} onChange={set("role")} />
                  <b>{label}</b>
                  <small>{hint}</small>
                </label>
              ))}
            </fieldset>
          </>
        )}
        <label>Email<input type="email" value={form.email} onChange={set("email")} required /></label>
        <label>Password<input type="password" value={form.password} onChange={set("password")} minLength={6} required /></label>
        {error && <p className="error">{error}</p>}
        <button className="btn" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Log in" : "Create account"}</button>
      </form>

      <p className="muted center">
        {mode === "login" ? "New here? " : "Already have an account? "}
        <button className="link" onClick={() => setMode(mode === "login" ? "register" : "login")}>
          {mode === "login" ? "Create an account" : "Log in"}
        </button>
      </p>

      {mode === "login" && (
        <div className="demo">
          <p className="muted">Try a demo account. The password is <code>password</code>.</p>
          <div className="row">
            {DEMO.map(([label, email]) => (
              <button key={email} type="button" className="chip" onClick={() => setForm({ ...form, email, password: "password" })}>
                {label}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
    </div>
  );
}
