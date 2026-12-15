// Small helper around fetch that adds the login token and turns errors into messages.

export function getToken() {
  return localStorage.getItem("token");
}

export async function api(path, { method = "GET", body } = {}) {
  const headers = { "Content-Type": "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(`/api${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => null);
  if (!res.ok) {
    if (res.status === 401 && token) {
      localStorage.clear(); // token expired: log out
      window.location.href = "/login";
    }
    throw new Error(errorMessage(data) || `Request failed (${res.status})`);
  }
  return data;
}

function errorMessage(data) {
  if (!data?.detail) return null;
  if (typeof data.detail === "string") return data.detail;
  // FastAPI validation errors come as a list
  return data.detail.map((e) => `${e.loc?.at(-1)}: ${e.msg}`).join(", ");
}

export const rupees = (n) => (n === 0 ? "Free" : `₹${n.toLocaleString("en-IN")}`);

export const when = (iso) =>
  new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });

export const clock = (iso) =>
  new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });

export const longDate = (iso) =>
  new Date(iso).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" });

// "just now", "5m ago", "3h ago", "2d ago"
export function timeAgo(iso) {
  const seconds = Math.max(0, (Date.now() - new Date(iso)) / 1000);
  if (seconds < 45) return "just now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.round(seconds / 3600)}h ago`;
  return `${Math.round(seconds / 86400)}d ago`;
}
