import { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { api } from "../api";

const RESULT_STYLE = {
  ok: { className: "result ok", icon: "✓" },
  already_used: { className: "result warn", icon: "!" },
  wrong_event: { className: "result bad", icon: "✕" },
  fake: { className: "result bad", icon: "✕" },
};

export default function Scan() {
  const [events, setEvents] = useState([]);
  const [eventId, setEventId] = useState("");
  const [cameraOn, setCameraOn] = useState(false);
  const [manualCode, setManualCode] = useState("");
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const scannerRef = useRef(null);
  const lastScan = useRef({ code: "", at: 0 });
  const eventIdRef = useRef("");

  useEffect(() => {
    api("/events?page_size=50").then((data) => {
      setEvents(data.items);
      if (data.items.length) choose(String(data.items[0].id));
    });
    return () => stopCamera(); // turn the camera off when leaving the page
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  function choose(id) {
    setEventId(id);
    eventIdRef.current = id;
    setResult(null);
  }

  async function checkIn(code) {
    // The camera sees the same QR many times per second. Ignore it while it stays
    // in view; once it has been out of view for 3s, scanning it again counts.
    const now = Date.now();
    const seenRecently = code === lastScan.current.code && now - lastScan.current.at < 3000;
    lastScan.current = { code, at: now };
    if (seenRecently) return;

    setError("");
    try {
      const res = await api("/checkin", { method: "POST", body: { event_id: Number(eventIdRef.current), code } });
      setResult({ ...res, scannedAt: new Date().toLocaleTimeString("en-IN") });
    } catch (e) {
      setError(e.message);
    }
  }

  async function startCamera() {
    setError("");
    try {
      const scanner = new Html5Qrcode("reader");
      scannerRef.current = scanner;
      // scan a square covering 80% of the camera view (back camera on phones)
      const qrbox = (w, h) => ({ width: Math.floor(Math.min(w, h) * 0.8), height: Math.floor(Math.min(w, h) * 0.8) });
      await scanner.start({ facingMode: "environment" }, { fps: 10, qrbox }, checkIn, () => {});
      setCameraOn(true);
    } catch (e) {
      setError(`Could not start the camera: ${e?.message || e}`);
      scannerRef.current = null;
    }
  }

  async function stopCamera() {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraOn(false);
    if (scanner?.isScanning) {
      await scanner.stop();
      scanner.clear();
    }
  }

  function submitManual(e) {
    e.preventDefault();
    lastScan.current = { code: "", at: 0 }; // typed codes are always checked
    checkIn(manualCode.trim());
    setManualCode("");
  }

  const style = result && RESULT_STYLE[result.result];

  return (
    <div className="narrow">
      <h1 className="display">Scan tickets</h1>

      <label className="field">
        Checking in for
        <select value={eventId} onChange={(e) => choose(e.target.value)}>
          {events.map((ev) => <option key={ev.id} value={ev.id}>{ev.title}</option>)}
        </select>
      </label>

      <div className={`panel scanner ${cameraOn ? "on" : ""}`}>
        <div id="reader" />
        {!cameraOn && (
          <div className="scanner-idle" aria-hidden="true">
            <span /><span /><span /><span />
          </div>
        )}
        {!cameraOn ? (
          <button className="btn full" onClick={startCamera} disabled={!eventId}>Start camera</button>
        ) : (
          <button className="btn full ghost" onClick={stopCamera}>Stop camera</button>
        )}
      </div>

      {result && (
        <div className={style.className} key={result.scannedAt + result.result} role="status">
          <span className="result-icon" aria-hidden="true">{style.icon}</span>
          <div>
            <p className="result-title">{result.message}</p>
            {result.attendee && <p>{result.attendee}, {result.ticket_type}</p>}
          {result.result === "already_used" && result.checked_in_at && (
            <p>First used at {new Date(result.checked_in_at).toLocaleTimeString("en-IN")}</p>
          )}
            <small>Scanned at {result.scannedAt}</small>
          </div>
        </div>
      )}
      {error && <p className="error">{error}</p>}

      <form className="row manual" onSubmit={submitManual}>
        <input className="grow" value={manualCode} onChange={(e) => setManualCode(e.target.value)} placeholder="No camera? Paste a ticket code" aria-label="Ticket code" />
        <button className="btn" disabled={!manualCode.trim() || !eventId}>Check in</button>
      </form>
    </div>
  );
}
