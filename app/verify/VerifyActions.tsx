"use client";

import { useState } from "react";
import { Spinner } from "../ui";

/** Small copy-to-clipboard button (verification code / fingerprint). */
export function CopyButton({ value, label }: { value: string; label: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setState("copied");
    } catch {
      // Clipboard API unavailable (older browser / non-secure context):
      // fall back to a temporary textarea + execCommand.
      try {
        const ta = document.createElement("textarea");
        ta.value = value;
        ta.style.position = "fixed";
        ta.style.opacity = "0";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        setState("copied");
      } catch {
        setState("failed");
      }
    }
    window.setTimeout(() => setState("idle"), 2000);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-label={`Copy ${label}`}
      className="ml-2 inline-flex min-h-[40px] shrink-0 items-center rounded-md border border-slate-300 bg-white px-2.5 py-0.5 align-middle text-xs font-medium text-slate-700 transition-colors hover:border-violet-300 hover:bg-violet-50 active:bg-violet-100 print:hidden dark:border-slate-600 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-violet-500 dark:hover:bg-slate-700"
    >
      {state === "copied" ? "Copied ✓" : state === "failed" ? "Copy failed" : "Copy"}
    </button>
  );
}

/** Print / save-as-PDF button for the certificate page. */
export function PrintButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex min-h-[40px] items-center rounded-lg bg-[#23235f] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#23235f] active:bg-[#17173a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 print:hidden"
    >
      Print / save as PDF
    </button>
  );
}

/** Admin-only revoke control (server also enforces ADMIN with 403). */
export function RevokeCertificateButton({ code }: { code: string }) {
  const [state, setState] = useState<"idle" | "busy" | "done" | "failed">("idle");
  const [reason, setReason] = useState("");
  async function revoke() {
    if (!reason.trim()) { setState("failed"); return; }
    if (!window.confirm(`Cancel document ${code}? It will verify as REVOKED from now on. This is recorded in the audit log.`)) return;
    setState("busy");
    try {
      const r = await fetch(`/api/documents/${code}/revoke`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reason: reason.trim() }),
      });
      if (!r.ok) throw new Error(String(r.status));
      setState("done");
      window.location.reload();
    } catch {
      setState("failed");
    }
  }
  if (state === "done") return <p className="text-sm font-semibold">Revoked — reloading…</p>;
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <label className="sr-only" htmlFor={`revoke-reason-${code}`}>Revocation reason</label>
      <input
        id={`revoke-reason-${code}`}
        className="min-h-[40px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
        placeholder="Reason for cancelling (required, audit-logged)"
        value={reason}
        onChange={(e) => setReason(e.target.value)}
      />
      <button
        type="button"
        onClick={revoke}
        disabled={state === "busy"}
        aria-busy={state === "busy"}
        className="inline-flex min-h-[40px] shrink-0 items-center justify-center rounded-lg bg-[#b45309] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#5f1621] active:bg-[#4a1019] disabled:opacity-50 print:hidden"
      >
        {state === "busy" ? <><Spinner /> Revoking…</> : "Cancel this document (admin)"}
      </button>
      {state === "failed" && <p role="alert" className="text-sm font-medium text-red-700 dark:text-red-300">Revoke failed — are you signed in as admin? Your reason is kept above; please try again.</p>}
    </div>
  );
}
