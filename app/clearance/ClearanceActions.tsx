"use client";
import { useState } from "react";
import { toast } from "../components/Toast";
import { Spinner } from "../ui";

/** Officer approve/return for their own office part, with comment + deadline. */
export function OfficerDecisionForm({
  applicationId,
  office,
  officeLabel,
  blocked,
  blockReason,
}: {
  applicationId: number;
  office: string;
  officeLabel: string;
  blocked: boolean;
  blockReason: string | null;
}) {
  const [comment, setComment] = useState("");
  const [deadline, setDeadline] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);

  async function decide(decision: "APPROVE" | "RETURN") {
    if (busy) return;
    if (decision === "RETURN" && comment.trim().length < 3) {
      setMsg({ kind: "error", text: "Please write a comment telling the student what to fix." });
      document.getElementById(`clr-comment-${applicationId}-${office}`)?.focus();
      return;
    }
    if (
      decision === "RETURN" &&
      !window.confirm(`Return the ${officeLabel} part to the student? They will see your comment${deadline ? " and deadline" : ""} and must fix it, then resubmit this part.`)
    ) {
      return;
    }
    setBusy(decision);
    setMsg(null);
    try {
      const r = await fetch(`/api/applications/${applicationId}/clearance-decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ office, decision, comment, deadline: deadline || undefined }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text =
          decision === "APPROVE"
            ? `${officeLabel} part approved.${d.allOfficesApproved ? " All three offices have approved — now with the Registrar." : ""}`
            : `${officeLabel} part returned to the student with your comment and deadline.`;
        setMsg({ kind: "success", text });
        toast(text);
        setTimeout(() => window.location.reload(), 1100);
        return;
      }
      const text = d.error || "The decision could not be recorded.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    } catch {
      setMsg({ kind: "error", text: "Could not reach the server. Please try again." });
    }
    setBusy(null);
  }

  return (
    <div className="space-y-2">
      {blocked && blockReason && (
        <p className="alert-error" role="alert">
          <b>BLOCKED:</b> {blockReason}
        </p>
      )}
      <div>
        <label className="label" htmlFor={`clr-comment-${applicationId}-${office}`}>
          Comment {blocked ? "(required to return this part)" : "(required to return; optional to approve)"}
        </label>
        <textarea
          id={`clr-comment-${applicationId}-${office}`}
          className="input"
          rows={2}
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          disabled={busy !== null}
          aria-invalid={msg?.kind === "error" && comment.trim().length < 3 ? true : undefined}
          aria-describedby={msg?.kind === "error" && comment.trim().length < 3 ? `clr-comment-error-${applicationId}-${office}` : undefined}
          placeholder={
            office === "ACCOUNTS"
              ? "e.g. Unpaid balance must be paid at the Accounts office first"
              : office === "LIBRARY"
                ? "e.g. Please return the issued book and pay any fine"
                : "e.g. Please clear the hostel dues for your room"
          }
        />
        {msg?.kind === "error" && comment.trim().length < 3 && (
          <p id={`clr-comment-error-${applicationId}-${office}`} className="field-error" role="alert">
            A comment is required when returning this part — tell the student what to fix.
          </p>
        )}
      </div>
      <div>
        <label className="label" htmlFor={`clr-deadline-${applicationId}-${office}`}>
          Deadline for the student to fix a returned part (optional)
        </label>
        <input
          id={`clr-deadline-${applicationId}-${office}`}
          className="input sm:max-w-xs"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          disabled={busy !== null}
        />
      </div>
      <div className="flex flex-wrap gap-2">
        <button
          className="btn"
          type="button"
          disabled={busy !== null || blocked}
          title={blocked ? "Blocked by this office's records — see above" : undefined}
          onClick={() => decide("APPROVE")}
        >
          {busy === "APPROVE" ? <><Spinner /> Approving…</> : `Approve ${officeLabel} part`}
        </button>
        <button className="btn-danger" type="button" disabled={busy !== null} onClick={() => decide("RETURN")}>
          {busy === "RETURN" ? <><Spinner /> Returning…</> : `Return ${officeLabel} part`}
        </button>
      </div>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "success" ? "alert-success" : "alert-error"}>
          {msg.text}
        </p>
      )}
    </div>
  );
}

/** Student resubmits a returned clearance part after fixing it. */
export function ResubmitPartButton({
  applicationId,
  office,
  officeLabel,
}: {
  applicationId: number;
  office: string;
  officeLabel: string;
}) {
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  async function resubmit() {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch(`/api/applications/${applicationId}/clearance-resubmit`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ office }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = `${officeLabel} part resubmitted — it is back with the ${officeLabel} officer.`;
        setMsg({ kind: "success", text });
        toast(text);
        setTimeout(() => window.location.reload(), 1100);
        return;
      }
      const text = d.error || "Resubmission failed.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    } catch {
      setMsg({ kind: "error", text: "Could not reach the server. Please try again." });
    }
    setBusy(false);
  }
  return (
    <span className="inline-block">
      <button className="btn" type="button" disabled={busy} onClick={resubmit}>
        {busy ? <><Spinner /> Resubmitting…</> : `I have fixed this — resubmit ${officeLabel} part`}
      </button>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={`mt-2 ${msg.kind === "success" ? "alert-success" : "alert-error"}`}>
          {msg.text}
        </p>
      )}
    </span>
  );
}

/** Accounts officer records a fee payment against one fee record. */
export function FeePaymentForm({
  feeRecordId,
  studentLabel,
  balance,
}: {
  feeRecordId: number;
  studentLabel: string;
  balance: number;
}) {
  const [amount, setAmount] = useState(String(balance));
  const [reference, setReference] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [amountErr, setAmountErr] = useState("");
  async function pay(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const amt = Number(amount);
    if (!amount.trim() || Number.isNaN(amt) || amt < 1) { setAmountErr("Enter a payment amount of at least PKR 1."); return; }
    if (amt > balance) { setAmountErr(`Amount cannot exceed the outstanding balance of PKR ${balance.toLocaleString()}.`); return; }
    setAmountErr("");
    setBusy(true);
    setMsg(null);
    try {
      const r = await fetch("/api/accounts/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ feeRecordId, amount: Number(amount), reference }),
      });
      const d = await r.json().catch(() => ({}));
      if (r.ok) {
        const text = `Payment recorded for ${studentLabel}: PKR ${Number(d.amountRecorded).toLocaleString()} — new balance PKR ${Number(d.balance).toLocaleString()}.${d.balance === 0 ? " Accounts clearance is now unblocked." : ""}`;
        setMsg({ kind: "success", text });
        toast(text);
        setTimeout(() => window.location.reload(), 1300);
        return;
      }
      const text = d.error || "Payment could not be recorded.";
      setMsg({ kind: "error", text });
      toast(text, "error");
    } catch {
      setMsg({ kind: "error", text: "Could not reach the server. Please try again." });
    }
    setBusy(false);
  }
  return (
    <form onSubmit={pay} className="space-y-2" noValidate>
      <div className="flex flex-wrap items-end gap-2">
        <div>
          <label className="label" htmlFor={`pay-amount-${feeRecordId}`}>
            Payment amount (PKR)
          </label>
          <input
            id={`pay-amount-${feeRecordId}`}
            className="input w-44"
            type="number"
            min={1}
            max={balance}
            value={amount}
            onChange={(e) => { setAmount(e.target.value); setAmountErr(""); }}
            disabled={busy}
            aria-invalid={amountErr ? true : undefined}
            aria-describedby={amountErr ? `pay-amount-error-${feeRecordId}` : undefined}
          />
          {amountErr && <p id={`pay-amount-error-${feeRecordId}`} className="field-error" role="alert">{amountErr}</p>}
        </div>
        <div>
          <label className="label" htmlFor={`pay-ref-${feeRecordId}`}>
            Receipt / challan reference (optional)
          </label>
          <input
            id={`pay-ref-${feeRecordId}`}
            className="input w-56"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            disabled={busy}
            placeholder="e.g. Challan no. 12345"
          />
        </div>
        <button className="btn" type="submit" disabled={busy}>
          {busy ? <><Spinner /> Recording…</> : "Record fee payment"}
        </button>
      </div>
      {msg && (
        <p role={msg.kind === "error" ? "alert" : "status"} className={msg.kind === "success" ? "alert-success" : "alert-error"}>
          {msg.text}
        </p>
      )}
    </form>
  );
}
