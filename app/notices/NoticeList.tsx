"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "../components/Toast";
import { Spinner } from "../ui";

export interface NoticeItem {
  id: number;
  title: string;
  body: string;
  category: string;
  aiSummary: string | null;
  summaryMode: string;
  summaryLabel: string;
  createdAt: string; // ISO string from the server component
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  // Fixed locale + UTC so server and client render the same text.
  return d.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}

export default function NoticeList({
  notices: initialNotices,
  canDelete = false,
}: {
  notices: NoticeItem[];
  /** Admin Office only: shows a delete button on each notice. */
  canDelete?: boolean;
}) {
  const [notices, setNotices] = useState<NoticeItem[]>(initialNotices);
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("All");
  const [pendingDelete, setPendingDelete] = useState<NoticeItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const cancelRef = useRef<HTMLButtonElement>(null);

  // Keep the list in step with the server (e.g. after publishing a notice,
  // which refreshes the page data). Deletions update local state directly,
  // so the list changes without a reload.
  useEffect(() => {
    setNotices(initialNotices);
  }, [initialNotices]);

  // Focus the safe choice when the confirm dialog opens; Escape cancels.
  useEffect(() => {
    if (!pendingDelete) return;
    cancelRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape" && !deleting) setPendingDelete(null);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingDelete, deleting]);

  async function confirmDelete() {
    if (!pendingDelete || deleting) return;
    const target = pendingDelete;
    setDeleting(true);
    try {
      const r = await fetch(`/api/notices/${target.id}`, { method: "DELETE" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        toast(d.error || "Could not delete the notice. Please try again.", "error");
        return;
      }
      setNotices((prev) => prev.filter((n) => n.id !== target.id));
      setPendingDelete(null);
      toast(`Notice deleted: ${target.title}`);
    } catch {
      toast("Could not reach the server to delete the notice. Check your connection and try again.", "error");
    } finally {
      setDeleting(false);
    }
  }

  const categories = useMemo(
    () => ["All", ...Array.from(new Set(notices.map((n) => n.category))).sort()],
    [notices],
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notices.filter((n) => {
      if (category !== "All" && n.category !== category) return false;
      if (!q) return true;
      return [n.title, n.body, n.aiSummary || "", n.category]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [notices, query, category]);

  const filtering = query.trim() !== "" || category !== "All";

  return (
    <div className="space-y-4">
      <div className="card dark:border-slate-700 dark:bg-slate-900">
        <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
          <div>
            <label className="label dark:text-slate-200" htmlFor="notice-search">Search notices</label>
            <input
              id="notice-search"
              type="search"
              className="input dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search title, summary or full text…"
            />
          </div>
          <div>
            <label className="label dark:text-slate-200" htmlFor="notice-filter-category">Category</label>
            <select
              id="notice-filter-category"
              className="input dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              {categories.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </div>
        </div>
        <p dir="auto" className="mt-2 text-xs text-slate-500 dark:text-slate-400" role="status">
          Showing {visible.length} of {notices.length} notice{notices.length === 1 ? "" : "s"}
          {filtering ? (
            <>
              {" · "}
              <button
                type="button"
                className="inline-flex min-h-[40px] items-center font-medium text-violet-800 underline underline-offset-2 transition-colors hover:text-violet-950 active:text-violet-600 dark:text-violet-300 dark:hover:text-violet-100"
                onClick={() => {
                  setQuery("");
                  setCategory("All");
                }}
              >
                Clear search and filter
              </button>
            </>
          ) : null}
        </p>
      </div>

      {visible.length === 0 ? (
        <div className="card text-center dark:border-slate-700 dark:bg-slate-900">
          <p dir="auto" className="font-semibold text-navy-900 dark:text-slate-100">
            {notices.length === 0 ? "No notices published yet" : "No notices match your search"}
          </p>
          <p dir="auto" className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {notices.length === 0
              ? "When the Admin Office publishes a notice, it will appear here with a short summary."
              : "Try different words, or clear the search and category filter."}
          </p>
          {notices.length > 0 && (
            <button type="button" className="btn-secondary mt-3" onClick={() => { setQuery(""); setCategory("All"); }}>
              Clear search and filter
            </button>
          )}
        </div>
      ) : (
        visible.map((n) => (
          <article key={n.id} className="card dark:border-slate-700 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span className="text-xs font-semibold uppercase tracking-wide text-maroon dark:text-rose-300">
                {n.category}
              </span>
              <time dateTime={n.createdAt} className="text-xs text-slate-500 dark:text-slate-400">
                {formatDate(n.createdAt)}
              </time>
              {canDelete && (
                <button
                  type="button"
                  className="btn-danger ml-auto px-3 py-1 text-xs"
                  onClick={() => setPendingDelete(n)}
                  aria-label={`Delete notice: ${n.title}`}
                >
                  Delete notice
                </button>
              )}
            </div>
            <h2 dir="auto" className="mt-1 font-semibold text-navy-900 dark:text-slate-50">{n.title}</h2>

            {n.aiSummary ? (
              <>
                <div className="mt-3 rounded-lg border border-violet-100 bg-brand-50 p-3 dark:border-violet-800 dark:bg-violet-950/60">
                  <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-900 dark:text-violet-100">
                    {n.summaryLabel}
                  </span>
                  <p dir="auto" className="mt-1.5 text-sm text-slate-800 dark:text-slate-100">{n.aiSummary}</p>
                </div>
                <details className="mt-3">
                  <summary className="inline-flex min-h-[40px] items-center text-sm font-medium text-violet-800 underline decoration-violet-300 underline-offset-2 transition-colors hover:text-violet-950 active:text-violet-600 dark:text-violet-300 dark:hover:text-violet-100">
                    Read full notice
                  </summary>
                  <p dir="auto" className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{n.body}</p>
                </details>
              </>
            ) : (
              <p dir="auto" className="mt-2 whitespace-pre-line text-sm text-slate-700 dark:text-slate-300">{n.body}</p>
            )}
          </article>
        ))
      )}

      {pendingDelete && (
        <div
          className="fixed inset-0 z-[60] flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-notice-title"
          aria-describedby="delete-notice-desc"
          onClick={() => !deleting && setPendingDelete(null)}
        >
          <div
            className="card w-full max-w-md dark:border-slate-700 dark:bg-slate-900"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 dir="auto" id="delete-notice-title" className="font-semibold text-navy-900 dark:text-slate-50">
              Delete this notice?
            </h2>
            <p dir="auto" id="delete-notice-desc" className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              “{pendingDelete.title}” will be removed for all students and faculty. This cannot be
              undone, and the deletion is recorded in the audit log.
            </p>
            <div className="mt-4 flex flex-wrap justify-end gap-2">
              <button
                ref={cancelRef}
                type="button"
                className="btn-secondary"
                disabled={deleting}
                onClick={() => setPendingDelete(null)}
              >
                Keep notice
              </button>
              <button
                type="button"
                className="btn-danger"
                disabled={deleting}
                aria-busy={deleting}
                onClick={confirmDelete}
              >
                {deleting ? <><Spinner /> Deleting…</> : "Delete notice"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
