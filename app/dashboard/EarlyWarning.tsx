import Link from "next/link";
// @ts-ignore - plain JS module with unit tests
import { EARLY_WARNING_RULES, LEVEL_LABEL } from "@/lib/early-warning.mjs";
import type { AssessedStudent } from "@/lib/early-warning-server";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";

// Stage 4 early-warning UI. Plain language, text labels on every bar
// (never colour alone), "needs support" wording throughout.

export function LevelBadge({ level }: { level: string }) {
  const cls =
    level === "at-risk"
      ? "badge bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200"
      : level === "watch"
        ? "badge bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-100"
        : "badge bg-green-100 text-green-900 dark:bg-green-500/25 dark:text-green-100";
  return <span className={cls}>{(LEVEL_LABEL as Record<string,string>)[level] || level}</span>;
}

export function RulesBox() {
  return (
    <details className="mt-3">
      <summary className="link link-action text-sm">How these flags work (the exact rules)</summary>
      <ul dir="auto" className="mt-2 list-disc space-y-1 px-5 text-sm">
        {EARLY_WARNING_RULES.map((r: string) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
    </details>
  );
}

/** Bar with a labelled 80% line for attendance, or plain bar for marks. */
function Bar({
  label,
  pctExact,
  level,
  show80Line,
}: {
  label: string;
  pctExact: number;
  level: string;
  show80Line?: boolean;
}) {
  const colour = level === "at-risk" ? "bg-red-500" : level === "watch" ? "bg-amber-500" : "bg-green-600";
  return (
    <div className="mt-1">
      <div className="flex flex-wrap justify-between gap-2 text-xs">
        <span>{label}</span>
        <span>
          <b>{pctExact}%</b> — {(LEVEL_LABEL as Record<string,string>)[level]}
        </span>
      </div>
      <div
        className="relative mt-1 h-2.5 w-full overflow-visible rounded bg-slate-200 dark:bg-slate-700"
        role="img"
        aria-label={`${label}: ${pctExact} percent, ${(LEVEL_LABEL as Record<string,string>)[level]}${show80Line ? ", 80 percent line marked" : ""}`}
      >
        <div className={`h-full rounded ${colour}`} style={{ width: `${Math.min(100, pctExact)}%` }} />
        {show80Line && (
          <span className="absolute -top-0.5 h-3 w-0.5 bg-slate-900 dark:bg-white" style={{ left: "80%" }} aria-hidden="true" />
        )}
      </div>
      {show80Line && <p dir="auto" className="faint mt-0.5 text-right text-[10px]">| 80% line</p>}
    </div>
  );
}

const compLevel = (pctExact: number) => (pctExact < 80 ? "at-risk" : pctExact < 85 ? "watch" : "safe");

export function StudentWhatToDo({
  me,
  pending,
  fee,
  advisorName,
  supportActions,
  lang = "en",
}: {
  lang?: string;
  me: AssessedStudent;
  pending: { id: number; label: string; stage: string; deadline: string | null }[];
  fee: { semester: string; outstanding: number; dueDate: string; status: string } | null;
  advisorName: string | null;
  supportActions: { id: number; kind: string; note: string; actionDate: Date; recordedByName: string }[];
}) {
  const kindLabel: Record<string, string> = { MEETING: "Meeting", MESSAGE: "Message", EXTRA_CLASS: "Extra class" };
  const flagged = me.perCourse.filter((c: any) => c.level !== "safe");
  return (
    <section className="card border-l-4 !border-l-violet-700" aria-label={tr(lang, "What you should do")}>
      <div className="flex flex-wrap items-center gap-2">
        <h2 dir="auto" className="h-card">{tr(lang, "What you should do")}</h2>
        <LevelBadge level={me.level} />
        <span className="faint text-xs">(sample marks and attendance; clear rules, not AI guesses)</span>
      </div>
      {me.level === "safe" ? (
        <p dir="auto" className="mt-2 text-sm">
          You are in the <b>Safe</b> range: every lecture and lab is at or above 85%, and your marks so far are at or
          above 60% in every course. Keep attending and keep up with quizzes and assignments.
        </p>
      ) : (
        <>
          <p dir="auto" className="mt-2 text-sm">
            {me.level === "at-risk"
              ? "You need support in the course(s) below. This is a prompt to get help early — it is not a prediction about your result."
              : "You are in the Watch range in the course(s) below. A little extra attention now keeps you safe."}
          </p>
          <ul dir="auto" className="mt-2 list-disc space-y-1 px-5 text-sm">
            {me.reasons.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </>
      )}

      <h3 dir="auto" className="mt-4 text-sm h-card">{tr(lang, "Attendance and marks by course")}</h3>
      <p dir="auto" className="faint text-xs">
        Attendance bars show the 80% line. Marks are quizzes/assignments (out of 20) + Mid (out of 30) = out of 50 so
        far; the Terminal (out of 50) is still pending.
      </p>
      <ul dir="auto" className="mt-2 space-y-4">
        {me.perCourse.map((c: any) => (
          <li key={c.courseCode} className="rowline pb-3 last:border-0">
            <p dir="auto" className="text-sm">
              <b>{c.course}</b> <span className="faint">· {c.teacher}</span> <LevelBadge level={c.level} />
            </p>
            {c.lecture && (
              <Bar label={`Lecture attendance ${c.lecture.attended}/${c.lecture.total}`} pctExact={c.lecture.pctExact} level={compLevel(c.lecture.pctExact)} show80Line />
            )}
            {c.lab && (
              <Bar label={`Lab attendance ${c.lab.attended}/${c.lab.total}`} pctExact={c.lab.pctExact} level={compLevel(c.lab.pctExact)} show80Line />
            )}
            {c.marks && (
              <>
                <Bar
                  label={`Marks so far ${c.marks.soFar}/50 (quizzes/assignments ${c.marks.quizzesAssignments}/20 + Mid ${c.marks.mid}/30; Terminal /50 pending)`}
                  pctExact={c.marks.pctExact}
                  level={c.marks.level}
                />
                <p dir="auto" className="mt-1 text-xs">
                  {c.marks.terminalNeeded.alreadyReached
                    ? `Terminal: you already have 50 of the 100 course marks, so 50% overall is reached before the Terminal.`
                    : c.marks.terminalNeeded.possible
                      ? `Terminal: score at least ${c.marks.terminalNeeded.needed} of 50 in the Terminal to reach 50% overall in ${c.courseCode}.`
                      : `Terminal: even full Terminal marks (50/50) cannot reach 50% overall in ${c.courseCode} — please talk to your teacher about your options.`}
                </p>
              </>
            )}
          </li>
        ))}
      </ul>

      <div className="mt-4 grid gap-3 text-sm md:grid-cols-2">
        <div>
          <h3 dir="auto" className="text-sm h-card">{tr(lang, "Who to contact")}</h3>
          <p dir="auto" className="mt-1">
            {flagged.length > 0
              ? `Course teacher(s): ${[...new Set(flagged.map((c: any) => `${c.teacher} (${c.courseCode})`))].join(", ")}.`
              : "Your course teachers, listed above."}
            {advisorName ? ` Your Batch Advisor / Department Faculty is ${advisorName}.` : ""}
          </p>
        </div>
        <div>
          <h3 dir="auto" className="text-sm h-card">{tr(lang, "Pending requests and fees")}</h3>
          {pending.length === 0 ? (
            <p dir="auto" className="mt-1">No pending requests.</p>
          ) : (
            <ul dir="auto" className="mt-1 space-y-1">
              {pending.map((p) => (
                <li key={p.id}>
                  <Link className="link link-action" href="/track">{p.label} #{p.id}</Link> — {p.stage}
                  {p.deadline ? ` · decision deadline ${p.deadline}` : ""}
                </li>
              ))}
            </ul>
          )}
          <p dir="auto" className="mt-1">
            {fee
              ? fee.outstanding > 0
                ? `Fees due: PKR ${fee.outstanding.toLocaleString()} outstanding for ${fee.semester} (due ${fee.dueDate}, status ${fee.status}).`
                : `Fees: nothing due for ${fee.semester} (status ${fee.status}).`
              : "Fees: no fee record on file."}
          </p>
        </div>
      </div>

      {supportActions.length > 0 && (
        <>
          <h3 dir="auto" className="mt-4 text-sm h-card">{tr(lang, "Support recorded for you")}</h3>
          <ul dir="auto" className="mt-1 space-y-1 text-sm">
            {supportActions.map((a) => (
              <li key={a.id} className="rowline py-1">
                <b>{kindLabel[a.kind] || a.kind}</b> · {new Date(a.actionDate).toLocaleDateString()} · {a.recordedByName}: {a.note}
              </li>
            ))}
          </ul>
        </>
      )}
      <p dir="auto" className="mt-3 text-sm">You are warmly invited to use your support case: <Link className="link link-action" href="/support">Your Support — plan, dates and contact person</Link></p>
      <RulesBox />
    </section>
  );
}

export function FacultyEarlyWarning({
  students,
  byCourse,
  department,
}: {
  students: AssessedStudent[];
  byCourse: { courseCode: string; course: string; safe: number; watch: number; "at-risk": number; total: number }[];
  department: string;
}) {
  const flagged = students.filter((s) => s.level !== "safe");
  return (
    <section className="card" aria-label="Students needing support">
      <h2 dir="auto" className="h-card">{`Students needing support — ${department} only`}</h2>
      <p dir="auto" className="faint mt-1 text-xs">
        Clear rules on sample attendance and marks, at-risk first. Fee details are never shown to faculty.
      </p>
      {flagged.length === 0 ? (
        <p dir="auto" className="mt-2 text-sm">No student in your department is at risk or on watch right now.</p>
      ) : (
        <ul dir="auto" className="mt-2 space-y-3 text-sm">
          {flagged.map((s) => (
            <li key={s.userId} className="rowline pb-2 last:border-0">
              <p dir="auto">
                <b>{s.name}</b> ({s.studentId || "—"}) <LevelBadge level={s.level} />
                {s.supportActionCount > 0 ? (
                  <span className="faint"> · support history recorded — see case queue</span>
                ) : (
                  <span className="faint"> · see support case queue</span>
                )}
              </p>
              <ul dir="auto" className="mt-1 list-disc space-y-0.5 px-5">
                {s.reasons.map((r) => (
                  <li key={r}>{r}</li>
                ))}
              </ul>
            </li>
          ))}
        </ul>
      )}

      <h3 dir="auto" className="mt-4 text-sm h-card">Students needing support by course</h3>
      <ul dir="auto" className="mt-2 space-y-2 text-sm">
        {byCourse.map((c) => (
          <li key={c.courseCode}>
            <div className="flex flex-wrap justify-between gap-2 text-xs">
              <span><b>{c.course}</b></span>
              <span>
                Safe {c.safe} · Watch {c.watch} · At risk — needs support {c["at-risk"]} (of {c.total})
              </span>
            </div>
            <div
              className="mt-1 flex h-2 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700"
              role="img"
              aria-label={`${c.course}: safe ${c.safe}, watch ${c.watch}, at risk needs support ${c["at-risk"]}, of ${c.total} students`}
            >
              {c.safe > 0 && <span className="h-full bg-green-600" style={{ width: `${(c.safe / c.total) * 100}%` }} />}
              {c.watch > 0 && <span className="h-full bg-amber-500" style={{ width: `${(c.watch / c.total) * 100}%` }} />}
              {c["at-risk"] > 0 && <span className="h-full bg-red-500" style={{ width: `${(c["at-risk"] / c.total) * 100}%` }} />}
            </div>
          </li>
        ))}
      </ul>

      <p dir="auto" className="mt-4 text-sm">Support is now handled as cases with an assigned owner, a plan and follow-ups. <Link className="link link-action" href="/support">Open the student support case queue</Link></p>
      <RulesBox />
    </section>
  );
}
