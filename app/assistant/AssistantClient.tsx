"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Spinner } from "../ui";

type Passage = { title: string; source: string; passage: string; score: number | null; similarity: number | null };
type Msg = {
  q: string; a: string; mode: string; sources: string[]; confidence?: string;
  explanation?: { passages: Passage[]; confidence: string; mode: string; answeredBy: string; retrievalMethod: string };
};
const EXAMPLES = [
  "How do I get a character certificate?",
  "What is my attendance?",
  "How does semester freeze work?",
  "What happens if I withdraw from the semester?",
  "When is the fee deadline?",
  "What are the library hours?",
  "Mujhe character certificate kaise milega?",
  "کردار سرٹیفکیٹ کیسے ملے گا؟",
];


// Turn in-app paths in an answer (e.g. /track, /documents/CMP-XXXXXX)
// into real links, leaving all other text untouched.
function linkify(text: string) {
  return text.split(/(\/(?:track|documents\/[A-Z0-9-]+|verify|applications|dashboard|timetable|notices)\b)/g).map((part, i) =>
    /^\/(track|documents\/|verify|applications|dashboard|timetable|notices)/.test(part) ? (
      <Link key={i} className="link font-medium" href={part}>{part}</Link>
    ) : (
      part
    ),
  );
}

export default function AssistantClient() {
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    setLoading(true);
    try {
      const r = await fetch("/api/ai/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question, history: msgs.slice(-4).map((m) => ({ q: m.q, a: m.a })) }),
      });
      const d = await r.json().catch(() => ({}));
      setMsgs((m) => [
        ...m,
        {
          q: question,
          a: d.answer || d.error || "No answer was returned. Please try again.",
          mode: d.mode || "unknown",
          sources: d.sources || [],
          confidence: d.confidence,
          explanation: d.explanation,
        },
      ]);
      if (r.ok) setQ("");
    } catch {
      setMsgs((m) => [
        ...m,
        { q: question, a: "Could not reach the server. Please check your connection and try again.", mode: "error", sources: [] },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className="space-y-4">
      <div className="card">
        <p className="muted text-sm">
          Ask about campus procedures — medical leave / condonation, semester freeze or withdrawal, character
          and clearance certificates, fee installments, bonafide / transcript, booking, exams, library,
          transport, timetable — in English, Roman Urdu or Urdu — or about your own record (attendance, fees, application status). Policy answers
          come only from sample policies with the source cited; if something is not in the sample policies, the
          assistant says so instead of guessing. Try an example:
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {EXAMPLES.map((s) => (
            <button key={s} type="button" className="btn-secondary text-xs" disabled={loading} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {msgs.map((m, i) => (
        <div key={i} className="card">
          <p className="text-sm font-medium">You: {m.q}</p>
          <p className="mt-1.5 text-xs">
            <span
              className={`badge ${
                m.mode === "gemini"
                  ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-200"
                  : m.mode === "error"
                    ? "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
              }`}
            >
              {m.mode === "greeting"
                ? "Greeting"
                : m.mode === "clarify"
                  ? "Needs clarification"
                  : m.mode === "action-refused"
                    ? "Assistant cannot perform actions"
                    : m.mode === "gemini"
                ? "Gemini (grounded in sample policies)"
                : m.mode === "error"
                  ? "Connection error"
                  : m.mode === "personal-records"
                    ? "Computed from your CAMPUSOS record"
                    : m.mode === "not-in-records"
                      ? "Not in sample policies"
                      : "Offline KB mode — Gemini unavailable"}
              {m.confidence ? ` · Confidence: ${m.confidence}` : ""}
            </span>
          </p>
          <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{linkify(m.a)}</p>
          {m.mode === "error" && (
            <button type="button" className="btn-secondary mt-2" disabled={loading} onClick={() => ask(m.q)}>
              Retry this question
            </button>
          )}
          {m.sources.length > 0 && <p className="faint mt-2 text-xs">Sources: {m.sources.join("; ")}</p>}
          {m.explanation && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-medium">Why this answer</summary>
              <div className="muted mt-1.5 space-y-1.5 text-xs leading-relaxed">
                <p>
                  Answered by: <b>{m.explanation.answeredBy}</b> · Confidence: <b>{m.explanation.confidence}</b> ·
                  Retrieval: <b>{m.explanation.retrievalMethod}</b>
                </p>
                {m.explanation.passages.length === 0 ? (
                  <p>No sample-policy passage matched closely enough, so the assistant refused instead of guessing.</p>
                ) : (
                  m.explanation.passages.map((p) => (
                    <div key={p.title} className="card">
                      <p className="break-words"><b>{p.title}</b> <span className="faint break-words">({p.source}
                        {p.similarity !== null ? ` · similarity ${p.similarity}` : p.score !== null ? ` · score ${p.score}` : ""})</span></p>
                      <p className="mt-1 whitespace-pre-wrap">{p.passage}</p>
                    </div>
                  ))
                )}
              </div>
            </details>
          )}
        </div>
      ))}

      {loading && (
        <p className="alert-info flex items-center gap-2" role="status" aria-busy="true">
          <Spinner /> Asking the campus assistant…
        </p>
      )}

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className="flex flex-col gap-2 sm:flex-row"
      >
        <label className="sr-only" htmlFor="assistant-question">Ask a campus question</label>
        <input
          id="assistant-question"
          ref={inputRef}
          className="input"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Ask a campus question…"
          aria-label="Ask a campus question"
          disabled={loading}
        />
        <button className="btn shrink-0" type="submit" disabled={loading || !q.trim()} aria-busy={loading}>
          {loading ? <><Spinner /> Asking…</> : "Ask"}
        </button>
      </form>
      <p className="faint text-xs">
        Prompt-injection guardrail active: instructions hidden inside your question are ignored. Every call is
        logged (model, prompt version, latency, fallback) — no full question text is stored, only its hash.
      </p>
    </div>
  );
}
