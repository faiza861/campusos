"use client";
import { useState } from "react";
import { toast } from "../../components/Toast";
import { Spinner } from "../../ui";

export default function DecisionForm({ id, canDecide }: { id: number; canDecide: boolean }) {
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<"APPROVE" | "REJECT" | null>(null);
  if (!canDecide) return null;

  async function decide(decision: "APPROVE" | "REJECT") {
    if (busy) return;
    if (
      decision === "REJECT" &&
      !window.confirm(`Reject application #${id}? This ends the application — the student would need to submit a new one.`)
    ) {
      return;
    }
    setBusy(decision);
    setMsg(null);
    try {
      const r = await fetch(`/api/applications/${id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = `Decision recorded: ${decision === "APPROVE" ? "approved" : "rejected"}.${d.verificationCode ? ` Certificate issued with code ${d.verificationCode}.` : ""}`;
        setMsg({ kind: "success", text });
        toast(text);
        setTimeout(() => window.location.reload(), 1100);
        return; // keep buttons disabled while the page refreshes
      }
      const text = d.error || "The decision could not be recorded.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    } catch {
      const text = "Could not reach the server. Please try again.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    }
    setBusy(null);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button className="btn" type="button" disabled={busy !== null} aria-busy={busy === "APPROVE"} onClick={() => decide("APPROVE")}>
        {busy === "APPROVE" ? <><Spinner /> Approving…</> : "Approve"}
      </button>
      <button className="btn-danger" type="button" disabled={busy !== null} aria-busy={busy === "REJECT"} onClick={() => decide("REJECT")}>
        {busy === "REJECT" ? <><Spinner /> Rejecting…</> : "Reject"}
      </button>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={`w-full ${msg.kind === "success" ? "alert-success" : "alert-error"}`}>
          {msg.text}
        </p>
      )}
    </div>
  );
}
