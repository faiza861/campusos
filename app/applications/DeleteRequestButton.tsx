"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "../components/Toast";
import { Spinner } from "../ui";

/**
 * Student deletes own mistaken request (before a final decision).
 * Confirm dialog explains it is also removed from the Batch Advisor /
 * Department Faculty and Department Admin / Registrar queues.
 */
export default function DeleteRequestButton({
  id, label, onDeleted, redirectTo,
}: {
  id: number;
  label: string;
  onDeleted?: (id: number) => void;
  redirectTo?: string;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus();
    function onKey(e: KeyboardEvent) { if (e.key === "Escape" && !busy) setOpen(false); }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, busy]);

  async function confirmDelete() {
    if (busy) return;
    setBusy(true);
    try {
      const r = await fetch(`/api/applications/${id}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { toast(d.error || "Could not delete the request. Please try again.", "error"); setBusy(false); return; }
      setOpen(false);
      toast(`Request deleted: ${label} #${id}. It has been removed from the faculty and admin queues.`);
      if (onDeleted) onDeleted(id);
      if (redirectTo) router.push(redirectTo); else router.refresh();
    } catch {
      toast("Could not reach the server to delete the request. Check your connection and try again.", "error");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className="btn-danger" onClick={() => setOpen(true)}
        aria-label={`Delete request ${label} number ${id}`}>
        Delete request
      </button>
      {open && (
        <div className="fixed inset-0 z-[80] flex items-end justify-center bg-black/55 p-4 sm:items-center" role="presentation" onClick={() => !busy && setOpen(false)}>
          <div role="alertdialog" aria-modal="true" aria-labelledby={`del-title-${id}`} aria-describedby={`del-desc-${id}`}
            className="card w-full max-w-md" onClick={(e) => e.stopPropagation()}>
            <h2 id={`del-title-${id}`} className="h-card text-lg">Delete this request?</h2>
            <p id={`del-desc-${id}`} className="muted mt-2 text-sm leading-relaxed">
              <b>{label} #{id}</b> will be permanently deleted and removed from your
              Batch Advisor / Department Faculty review queue and the Department
              Admin / Registrar console. This cannot be undone. You can submit a
              new, correct request afterwards.
            </p>
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button ref={cancelRef} type="button" className="btn-secondary" disabled={busy} onClick={() => setOpen(false)}>
                Keep request
              </button>
              <button type="button" className="btn-danger" disabled={busy} aria-busy={busy} onClick={confirmDelete}>
                {busy ? <><Spinner /> Deleting…</> : "Yes, delete it"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
