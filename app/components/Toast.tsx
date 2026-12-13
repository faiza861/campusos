"use client";
import { useEffect, useState } from "react";

/**
 * Tiny toast system. Any client form can call `toast("…")` /
 * `toast("…", "error")`; <Toaster /> (mounted once in the shell) listens
 * for the window event and shows a dismissible confirmation.
 */
export function toast(message: string, kind: "success" | "error" = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("campusos-toast", { detail: { message, kind } }));
}

type Item = { id: number; message: string; kind: "success" | "error" };

export default function Toaster() {
  const [items, setItems] = useState<Item[]>([]);

  useEffect(() => {
    let seq = 0;
    function onToast(e: Event) {
      const detail = (e as CustomEvent).detail as { message: string; kind: "success" | "error" };
      const id = ++seq;
      setItems((prev) => [...prev.slice(-2), { id, message: detail.message, kind: detail.kind }]);
      setTimeout(() => setItems((prev) => prev.filter((t) => t.id !== id)), 5000);
    }
    window.addEventListener("campusos-toast", onToast);
    return () => window.removeEventListener("campusos-toast", onToast);
  }, []);

  if (items.length === 0) return null;
  return (
    <div className="toast-region pointer-events-none fixed bottom-4 right-4 z-[70] flex w-[min(92vw,360px)] flex-col gap-2" role="status" aria-live="polite">
      {items.map((t) => (
        <div
          key={t.id}
          className={
            "toast-item pointer-events-auto flex items-start gap-2 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg " +
            (t.kind === "success"
              ? "border-green-600/40 bg-[#0c2b1a] text-green-100"
              : "border-red-500/40 bg-[#33131a] text-red-100")
          }
        >
          <span aria-hidden="true">{t.kind === "success" ? "✓" : "!"}</span>
          <span className="flex-1">{t.message}</span>
          <button
            type="button"
            aria-label="Dismiss"
            className="-my-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-md opacity-70 transition-opacity hover:opacity-100 active:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/70"
            onClick={() => setItems((prev) => prev.filter((x) => x.id !== t.id))}
          >
            ✕
          </button>
        </div>
      ))}
    </div>
  );
}
