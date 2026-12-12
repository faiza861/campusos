"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "../components/Toast";

const RESOURCES: Record<string, string[]> = {
  LAB: ["Lab 1", "Lab 2", "Lab 3"],
  ROOM: ["Room 204", "Room 301"],
  EQUIPMENT: [
    "Projector — Room 204",
    "Projector — Room 301",
    "Portable PA system",
    "Document camera — Lab 1",
  ],
};
const TYPE_LABEL: Record<string, string> = {
  LAB: "Lab",
  ROOM: "Room",
  EQUIPMENT: "Equipment",
};

export default function BookingForm() {
  const router = useRouter();
  const [resourceType, setResourceType] = useState("LAB");
  const [resource, setResource] = useState("Lab 1");
  // Default to today + 2 days: matches the seeded Lab 1 conflict-demo date
  // when seeded at deploy time, and never shows a past date.
  const [date, setDate] = useState(() => new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10));
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("11:00");
  const [purpose, setPurpose] = useState("");
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  function changeType(next: string) {
    setResourceType(next);
    setResource(RESOURCES[next][0]);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setMsg(null);
    setBusy(true);
    try {
      const r = await fetch("/api/bookings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ resource, resourceType, date, startTime: start, endTime: end, purpose }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = `Booked: ${resource} (${TYPE_LABEL[resourceType].toLowerCase()}) on ${date} ${start}–${end}.`;
        setMsg({ kind: "success", text });
        toast(text);
        router.refresh();
      } else {
        const text =
          (d.error || "Booking failed.") +
          (d.suggestedStart ? ` Suggested next free slot: ${d.suggestedStart}–${d.suggestedEnd}.` : "") +
          (d.optimisationSuggestion ? ` ${d.optimisationSuggestion}` : "");
        setMsg({ kind: "error", text });
        toast(text, "error");
      }
    } catch {
      const text = "Could not reach the server. Please try again.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="bk-type">Resource type</label>
          <select
            id="bk-type"
            className="input"
            value={resourceType}
            onChange={(e) => changeType(e.target.value)}
            disabled={busy}
          >
            <option value="LAB">Lab</option>
            <option value="ROOM">Room</option>
            <option value="EQUIPMENT">Equipment</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="bk-resource">Resource</label>
          <select id="bk-resource" className="input" value={resource} onChange={(e) => setResource(e.target.value)} disabled={busy}>
            {RESOURCES[resourceType].map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label" htmlFor="bk-date">Date</label>
        <input id="bk-date" className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} required disabled={busy} />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="bk-start">Start</label>
          <input id="bk-start" className="input" type="time" min="08:00" max="16:00" value={start} onChange={(e) => setStart(e.target.value)} required disabled={busy} />
        </div>
        <div>
          <label className="label" htmlFor="bk-end">End</label>
          <input id="bk-end" className="input" type="time" min="08:00" max="16:00" value={end} onChange={(e) => setEnd(e.target.value)} required disabled={busy} />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="bk-purpose">Purpose</label>
        <input
          id="bk-purpose"
          className="input"
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="e.g. DB lab session"
          disabled={busy}
        />
      </div>
      <p className="faint text-xs">Campus hours: 08:00–16:00 Pakistan time (Asia/Karachi), future bookings only.</p>
      <button className="btn" type="submit" disabled={busy}>
        {busy ? "Checking & booking…" : "Check & book"}
      </button>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "success" ? "alert-success" : "alert-error"}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
