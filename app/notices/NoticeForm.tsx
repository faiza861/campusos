"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "../components/Toast";
import { Spinner } from "../ui";

interface SummaryPreview {
  summary: string;
  summaryMode: string;
  label: string;
}

interface Published {
  title: string;
  aiSummary: string;
  summaryLabel: string;
}

const CATEGORIES = ["General", "Fees", "Exams", "Library", "Certificates", "Facilities", "Transport"];

export default function NoticeForm() {
  const router = useRouter();
  const [title, setTitle] = useState("");
  const [category, setCategory] = useState("General");
  const [body, setBody] = useState("");
  const [preview, setPreview] = useState<SummaryPreview | null>(null);
  const [previewing, setPreviewing] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState("");
  const [fieldErr, setFieldErr] = useState<{ title?: string; body?: string }>({});
  const [published, setPublished] = useState<Published | null>(null);

  // Editing the notice invalidates any previewed summary, so a stale summary
  // can never be published against changed text.
  function editTitle(value: string) {
    setTitle(value);
    setPreview(null);
  }
  function editBody(value: string) {
    setBody(value);
    setPreview(null);
  }

  function validate(): boolean {
    const fe: { title?: string; body?: string } = {};
    if (title.trim().length < 3) fe.title = "Enter a notice title (at least 3 characters).";
    if (body.trim().length < 10) fe.body = "Write the notice body (at least 10 characters).";
    setFieldErr(fe);
    if (fe.title || fe.body) return false;
    setError("");
    return true;
  }

  async function generateSummary() {
    if (!validate()) return;
    setPreviewing(true);
    setPublished(null);
    try {
      const r = await fetch("/api/ai/summarise", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), body: body.trim() }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setPreview(null);
        setError(d.error || "Could not generate a summary. Please try again.");
        return;
      }
      setPreview({
        summary: d.summary,
        summaryMode: d.summaryMode,
        label: d.label || (d.summaryMode === "gemini" ? "AI summary (Gemini)" : "Auto-summary — offline"),
      });
    } catch {
      setPreview(null);
      setError("Could not reach the server to generate a summary. Check your connection and try again.");
    } finally {
      setPreviewing(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    setPublishing(true);
    setPublished(null);
    try {
      const r = await fetch("/api/notices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category,
          body: body.trim(),
          // Send the approved preview when there is one; without it the
          // server generates the summary itself at publish time.
          ...(preview ? { summary: preview.summary, summaryMode: preview.summaryMode } : {}),
        }),
      });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) {
        setError(d.error || "Could not publish the notice. Please try again.");
        return;
      }
      setPublished({
        title: d.title,
        aiSummary: d.aiSummary || "",
        summaryLabel: d.summaryLabel || "Auto-summary — offline",
      });
      toast(`Notice published: ${d.title}`);
      setTitle("");
      setBody("");
      setCategory("General");
      setPreview(null);
      router.refresh();
    } catch {
      setError("Could not reach the server to publish the notice. Check your connection and try again.");
    } finally {
      setPublishing(false);
    }
  }

  const busy = previewing || publishing;

  return (
    <form onSubmit={submit} className="space-y-3" noValidate>
      <div className="grid gap-3 sm:grid-cols-[1fr_180px]">
        <div>
          <label className="label dark:text-slate-200" htmlFor="notice-title">Title</label>
          <input
            id="notice-title"
            className="input dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={title}
            onChange={(e) => { editTitle(e.target.value); setFieldErr((f) => ({ ...f, title: undefined })); }}
            disabled={busy}
            aria-invalid={fieldErr.title ? true : undefined}
            aria-describedby={fieldErr.title ? "notice-title-error" : undefined}
            placeholder="e.g. Library timings extended for exams"
          />
          {fieldErr.title && <p id="notice-title-error" className="field-error" role="alert">{fieldErr.title}</p>}
        </div>
        <div>
          <label className="label dark:text-slate-200" htmlFor="notice-category">Category</label>
          <select
            id="notice-category"
            className="input dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      <div>
        <label className="label dark:text-slate-200" htmlFor="notice-body">Notice body</label>
        <textarea
          id="notice-body"
          className="input dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
          rows={5}
          value={body}
          onChange={(e) => { editBody(e.target.value); setFieldErr((f) => ({ ...f, body: undefined })); }}
          disabled={busy}
          aria-invalid={fieldErr.body ? true : undefined}
          aria-describedby={fieldErr.body ? "notice-body-error" : undefined}
          placeholder="Write the full notice, including dates, venues and amounts. Then generate a short summary for the notices list, or publish directly and one is generated for you."
        />
        {fieldErr.body && <p id="notice-body-error" className="field-error" role="alert">{fieldErr.body}</p>}
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          {body.trim().length} characters. The summary below is what students and faculty see first on the notices list.
        </p>
      </div>

      {preview && (
        <div
          role="status"
          className="rounded-lg border border-indigo-200 bg-brand-50 p-3 dark:border-indigo-800 dark:bg-indigo-950/60"
        >
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wide text-navy-900 dark:text-indigo-200">
              Summary preview
            </span>
            <span className="badge bg-indigo-100 text-indigo-900 dark:bg-indigo-900 dark:text-indigo-100">
              {preview.label}
            </span>
          </div>
          <p className="mt-1.5 text-sm text-slate-800 dark:text-slate-100">{preview.summary}</p>
          <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            This summary will appear on the notices list when you publish. Editing the title or body clears this preview.
          </p>
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
        >
          {error}
        </p>
      )}

      {published && (
        <div
          role="status"
          className="rounded-lg border border-emerald-200 bg-emerald-50 p-3 dark:border-emerald-900 dark:bg-emerald-950/60"
        >
          <p className="text-sm font-semibold text-emerald-900 dark:text-emerald-100">
            Published: {published.title}
          </p>
          <p className="mt-1 text-sm text-emerald-900 dark:text-emerald-100">
            <span className="badge mr-2 bg-emerald-100 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100">
              {published.summaryLabel}
            </span>
            {published.aiSummary}
          </p>
          <p className="mt-1 text-xs text-emerald-700 dark:text-emerald-300">
            The notice is now at the top of the list below, visible to students and faculty.
          </p>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={generateSummary}
          disabled={busy}
          className="btn-secondary dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 disabled:opacity-50"
        >
          {previewing ? <><Spinner /> Generating summary…</> : preview ? "Regenerate summary" : "Generate summary"}
        </button>
        <button className="btn" type="submit" disabled={busy} aria-busy={publishing}>
          {publishing ? <><Spinner /> Publishing…</> : "Publish notice"}
        </button>
      </div>
    </form>
  );
}
