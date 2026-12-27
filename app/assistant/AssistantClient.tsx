"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Spinner } from "../ui";

type Passage = { title: string; source: string; passage: string; score: number | null; similarity: number | null };
type Msg = {
  q: string; a: string; mode: string; sources: string[]; confidence?: string; language?: string; offlineLabel?: string | null;
  explanation?: { passages: Passage[]; mode: string; answeredBy: string; retrievalMethod: string };
};

// Badge in the answer's language: a Roman Urdu / Urdu answer must not
// carry an English "Not in sample policies" label (Urdu-UI screenshot).
function badgeLabel(m: Msg): string {
  const conf = m.confidence
    ? m.language === "urdu"
      ? ` · اعتماد: ${m.confidence === "High" ? "زیادہ" : m.confidence === "Medium" ? "درمیانہ" : "کم"}`
      : ` · Confidence: ${m.confidence}`
    : "";
  // Deterministic policy answers carry their exact honesty label from the
  // server (offline extractive vs Gemini rewrite); other modes keep the
  // localised badge below.
  const label =
    m.offlineLabel && (m.offlineLabel.includes("(no AI model used)") || m.offlineLabel.startsWith("Answered by Gemini"))
      ? m.offlineLabel
    : m.mode === "greeting" ? "Greeting"
    : m.mode === "clarify" ? "Needs clarification"
    : m.mode === "action-refused" ? "I can answer questions, but I cannot make changes"
    : m.mode === "gemini" ? "Gemini, from sample policies"
    : m.mode === "error" ? "Connection error"
    : m.mode === "personal-records" ? "Answered from your record"
    : m.mode === "not-in-records"
      ? m.language === "urdu" ? "نمونہ پالیسیوں میں نہیں"
        : m.language === "roman-urdu" ? "Sample policies mein nahi"
        : "Not in sample policies"
      : m.language === "urdu" ? "نمونہ پالیسیوں سے جواب"
        : m.language === "roman-urdu" ? "Sample policies se jawab"
        : "Answered from sample policies";
  return label + conf;
}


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

export default function AssistantClient({ suggestions }: { suggestions: string[] }) {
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
          language: d.language,
          offlineLabel: d.offlineLabel,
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
        <p dir="auto" className="muted text-sm">Try one of these, or type your own question:</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {suggestions.map((s) => (
            <button key={s} dir="auto" type="button" className="btn-secondary text-xs" disabled={loading} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      {msgs.map((m, i) => (
        <div key={i} className="card">
          <p dir="auto" className="text-sm font-medium">You: {m.q}</p>
          <p dir="auto" className="mt-1.5 text-xs">
            <span
              className={`badge ${
                m.mode === "gemini"
                  ? "bg-green-100 text-green-800 dark:bg-green-500/20 dark:text-green-200"
                  : m.mode === "error"
                    ? "bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200"
                    : "bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200"
              }`}
            >
              {badgeLabel(m)}
            </span>
          </p>
          <p dir="auto" className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{linkify(m.a)}</p>
          {m.mode === "error" && (
            <button type="button" className="btn-secondary mt-2" disabled={loading} onClick={() => ask(m.q)}>
              Retry this question
            </button>
          )}
          {m.sources.length > 0 && <p dir="auto" className="faint mt-2 text-xs">Sources: {m.sources.join("; ")}</p>}
          {m.explanation && (
            <details className="mt-2">
              <summary className="cursor-pointer text-xs font-medium">Why this answer</summary>
              <div className="muted mt-1.5 space-y-1.5 text-xs leading-relaxed">
                <p dir="auto">
                  Answered by: <b>{m.explanation.answeredBy}</b>
                </p>
                {m.explanation.passages.length === 0 ? (
                  <p dir="auto">No sample-policy passage matched closely enough, so the assistant refused instead of guessing.</p>
                ) : (
                  m.explanation.passages.map((p) => (
                    <div key={p.title} className="card">
                      <p dir="auto" className="break-words"><b>{p.title}</b> <span className="faint break-words">({p.source}
                        )</span></p>
                      <p dir="auto" className="mt-1 whitespace-pre-wrap">{p.passage}</p>
                    </div>
                  ))
                )}
              </div>
            </details>
          )}
        </div>
      ))}

      {loading && (
        <p dir="auto" className="alert-info flex items-center gap-2" role="status" aria-busy="true">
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
      <p dir="auto" className="faint text-xs">
        The assistant only answers questions — it cannot approve, change or delete anything. Your question text is not stored.
      </p>
    </div>
  );
}
