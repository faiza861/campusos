// Batch 5 (polish): presentational step tracker for request and
// clearance progress. It renders only the step data the pages already
// derive (label / who / when / state) — no new statuses, no API or
// database change. The detailed status list below it stays untouched.
import { tr } from "@/lib/i18n.mjs";

export type TrackerStep = {
  label: string;
  who?: string;
  when?: string | null;
  state: "done" | "current" | "pending" | "rejected";
};

// A clearance part returned for correction (or blocked by an
// outstanding record) arrives with state "rejected" from the existing
// derivation, but it is not a final rejection — the student can fix
// and resubmit. Read that from the existing detail text so the
// tracker says "Returned for changes" / "Blocked", not "Rejected".
function displayState(step: TrackerStep): string {
  const detail = step.when || "";
  if (/\bRETURNED\b/.test(detail)) return "returned";
  if (/\bBLOCKED\b/.test(detail)) return "blocked";
  return step.state;
}

const STATE_LABEL: Record<string, string> = {
  done: "Completed",
  current: "Current step",
  pending: "Waiting",
  returned: "Returned for changes",
  blocked: "Blocked",
  rejected: "Rejected",
};

const STATE_ICON: Record<string, string> = {
  done: "✓",
  current: "●",
  pending: "○",
  returned: "↩",
  blocked: "!",
  rejected: "✕",
};

export default function StepTracker({
  steps,
  lang = "en",
  label,
}: {
  steps: TrackerStep[];
  lang?: string;
  label?: string;
}) {
  const t = (en: string) => tr(lang, en);
  return (
    <div className="step-tracker-wrap" lang={lang} dir={lang === "ur" ? "rtl" : "ltr"}>
      <p dir="auto" className="step-tracker-title">{label || t("Progress")}</p>
      <ol className="step-tracker" aria-label={label || t("Progress")}>
        {steps.map((s, i) => {
          const state = displayState(s);
          return (
            <li
              key={`${s.label}-${i}`}
              className="step-tracker-step"
              data-state={state}
              aria-current={state === "current" ? "step" : undefined}
            >
              <span className="step-tracker-dot" aria-hidden="true">{STATE_ICON[state] || "○"}</span>
              <span className="step-tracker-body">
                <span dir="auto" className="step-tracker-label">{s.label}</span>
                <span dir="auto" className="step-tracker-state">{t(STATE_LABEL[state] || state)}</span>
              </span>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
