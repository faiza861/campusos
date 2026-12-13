"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Spinner } from "../ui";
// @ts-ignore plain JS
import { CASE_STEPS, CASE_STEP_LABEL, CONTACT_KIND_LABEL, snapshotText } from "@/lib/support-cases.mjs";

const fmt = (d: any) => (d ? new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : "—");

export default function SupportClient({ cases, owners, me }: { cases: any[]; owners: any[]; me: any }) {
  const router = useRouter();
  const [busy, setBusy] = useState("");
  const [msg, setMsg] = useState("");
  const [forms, setForms] = useState<Record<string, any>>({});
  const set = (id: number, k: string, v: string) => setForms((f) => ({ ...f, [id]: { ...f[id], [k]: v } }));
  const get = (id: number, k: string, d = "") => forms[id]?.[k] ?? d;

  async function act(caseId: number, action: string, extra: any = {}) {
    setBusy(`${caseId}-${action}`); setMsg("");
    try {
      const r = await fetch("/api/support-cases", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ caseId, action, ...extra }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) setMsg(d.error || "Something went wrong. Please try again.");
      else { setMsg("Saved."); router.refresh(); }
    } catch { setMsg("Could not reach the server. Please try again."); }
    setBusy("");
  }

  if (!cases.length) return <div className="empty-state" role="status"><p dir="auto" className="empty-title">No support cases here</p><p dir="auto" className="mt-1">When a student needs support, their case will appear here with the exact reasons.</p></div>;

  return (
    <div className="space-y-4">
      {msg && <p dir="auto" className="alert-info" role="status">{msg}</p>}
      {cases.map((c) => {
        const isOwner = c.owner?.id === me.id;
        const isStudent = me.role === "STUDENT";
        return (
          <section key={c.id} className="card" aria-label={`Support case for ${c.student.name}`}>
            <div className="flex flex-wrap items-center gap-2">
              <h2 dir="auto" className="h-card">{isStudent ? "Your support case" : `${c.student.name} (${c.student.studentId || "—"})`}</h2>
              <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">{c.statusLabel}</span>
              <span className="faint text-xs">{c.department} · opened {fmt(c.createdAt)}</span>
            </div>
            <ol dir="auto" className="mt-2 flex flex-wrap gap-1 text-xs" aria-label="Case steps">
              {CASE_STEPS.map((s: string) => (
                <li key={s} className={"rounded-full border px-2 py-1 " + (s === c.status ? "border-violet-600 font-bold" : "opacity-60")}>
                  {(CASE_STEP_LABEL as Record<string,string>)[s]}{s === c.status ? " (current)" : ""}
                </li>
              ))}
            </ol>
            {isStudent && (
              <p dir="auto" className="mt-2 text-sm">
                Hello {c.student.name.split(" ")[0]} — you are warmly invited to meet{" "}
                <b>{c.owner ? c.owner.name : "your support contact (being assigned)"}</b> for a friendly chat about
                getting back on track. This is support, not punishment.
              </p>
            )}
            <p dir="auto" className="mt-2 text-sm"><b>{isStudent ? "Why you are being offered support:" : "Why this case was opened:"}</b></p>
            <ul dir="auto" className="list-disc px-5 text-sm">{c.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>
            <p dir="auto" className="mt-2 text-sm">
              {isStudent ? "Your support contact" : "Case owner"}: <b>{c.owner ? `${c.owner.name} (${c.owner.role === "COUNSELLOR" ? "Counsellor" : "Teacher"})` : isStudent ? "being arranged — we will let you know" : "not assigned yet"}</b>
              {" · "}Next follow-up: <b>{fmt(c.nextFollowUp)}</b>
            </p>
            {!isStudent && (
            <div className="mt-1 flex flex-wrap gap-2 text-xs">
              {c.flags.noOwner && <span className="badge bg-red-100 text-red-800">No owner yet</span>}
              {c.flags.overdueFollowUp && <span className="badge bg-red-100 text-red-800">Follow-up overdue</span>}
              {c.flags.noContact3Days && <span className="badge bg-amber-100 text-amber-900">No contact in over 3 days</span>}
            </div>
            )}
            {c.plan && <p dir="auto" className="mt-2 text-sm"><b>Agreed plan:</b> {c.plan}</p>}
            {c.legacyActions.length > 0 && (
              <div className="mt-2 text-sm"><b>Earlier support:</b>
                <ul dir="auto" className="list-disc px-5">{c.legacyActions.map((a: any) => <li key={a.id}>{a.kind} — {a.note} ({a.recordedByName}, {fmt(a.actionDate)})</li>)}</ul>
              </div>
            )}
            {c.contacts.length > 0 && (
              <div className="mt-2 text-sm"><b>Contacts recorded</b> (the app records calls; it does not make them):
                <ul dir="auto" className="list-disc px-5">
                  {c.contacts.map((x: any) => (
                    <li key={x.id}>
                      {(CONTACT_KIND_LABEL as Record<string,string>)[x.kind] || x.kind} — {x.result === "REACHED" ? "reached" : "not reached"}
                      {x.summary ? `: ${x.summary}` : ""} ({x.recordedByName}, {fmt(x.createdAt)})
                      {x.privateNote && <span className="block"><b>Private note (only you, the case owner, can see this):</b> {x.privateNote}</span>}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {c.replies.length > 0 && (
              <div className="mt-2 text-sm"><b>Student replies:</b>
                <ul dir="auto" className="list-disc px-5">{c.replies.map((r: any) => <li key={r.id}>{r.message} ({fmt(r.createdAt)})</li>)}</ul>
              </div>
            )}
            {c.status === "CLOSED" && (
              <div className="mt-2 text-sm">
                <p dir="auto"><b>Outcome:</b> {c.outcome} (closed {fmt(c.closedAt)})</p>
                <p dir="auto"><b>When opened:</b> {snapshotText(c.openedSnapshot)}</p>
                <p dir="auto"><b>When closed:</b> {snapshotText(c.closedSnapshot)}</p>
                <p dir="auto" className="faint text-xs">These figures are shown side by side for information only. We do not claim the support caused any change.</p>
              </div>
            )}

            {me.role === "ADMIN" && c.status !== "CLOSED" && (
              <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); act(c.id, "assign", { ownerId: Number(get(c.id, "ownerId")) }); }}>
                <label className="text-sm">Assign case owner
                  <select className="input mt-1 block" required value={get(c.id, "ownerId")} onChange={(e) => set(c.id, "ownerId", e.target.value)}>
                    <option value="">Choose teacher (same department) or counsellor…</option>
                    {owners.filter((o: any) => o.role === "COUNSELLOR" || o.department === c.department)
                      .map((o: any) => <option key={o.id} value={o.id}>{o.name} — {o.role === "COUNSELLOR" ? "Counsellor" : `Teacher, ${o.department}`}</option>)}
                  </select>
                </label>
                <button className="btn" disabled={!!busy}>{busy === `${c.id}-assign` && <Spinner />} Assign owner</button>
              </form>
            )}

            {isOwner && c.status !== "CLOSED" && (
              <form className="mt-3 grid gap-2 sm:grid-cols-2" onSubmit={(e) => {
                e.preventDefault();
                act(c.id, "contact", {
                  kind: get(c.id, "kind", "IN_PERSON"), result: get(c.id, "result", "REACHED"),
                  summary: get(c.id, "summary"), privateNote: get(c.id, "privateNote"),
                  plan: get(c.id, "plan"), followUpDate: get(c.id, "followUpDate"),
                });
              }}>
                <label className="text-sm">Contact type
                  <select className="input mt-1 block w-full" value={get(c.id, "kind", "IN_PERSON")} onChange={(e) => set(c.id, "kind", e.target.value)}>
                    <option value="IN_PERSON">In person</option><option value="PHONE">Phone (record only)</option><option value="MESSAGE">Message</option>
                  </select></label>
                <label className="text-sm">Result
                  <select className="input mt-1 block w-full" value={get(c.id, "result", "REACHED")} onChange={(e) => set(c.id, "result", e.target.value)}>
                    <option value="REACHED">Reached</option><option value="NOT_REACHED">Not reached</option>
                  </select></label>
                <label className="text-sm sm:col-span-2">Summary the student can see
                  <input className="input mt-1 block w-full" value={get(c.id, "summary")} onChange={(e) => set(c.id, "summary", e.target.value)} placeholder="e.g. Met after class; discussed lab catch-up" /></label>
                <label className="text-sm sm:col-span-2">Private counselling note (only you can see this)
                  <textarea className="input mt-1 block w-full" value={get(c.id, "privateNote")} onChange={(e) => set(c.id, "privateNote", e.target.value)} /></label>
                <label className="text-sm">Agreed plan (optional)
                  <input className="input mt-1 block w-full" value={get(c.id, "plan")} onChange={(e) => set(c.id, "plan", e.target.value)} placeholder="e.g. Attend next 3 labs; weekly check-in" /></label>
                <label className="text-sm">Next follow-up date
                  <input type="date" className="input mt-1 block w-full" value={get(c.id, "followUpDate")} onChange={(e) => set(c.id, "followUpDate", e.target.value)} /></label>
                <div className="flex flex-wrap gap-2 sm:col-span-2">
                  <button className="btn" disabled={!!busy}>{busy === `${c.id}-contact` && <Spinner />} Record contact</button>
                  <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => act(c.id, "follow-up", { followUpDate: get(c.id, "followUpDate") })}>Move to follow-up</button>
                </div>
              </form>
            )}
            {(isOwner || me.role === "ADMIN") && ["PLAN_AGREED", "FOLLOW_UP"].includes(c.status) && (
              <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); if (window.confirm("Close this support case with the recorded outcome?")) act(c.id, "close", { outcome: get(c.id, "outcome") }); }}>
                <label className="text-sm">Outcome
                  <input className="input mt-1 block" required value={get(c.id, "outcome")} onChange={(e) => set(c.id, "outcome", e.target.value)} placeholder="e.g. Plan completed; student back on track" /></label>
                <button className="btn-secondary" disabled={!!busy}>{busy === `${c.id}-close` && <Spinner />} Close case</button>
              </form>
            )}

            {isStudent && c.status !== "CLOSED" && (
              <form className="mt-3 flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); act(c.id, "reply", { message: get(c.id, "reply") }); }}>
                <label className="text-sm">Reply to your support contact
                  <input className="input mt-1 block" value={get(c.id, "reply")} onChange={(e) => set(c.id, "reply", e.target.value)} placeholder="e.g. Thank you, I will come on Friday" /></label>
                <button className="btn" disabled={!!busy}>{busy === `${c.id}-reply` && <Spinner />} Send reply</button>
                <button type="button" className="btn-secondary" disabled={!!busy} onClick={() => act(c.id, "confirm")}>Confirm meeting / plan</button>
              </form>
            )}
          </section>
        );
      })}
    </div>
  );
}
