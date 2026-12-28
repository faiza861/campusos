"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Spinner } from "../ui";
import styles from "./assistant.module.css";

type Passage = { title: string; source: string; passage: string; score: number | null; similarity: number | null };
type Msg = {
  q: string; a: string; mode: string; sources: string[]; confidence?: string; language?: string; offlineLabel?: string | null;
  time?: string;
  didYouMean?: { id: string; label: string; question: string }[];
  explanation?: { passages: Passage[]; mode: string; answeredBy: string; retrievalMethod: string };
};

// Badge in the answer's language: a Roman Urdu / Urdu answer must not
// carry an English "Not in sample policies" label (Urdu-UI screenshot).
// The honesty label and the confidence wording are unchanged; they are
// shown as two chips in the label row instead of one joined badge.
function badgeParts(m: Msg): { label: string; confidence: string } {
  const confidence = m.confidence
    ? m.language === "urdu"
      ? `اعتماد: ${m.confidence === "High" ? "زیادہ" : m.confidence === "Medium" ? "درمیانہ" : "کم"}`
      : `Confidence: ${m.confidence}`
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
  return { label, confidence };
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

// Presentation only: bullet lines in the answer become a real list with
// readable spacing; every word of the answer text is kept as returned.
function AnswerBody({ text }: { text: string }) {
  const blocks: { kind: "p" | "ul"; lines: string[] }[] = [];
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (!line) continue;
    const bullet = /^[•\-*]\s+/.test(line);
    const content = bullet ? line.replace(/^[•\-*]\s+/, "") : line;
    const last = blocks[blocks.length - 1];
    if (bullet && last?.kind === "ul") last.lines.push(content);
    else blocks.push({ kind: bullet ? "ul" : "p", lines: [content] });
  }
  return (
    <div dir="auto" className={styles.body}>
      {blocks.map((b, i) =>
        b.kind === "ul" ? (
          <ul key={i} className={styles.bullets}>
            {b.lines.map((l, j) => (
              <li key={j} dir="auto">{linkify(l)}</li>
            ))}
          </ul>
        ) : (
          <p key={i} dir="auto">{linkify(b.lines[0])}</p>
        ),
      )}
    </div>
  );
}

export default function AssistantClient({ suggestions, roleLabel }: { suggestions: string[]; roleLabel?: string }) {
  const [q, setQ] = useState("");
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [loading, setLoading] = useState(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  async function ask(question: string) {
    if (!question.trim() || loading) return;
    setLoading(true);
    const time = new Date().toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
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
          time,
          didYouMean: d.didYouMean || [],
          explanation: d.explanation,
        },
      ]);
      if (r.ok) setQ("");
    } catch {
      setMsgs((m) => [
        ...m,
        { q: question, a: "Could not reach the server. Please check your connection and try again.", mode: "error", sources: [], time },
      ]);
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  }

  return (
    <div className={styles.wrap}>
      {msgs.map((m, i) => {
        const badge = badgeParts(m);
        return (
          <div key={i} className={styles.msg}>
            <div className={styles.question}>
              <p dir="auto" className={styles.questionText}>You: {m.q}</p>
            </div>
            <div className={styles.answer} style={{ marginTop: "0.6rem" }}>
              <div className={styles.labelRow}>
                {roleLabel && <span className={styles.roleBadge}>{roleLabel}</span>}
                <span
                  dir="auto"
                  className={`${styles.honestyBadge} ${
                    m.mode === "gemini" ? styles.honestyGemini : m.mode === "error" ? styles.honestyError : ""
                  }`}
                >
                  {badge.label}
                </span>
                {badge.confidence && (
                  <span dir="auto" className={styles.confChip}>{badge.confidence}</span>
                )}
                {m.time && <span className={styles.time}>{m.time}</span>}
              </div>
              <AnswerBody text={m.a} />
              {m.didYouMean && m.didYouMean.length > 0 && (
                <div className={styles.didYouMean}>
                  <span dir="auto" className={styles.didYouMeanLabel}>
                    {m.language === "urdu" ? "کیا آپ کا مطلب یہ تھا؟" : m.language === "roman-urdu" ? "Kya aap ka matlab ye tha?" : "Did you mean:"}
                  </span>
                  <div className={styles.chipRowWrap}>
                    {m.didYouMean.map((d) => (
                      <button key={d.id} dir="auto" type="button" className={styles.chip} disabled={loading} onClick={() => ask(d.question)}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {m.mode === "error" && (
                <button type="button" className={`btn-secondary ${styles.retry}`} disabled={loading} onClick={() => ask(m.q)}>
                  Retry this question
                </button>
              )}
              {m.sources.length > 0 && (
                <p dir="auto" className={styles.sources}>
                  <span className={styles.sourcesLabel}>Sources:</span>
                  {m.sources.map((s) => (
                    <span key={s} dir="auto" className={styles.sourceChip}>{s}</span>
                  ))}
                </p>
              )}
              {m.explanation && (
                <details className={styles.why}>
                  <summary className={styles.whySummary}>Why this answer</summary>
                  <p dir="auto" className={styles.whyMeta}>
                    Answered by: <b>{m.explanation.answeredBy}</b>
                  </p>
                  {m.explanation.passages.length === 0 ? (
                    <p dir="auto" className={styles.whyMeta}>No sample-policy passage matched closely enough, so the assistant refused instead of guessing.</p>
                  ) : (
                    m.explanation.passages.map((p) => (
                      <div key={p.title} className={styles.passage}>
                        <p dir="auto"><span className={styles.passageTitle}>{p.title}</span> <span className={styles.passageSource}>({p.source})</span></p>
                        <p dir="auto" className="mt-1 whitespace-pre-wrap">{p.passage}</p>
                      </div>
                    ))
                  )}
                </details>
              )}
            </div>
          </div>
        );
      })}

      {loading && (
        <div className={styles.thinking} role="status" aria-busy="true">
          <p dir="auto" className={styles.thinkingText}>Asking the campus assistant…</p>
          <div aria-hidden="true">
            <div className={styles.skelBar} />
            <div className={styles.skelBar} />
            <div className={styles.skelBar} />
          </div>
        </div>
      )}

      <div>
        <p dir="auto" className={styles.suggestLabel}>Try one of these, or type your own question:</p>
        <div className={styles.chipRow}>
          {suggestions.map((s) => (
            <button key={s} dir="auto" type="button" className={styles.chip} disabled={loading} onClick={() => ask(s)}>
              {s}
            </button>
          ))}
        </div>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          ask(q);
        }}
        className={styles.composer}
      >
        <div className={styles.composerRow}>
          <label className="sr-only" htmlFor="assistant-question">Ask a campus question</label>
          <textarea
            id="assistant-question"
            ref={inputRef}
            className={styles.textarea}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                ask(q);
              }
            }}
            placeholder="Ask a campus question…"
            aria-label="Ask a campus question"
            rows={2}
            disabled={loading}
          />
          <button className={styles.sendBtn} type="submit" disabled={loading || !q.trim()} aria-busy={loading}>
            {loading ? <><Spinner /> Asking…</> : "Ask"}
          </button>
        </div>
        <p dir="auto" className={styles.composerHint}>Enter to send · Shift+Enter for a new line</p>
      </form>
      <p dir="auto" className={styles.disclaimer}>
        The assistant only answers questions — it cannot approve, change or delete anything. Your question text is not stored.
      </p>
    </div>
  );
}
