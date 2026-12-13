"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "../components/Toast";
import { Spinner } from "../ui";

// Stage 4: faculty record a support action for a student in their own
// department. The student sees it on their dashboard. (Stage 5 will
// replace this simple button with full support cases.)
export default function SupportActionForm({
  students,
}: {
  students: { userId: number; name: string; studentId: string | null; levelLabel: string }[];
}) {
  const router = useRouter();
  const [studentId, setStudentId] = useState(students[0] ? String(students[0].userId) : "");
  const [kind, setKind] = useState("MEETING");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [noteErr, setNoteErr] = useState("");

  if (students.length === 0) return null;

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    if (!note.trim()) {
      setNoteErr("Add a short note about the support given.");
      return;
    }
    setNoteErr("");
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/support-actions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: Number(studentId), kind, note: note.trim(), date }),
      });
      const body = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(body.error || "Could not record the support action.");
      const text = `Support action recorded (${body.kindLabel}). The student can see it on their dashboard.`;
      setMsg({ kind: "success", text });
      toast(text);
      setNote("");
      router.refresh();
    } catch (err: any) {
      setMsg({ kind: "error", text: err.message || "Could not record the support action." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="mt-4 space-y-3" aria-label="Record a support action">
      <h3 className="text-sm h-card">Record a support action</h3>
      <div>
        <label className="label" htmlFor="support-student">Student (your department)</label>
        <select id="support-student" className="input w-full" value={studentId} onChange={(e) => setStudentId(e.target.value)}>
          {students.map((s) => (
            <option key={s.userId} value={s.userId}>
              {s.name} ({s.studentId || "—"}) — {s.levelLabel}
            </option>
          ))}
        </select>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="support-kind">Type of support</label>
          <select id="support-kind" className="input w-full" value={kind} onChange={(e) => setKind(e.target.value)}>
            <option value="MEETING">Meeting</option>
            <option value="MESSAGE">Message</option>
            <option value="EXTRA_CLASS">Extra class</option>
          </select>
        </div>
        <div>
          <label className="label" htmlFor="support-date">Date</label>
          <input id="support-date" type="date" className="input w-full" value={date} onChange={(e) => setDate(e.target.value)} required />
        </div>
      </div>
      <div>
        <label className="label" htmlFor="support-note">Note (the student can see this)</label>
        <textarea
          id="support-note"
          className="input w-full"
          rows={2}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          aria-invalid={noteErr ? true : undefined}
          aria-describedby={noteErr ? "support-note-error" : undefined}
          placeholder="e.g. Met after class; agreed weekly check-ins and lab catch-up."
        />
        {noteErr && <p id="support-note-error" className="field-error">{noteErr}</p>}
      </div>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "error" ? "alert-error" : "alert-success"}>
          {msg.text}
        </p>
      )}
      <button type="submit" className="btn" disabled={busy} aria-busy={busy}>
        {busy ? <Spinner /> : null} Record support action
      </button>
    </form>
  );
}
