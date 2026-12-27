import type { Metadata } from "next";

export const metadata: Metadata = { title: "Home & Analytics" };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { computeAnalytics, generateInsight } from "@/lib/analytics";
import { PageHeader, STATUS_LABEL, EmptyState, ActionCard } from "../ui";
import PrintButton from "./PrintButton";
import TrendsChart from "./TrendsChart";
import { getLang } from "@/lib/lang";
// @ts-ignore - plain JS module with unit tests
import { tr } from "@/lib/i18n.mjs";
import { UNIVERSITY_CAMPUS } from "@/lib/branding.mjs";
import Link from "next/link";
// @ts-ignore - plain JS module with unit tests
import { LEVEL_LABEL } from "@/lib/early-warning.mjs";

const pkr = (n: number) => `PKR ${n.toLocaleString("en-US")}`;
const fmtDate = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })
    : "—";

export default async function Analytics() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "ADMIN") redirect("/dashboard");

  const lang = await getLang();
  const a = await computeAnalytics();
  const insight = await generateInsight(a);
  const n = a.insightNumbers;
  const dataAsOf = new Date(a.dataAsOf).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Asia/Karachi",
  });

  const stats: [string, string][] = [
    [String(a.totals.pending), `Pending applications (${a.pending.awaitingFaculty} faculty stage, ${a.pending.awaitingFinalApproval} final stage)`],
    [String(a.pending.deadlineBreachCount), `Deadline breaches (${a.pending.dueWithin48HoursCount} more due within 48 hours)`],
    [String(a.attendance.atRiskCount), `Students with a lecture/lab below ${a.attendance.thresholdPct}% (of ${a.attendance.studentsTracked} tracked)`],
    [`${a.fees.collectionRatePct}%`, `Fee collected — ${pkr(a.fees.totalPaid)} of ${pkr(a.fees.totalDue)}`],
    [`${a.turnaround.finalDecision.avgHours} h`, `Average final-decision turnaround (${a.turnaround.finalDecision.sampleSize} decided cases)`],
    [`${a.earlyWarning.counts["at-risk"]} / ${a.earlyWarning.counts.watch} / ${a.earlyWarning.counts.safe}`, `Students at risk — needs support / watch / safe (clear rules, sample marks)`],
  ];

  const maxVal = Math.max(1, ...a.workload.history.map((h) => h.applications), ...a.workload.forecastNext4Weeks);
  const barW = 32;
  const chartW = Math.max(320, (a.workload.history.length + a.workload.forecast.length) * barW + 20);
  const periodColour: Record<string, string> = {
    Admission: "#0e7c86",
    Registration: "#7c3aed",
    Exam: "#b4232e",
    Regular: "#14919b",
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Home & Analytics"
          intro="What needs your action, the workload forecast, and campus figures in one place."
        />
        <div className="print:hidden">
          <PrintButton />
        </div>
      </div>
      <ActionCard
        items={[
          ...(a.pending.awaitingFinalApproval ? [`${a.pending.awaitingFinalApproval} application(s) are waiting for your final approval.`] : []),
          ...(a.actionCards.stuckCount ? [`${a.actionCards.stuckCount} request(s) are stuck or past their deadline.`] : []),
          ...(a.earlyWarning.counts["at-risk"] ? [`${a.earlyWarning.counts["at-risk"]} student(s) need support — check their cases have an owner.`] : []),
        ]}
        buttonHref="/applications"
        buttonLabel="Open Applications"
        emptyText="Nothing needs your action right now."
      />
      <p className="faint text-xs" role="status">
        Data as of {dataAsOf} (PKT) · {a.totals.applications} applications · {a.totals.documentsIssued} documents issued · {a.totals.bookings} confirmed bookings.
      </p>
      <section className="card" aria-label="Workload forecast summary">
        <h2 className="h-card">Workload forecast <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">Simulated</span></h2>
        <p className="muted mt-1 text-sm">Based on simulated weekly history, not real past applications.</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          <li><b>Busy period:</b> {a.workload.overcrowding.predictedPeakWeek} — about {a.workload.overcrowding.predictedPeakApplications} applications expected ({a.workload.overcrowding.predictedPeakDemandLevel}).</li>
          <li><b>Overcrowding risk:</b> {a.workload.overcrowding.risk} — the peak is {a.workload.overcrowding.peakPctAboveHistoryAverage}% above the simulated average of {a.workload.overcrowding.historyAverage} per week.</li>
          <li><b>Recommended schedule:</b> {a.workload.overcrowding.recommendations[1]}</li>
        </ul>
      </section>

      <section className="card" aria-label="Request trends">
        <h2 className="h-card flex flex-wrap items-center gap-2">
          Request trends by week
          <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">Simulated</span>
        </h2>
        <p className="muted mt-1 text-sm">
          Demo-record requests and the simulated-history forecast — two panels, each with its own honest axis, never joined into one line.
        </p>
        <div className="mt-3">
          <TrendsChart trends={a.trends} lang={lang} />
        </div>
        <p className="faint mt-2 text-xs" dir="auto">
          {tr(lang, "Simulated sample data. Application counts are demo records; the forecast is fitted to simulated history.")}
        </p>
      </section>

      {/* Stage 4 action cards at the top, each linking to its records */}
      <section aria-label="Action cards" className="grid gap-3 md:grid-cols-3">
        <div className="card">
          <h2 className="h-card">Stuck requests ({a.actionCards.stuckCount})</h2>
          <p className="faint mt-1 text-xs">Pending over 3 days or past their deadline, oldest first.</p>
          {a.actionCards.stuckRequests.length === 0 ? <p className="mt-2 text-sm">Nothing is stuck.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {a.actionCards.stuckRequests.map((p) => (
                <li key={p.id}><Link className="link link-action" href={`/applications/${p.id}`}>#{p.id} {p.typeLabel}</Link> — {p.applicant}, {p.ageDays} days old{p.deadlineBreached ? ", deadline breached" : ""}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="h-card">Near deadlines ({a.actionCards.nearDeadlineCount})</h2>
          <p className="faint mt-1 text-xs">Deadline breached or due within 48 hours.</p>
          {a.actionCards.nearDeadlines.length === 0 ? <p className="mt-2 text-sm">No deadlines are near.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {a.actionCards.nearDeadlines.map((p) => (
                <li key={p.id}><Link className="link link-action" href={`/applications/${p.id}`}>#{p.id} {p.typeLabel}</Link> — {p.applicant}, deadline {fmtDate(p.deadline)}{p.deadlineBreached ? " (breached)" : ""}</li>
              ))}
            </ul>
          )}
        </div>
        <div className="card">
          <h2 className="h-card">Overdue fees ({a.actionCards.overdueFeeCount})</h2>
          <p className="faint mt-1 text-xs">Overdue fee records; follow up via the Accounts clearance queue.</p>
          {a.actionCards.overdueFees.length === 0 ? <p className="mt-2 text-sm">No overdue fees.</p> : (
            <ul className="mt-2 space-y-1 text-sm">
              {a.actionCards.overdueFees.map((f) => (
                <li key={f.id}><Link className="link link-action" href="/clearance">{f.name}{f.studentId ? ` (${f.studentId})` : ""}</Link> — {pkr(f.outstanding)} outstanding, due {f.dueDate}</li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Stage 4 early warning: clear rules, exact reasons */}
      <section className="card" aria-label="Early warning">
        <h2 className="h-card">Early warning — students who need support</h2>
        <p className="muted mt-1 text-sm">{a.earlyWarning.sampleDataNote} Safe {a.earlyWarning.counts.safe} · Watch {a.earlyWarning.counts.watch} · At risk — needs support {a.earlyWarning.counts["at-risk"]} (of {a.earlyWarning.counts.total} students).</p>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm">
          {a.earlyWarning.rules.map((r: string) => <li key={r}>{r}</li>)}
        </ul>
        <div className="mt-3 grid gap-5 lg:grid-cols-2">
          <div>
            <h3 className="text-sm font-semibold">Safe / watch / at-risk by department</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {Object.entries(a.earlyWarning.byDepartment).map(([dept, c]: [string, any]) => (
                <li key={dept}>
                  <div className="flex flex-wrap justify-between gap-2 text-xs"><span><b>{dept}</b></span><span>Safe {c.safe} · Watch {c.watch} · At risk — needs support {c["at-risk"]} (of {c.total})</span></div>
                  <div className="mt-1 flex h-2 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700" role="img" aria-label={`${dept}: safe ${c.safe}, watch ${c.watch}, at risk needs support ${c["at-risk"]}, of ${c.total}`}>
                    {c.safe > 0 && <span className="h-full bg-violet-600" style={{ width: `${(c.safe / c.total) * 100}%` }} />}
                    {c.watch > 0 && <span className="h-full bg-amber-500" style={{ width: `${(c.watch / c.total) * 100}%` }} />}
                    {c["at-risk"] > 0 && <span className="h-full bg-red-500" style={{ width: `${(c["at-risk"] / c.total) * 100}%` }} />}
                  </div>
                </li>
              ))}
            </ul>
            <h3 className="mt-4 text-sm font-semibold">Safe / watch / at-risk by course</h3>
            <ul className="mt-2 space-y-2 text-sm">
              {a.earlyWarning.byCourse.map((c: any) => (
                <li key={c.courseCode}>
                  <div className="flex flex-wrap justify-between gap-2 text-xs"><span><b>{c.course}</b></span><span>Safe {c.safe} · Watch {c.watch} · At risk — needs support {c["at-risk"]} (of {c.total})</span></div>
                  <div className="mt-1 flex h-2 w-full overflow-hidden rounded bg-slate-200 dark:bg-slate-700" role="img" aria-label={`${c.course}: safe ${c.safe}, watch ${c.watch}, at risk needs support ${c["at-risk"]}, of ${c.total}`}>
                    {c.safe > 0 && <span className="h-full bg-violet-600" style={{ width: `${(c.safe / c.total) * 100}%` }} />}
                    {c.watch > 0 && <span className="h-full bg-amber-500" style={{ width: `${(c.watch / c.total) * 100}%` }} />}
                    {c["at-risk"] > 0 && <span className="h-full bg-red-500" style={{ width: `${(c["at-risk"] / c.total) * 100}%` }} />}
                  </div>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h3 className="text-sm font-semibold">Flagged students with the exact reason</h3>
            <ul className="mt-2 space-y-3 text-sm">
              {a.earlyWarning.students.filter((st: any) => st.level !== "safe").map((st: any) => (
                <li key={st.userId} className="rowline pb-2 last:border-0">
                  <p><b>{st.name}</b> ({st.studentId || "—"}, {st.department}) — {(LEVEL_LABEL as Record<string,string>)[st.level]}{st.supportActionCount > 0 ? ` · ${st.supportActionCount} support action(s) recorded` : " · see support case queue"}</p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-5">{st.reasons.map((r: string) => <li key={r}>{r}</li>)}</ul>
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm"><a className="link link-action" href="/support">Open the student support case queue</a> — assign owners, check overdue follow-ups and cases with no contact in over 3 days. You see case status and dates only.</p>
            <h3 className="mt-4 text-sm font-semibold">Support case queue — at risk, check case owner and contact ({a.earlyWarning.atRiskNoSupport.length})</h3>
            {a.earlyWarning.atRiskNoSupport.length === 0 ? <p className="mt-1 text-sm">Every at-risk student has a support case in the queue.</p> : (
              <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
                {a.earlyWarning.atRiskNoSupport.map((st: any) => <li key={st.userId}>{st.name} ({st.studentId || "—"}, {st.department}) — needs support — assign or check their support case in the queue.</li>)}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Top bottleneck + suggested action FIRST, above charts and insight */}
      <section className="card" aria-label="Top bottleneck">
        <h2 className="h-card">Top bottleneck: {a.topBottleneck.label}</h2>
        <p className="mt-2 text-sm leading-relaxed">{a.topBottleneck.detail}</p>
        <p className="mt-2 text-sm leading-relaxed">
          <b>Suggested action:</b> {a.topBottleneck.suggestedAction}
        </p>
      </section>

      {/* AI / deterministic insight — exactly 3 bullets, numbers only from insightNumbers */}
      <section className="card" aria-label="Management insight">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="h-card">Management insight</h2>
          <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">
            {insight.label}
          </span>
        </div>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {insight.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <p className="faint mt-2 text-xs">
          {insight.mode === "offline"
            ? "Written automatically from the figures above; every number is taken from the records."
            : "Gemini wrote this from the figures above only; checked so no number is invented."}
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map(([value, label]) => (
          <div key={label} className="stat">
            <p className="h-page">{value}</p>
            <p className="faint text-xs">{label}</p>
          </div>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card" aria-label="Applications by status and type">
          <h2 className="h-card mb-2">Applications by status</h2>
          <ul className="space-y-1 text-sm">
            {a.applications.byStatus.map((row) => (
              <li key={row.status} className="rowline flex justify-between py-1">
                <span>{STATUS_LABEL[row.status] || row.status}</span>
                <span>
                  <b>{row.count}</b> <span className="faint">({row.pctOfTotal}%)</span>
                </span>
              </li>
            ))}
          </ul>
          <p className="muted mt-2 text-sm">
            {a.totals.approved} approved and {a.totals.rejected} rejected of {a.totals.applications} total — approval
            rate {a.totals.approvalRatePctOfDecided}% of {a.totals.decided} decided cases.
          </p>
          <h2 className="h-card mb-2 mt-4">Applications by type</h2>
          <div className="table-scroll overflow-x-auto" tabIndex={0}>
            <table className="tbl min-w-[420px]">
              <thead>
                <tr><th>Type</th><th>Total</th><th>Pending</th><th>Approved</th><th>Rejected</th></tr>
              </thead>
              <tbody>
                {a.applications.byType.map((row) => (
                  <tr key={row.type}>
                    <td>{row.label}</td>
                    <td><b>{row.count}</b></td>
                    <td>{row.pending}</td>
                    <td>{row.approved}</td>
                    <td>{row.rejected}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card" aria-label="Approval turnaround and pending aging">
          <h2 className="h-card mb-2">Approval turnaround</h2>
          <p className="faint text-xs">{a.turnaround.note}</p>
          <ul className="mt-2 space-y-1 text-sm">
            {(
              [
                ["First response (submission → first approval step)", a.turnaround.firstResponse],
                ["Faculty stage (submission → faculty decision)", a.turnaround.facultyStage],
                ["Admin stage (previous step → final decision)", a.turnaround.adminStage],
                ["Final decision (submission → approved/rejected)", a.turnaround.finalDecision],
              ] as const
            ).map(([label, s]) => (
              <li key={label} className="rowline flex flex-wrap justify-between gap-2 py-1">
                <span>{label}</span>
                <span>
                  avg <b>{s.avgHours} h</b> · median {s.medianHours} h · range {s.minHours}–{s.maxHours} h · n={s.sampleSize}
                </span>
              </li>
            ))}
          </ul>

          <h2 className="h-card mb-2 mt-4">Pending aging &amp; deadlines</h2>
          <ul className="space-y-1 text-sm">
            {a.pending.agingBuckets.map((b) => (
              <li key={b.label} className="rowline flex justify-between py-1">
                <span>Pending {b.label}</span>
                <b>{b.count}</b>
              </li>
            ))}
            <li className="rowline flex justify-between py-1">
              <span>Older than 3 days</span>
              <b>{a.pending.olderThan3Days}</b>
            </li>
            <li className="rowline flex justify-between py-1">
              <span>Deadline breached</span>
              <b>{a.pending.deadlineBreachCount}</b>
            </li>
            <li className="rowline flex justify-between py-1">
              <span>Due within 48 hours</span>
              <b>{a.pending.dueWithin48HoursCount}</b>
            </li>
          </ul>
          {a.pending.oldest.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold">Oldest pending first</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {a.pending.oldest.map((p) => (
                  <li key={p.id} className="rowline flex flex-wrap justify-between gap-2 py-1">
                    <span>
                      #{p.id} {p.typeLabel} — {p.applicant} ({STATUS_LABEL[p.status] || p.status})
                    </span>
                    <span>
                      {p.ageDays} days old · deadline {fmtDate(p.deadline)}
                      {p.deadlineBreached && (
                        <span className="badge ml-2 bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200">
                          BREACHED
                        </span>
                      )}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="card" aria-label="Attendance risk">
          <h2 className="h-card mb-2">
            Attendance risk — any lecture/lab below {a.attendance.thresholdPct}%
          </h2>
          <p className="muted text-sm">
            Overall average {a.attendance.averagePct}% · {a.attendance.atRiskCount} with a component below {a.attendance.thresholdPct}% ·{" "}
            {a.attendance.courseRiskCount} lecture/lab components below threshold. Sample data.
          </p>
          {a.attendance.atRiskStudents.length === 0 ? (
            <div className="mt-2"><EmptyState title="No students below the threshold">No student currently has a lecture or lab below the attendance threshold. Students who fall below it will be listed here with the reason.</EmptyState></div>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              {a.attendance.atRiskStudents.map((s) => (
                <li key={s.userId} className="rowline flex flex-wrap justify-between gap-2 py-1">
                  <span>
                    {s.name}
                    {s.studentId ? ` (${s.studentId})` : ""}
                    {"reason" in s && s.reason ? <span className="muted block text-xs">{String(s.reason)}</span> : null}
                  </span>
                  <span>
                    {s.pct}% overall average ({s.attended}/{s.total}){" "}
                    <span className="badge bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200">AT RISK</span>
                  </span>
                </li>
              ))}
            </ul>
          )}
          {a.attendance.courseRisk.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold">Course-level risk &amp; recovery</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {a.attendance.courseRisk.map((r) => (
                  <li key={`${r.userId}-${r.course}-${r.kind}`} className="rowline py-1">
                    {r.name} — {r.course} {r.kind}: {r.pct}% ({r.attended}/{r.total}); must attend the next{" "}
                    {r.classesNeededToReachThreshold} class{r.classesNeededToReachThreshold === 1 ? "" : "es"} in a
                    row to reach {a.attendance.thresholdPct}%.
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section className="card" aria-label="Fees">
          <h2 className="h-card mb-2">Fees</h2>
          <ul className="space-y-1 text-sm">
            <li className="rowline flex justify-between py-1"><span>Total due</span><b>{pkr(a.fees.totalDue)}</b></li>
            <li className="rowline flex justify-between py-1"><span>Total paid</span><b>{pkr(a.fees.totalPaid)}</b></li>
            <li className="rowline flex justify-between py-1"><span>Outstanding</span><b>{pkr(a.fees.outstanding)}</b></li>
            <li className="rowline flex justify-between py-1"><span>Collection rate</span><b>{a.fees.collectionRatePct}%</b></li>
            <li className="rowline flex justify-between py-1">
              <span>Overdue records</span>
              <b>{a.fees.overdueCount} ({pkr(a.fees.overdueAmount)})</b>
            </li>
            <li className="rowline flex justify-between py-1"><span>Records with a balance</span><b>{a.fees.unpaidCount} of {a.fees.records}</b></li>
          </ul>
          {a.fees.overdue.length > 0 && (
            <>
              <h3 className="mt-3 text-sm font-semibold">Overdue — follow up first</h3>
              <ul className="mt-1 space-y-1 text-sm">
                {a.fees.overdue.map((f) => (
                  <li key={f.id} className="rowline flex flex-wrap justify-between gap-2 py-1">
                    <span>
                      {f.name}
                      {f.studentId ? ` (${f.studentId})` : ""} — {f.semester}, due {f.dueDate}
                    </span>
                    <b>{pkr(f.outstanding)} outstanding</b>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section className="card" aria-label="Booking utilisation">
        <h2 className="h-card mb-2">Room, lab &amp; equipment utilisation</h2>
        <p className="muted text-sm">
          {a.bookingUtilisation.totalBookings} confirmed bookings totalling {a.bookingUtilisation.totalBookedHours}{" "}
          booked hours
          {a.bookingUtilisation.windowStart
            ? ` between ${a.bookingUtilisation.windowStart} and ${a.bookingUtilisation.windowEnd} (${a.bookingUtilisation.windowWeekdays} weekdays, ${a.bookingUtilisation.bookableHoursPerDay} bookable hours per day, ${a.bookingUtilisation.capacityHoursPerResource} capacity hours per resource)`
            : ""}
          . Utilisation is booked hours as a share of that capacity.
        </p>
        <div className="table-scroll mt-3 overflow-x-auto" tabIndex={0}>
          <table className="tbl min-w-[560px]">
            <thead>
              <tr><th>Resource</th><th>Type</th><th>Bookings</th><th>Booked hours</th><th>Utilisation</th><th aria-label="Utilisation bar" /></tr>
            </thead>
            <tbody>
              {a.bookingUtilisation.resources.map((r) => (
                <tr key={r.resource}>
                  <td className="font-medium">{r.resource}</td>
                  <td>{r.resourceType}</td>
                  <td>{r.bookingCount}</td>
                  <td>{r.bookedHours}</td>
                  <td><b>{r.utilisationPct}%</b></td>
                  <td className="min-w-[120px]">
                    <span className="block h-2 rounded-full bg-slate-200 dark:bg-slate-700" aria-hidden="true">
                      <span
                        className="block h-2 rounded-full bg-violet-600 dark:bg-violet-400"
                        style={{ width: `${Math.min(100, r.utilisationPct)}%` }}
                      />
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {a.bookingUtilisation.byType.map((t) => (
            <li key={t.resourceType} className="rowline flex flex-wrap justify-between gap-2 py-1">
              <span>{t.resourceType} ({t.resourceCount} resources)</span>
              <span>{t.bookingCount} bookings · {t.bookedHours} booked hours · <b>{t.utilisationPct}%</b> utilised</span>
            </li>
          ))}
        </ul>
        {a.bookingUtilisation.suggestions.length > 0 && (
          <>
            <h3 className="mt-3 text-sm font-semibold">Optimisation suggestions</h3>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
              {a.bookingUtilisation.suggestions.map((s) => (
                <li key={s}>{s}</li>
              ))}
            </ul>
          </>
        )}
        {a.timetableRoomLoad.length > 0 && (
          <>
            <h3 className="mt-3 text-sm font-semibold">Timetable room load (scheduled teaching)</h3>
            <ul className="mt-1 space-y-1 text-sm">
              {a.timetableRoomLoad.map((r) => (
                <li key={r.room} className="rowline flex justify-between py-1">
                  <span>{r.room}</span>
                  <span>{r.scheduledHoursPerWeek} h/week · {r.utilisationPct}% of the teaching week</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <section className="card" aria-label="Workload forecast">
        <h2 className="h-card mb-2">Workload forecast — next {a.workload.forecastWeeks} weeks (simulated)</h2>
        <p className="muted text-sm">
          {a.workload.historyNote} Linear regression on {a.workload.historyWeeks} weeks (avg {a.workload.historyAverage}/week,
          peak {a.workload.historyPeak}, trend {a.workload.slopePerWeek}/week). {a.workload.r2PlainWords}
        </p>
        <div className="mt-3 overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} 190`}
            className="chart w-full"
            style={{ minWidth: Math.min(chartW, 720) }}
            role="img"
            aria-label={`Weekly applications simulated history and forecast. Simulated history: ${a.workload.history.map((h) => `${h.weekLabel} ${h.period} ${h.applications}`).join(", ")}. Forecast: ${a.workload.forecast.map((f) => `${f.label} ${f.applications}`).join(", ")}.`}
          >
            {a.workload.history.map((h, i) => (
              <g key={h.weekIndex}>
                <rect x={10 + i * barW} y={150 - (h.applications / maxVal) * 130} width="24" height={(h.applications / maxVal) * 130} fill={periodColour[h.period] || "#14919b"} />
                <text x={22 + i * barW} y={142 - (h.applications / maxVal) * 130} fontSize="9" textAnchor="middle">{h.applications}</text>
                <text x={22 + i * barW} y="165" fontSize="9" textAnchor="middle">{h.weekIndex}</text>
                <text x={22 + i * barW} y="178" fontSize="8" textAnchor="middle">{h.period.slice(0, 4)}</text>
              </g>
            ))}
            {a.workload.forecast.map((f, i) => (
              <g key={f.weekOffset}>
                <rect x={10 + (a.workload.history.length + i) * barW} y={150 - (f.applications / maxVal) * 130} width="24" height={(f.applications / maxVal) * 130} fill="#f59e0b" />
                <text x={22 + (a.workload.history.length + i) * barW} y={142 - (f.applications / maxVal) * 130} fontSize="9" textAnchor="middle">{f.applications}</text>
                <text x={22 + (a.workload.history.length + i) * barW} y="165" fontSize="9" textAnchor="middle">F{f.weekOffset}</text>
                <text x={22 + (a.workload.history.length + i) * barW} y="178" fontSize="8" textAnchor="middle">fcst</text>
              </g>
            ))}
          </svg>
        </div>
        <p className="faint text-xs">
          Simulated history by period; amber = forecast (F1–F{a.workload.forecastWeeks}). Averages:{" "}
          {a.workload.periodAverages.map((p) => `${p.period} ${p.avgApplications}/week`).join(" · ")}.
        </p>
        <div className="table-scroll mt-3 overflow-x-auto" tabIndex={0}>
          <table className="tbl min-w-[480px]">
            <thead>
              <tr><th>Forecast week</th><th>Predicted applications</th><th>Period (simulated cycle)</th><th>Why this forecast</th></tr>
            </thead>
            <tbody>
              {a.workload.forecast.map((f) => (
                <tr key={f.weekOffset}>
                  <td>{f.label}</td>
                  <td><b>{f.applications}</b></td>
                  <td>
                    {f.period} period{f.nearestPeriodAvg !== null ? ` (simulated ${f.period} average ${f.nearestPeriodAvg}/week)` : ""}
                  </td>
                  <td>{f.explanation}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <details className="mt-3">
          <summary className="link link-action text-sm font-medium">Details — forecast accuracy (MAE, RMSE and R²)</summary>
          <p className="muted mt-2 text-sm">
            Checked on the last {a.workload.backtest.holdoutWeeks} simulated weeks, after training on the first{" "}
            {a.workload.backtest.trainWeeks}: straight-line MAE {a.workload.backtest.straightLine.mae} / RMSE{" "}
            {a.workload.backtest.straightLine.rmse}; period-aware MAE {a.workload.backtest.periodAware.mae} / RMSE{" "}
            {a.workload.backtest.periodAware.rmse}; R² {a.workload.r2}. {a.workload.backtest.decision}{" "}
            {a.workload.periodAssumption}
          </p>
        </details>
        <h3 className="mt-4 text-sm font-semibold">
          Overcrowding prediction — risk: {a.workload.overcrowding.risk}
        </h3>
        <p className="muted mt-1 text-sm">
          Peak {a.workload.overcrowding.predictedPeakApplications} in {a.workload.overcrowding.predictedPeakWeek} (
          {a.workload.overcrowding.peakPctAboveHistoryAverage}% above the {a.workload.overcrowding.historyAverage}/week
          simulated average; ~{a.workload.overcrowding.peakApplicationsPerWorkingDay}/working day vs balanced{" "}
          {a.workload.overcrowding.balancedApplicationsPerWorkingDay}). Quietest: {a.workload.overcrowding.predictedLowWeek} (
          {a.workload.overcrowding.predictedLowApplications}).
        </p>
        <h3 className="mt-3 text-sm font-semibold">Balanced schedule recommendations</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {a.workload.overcrowding.recommendations.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
      </section>

      {/* Printable performance report */}
      <section className="card print:break-before-page" aria-label="Performance report" id="performance-report">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="h-card">Performance report</h2>
            <p className="faint text-xs">
              {UNIVERSITY_CAMPUS} — CAMPUSOS Admin Office · Data as of {dataAsOf} (PKT)
            </p>
          </div>
          <div className="print:hidden">
            <PrintButton />
          </div>
        </div>
        <div className="table-scroll mt-3 overflow-x-auto" tabIndex={0}>
          <table className="tbl min-w-[480px]">
            <thead>
              <tr><th>Indicator</th><th>Value</th><th>Detail</th></tr>
            </thead>
            <tbody>
              <tr><td>Applications</td><td><b>{n.totalApplications}</b></td><td>{n.approvedApplications} approved · {n.rejectedApplications} rejected · {n.pendingApplications} pending · approval rate {n.approvalRatePctOfDecided}% of decided</td></tr>
              <tr><td>Pending pressure</td><td><b>{n.pendingOlderThan3Days}</b> older than 3 days</td><td>{n.deadlineBreaches} deadline breaches · {n.dueWithin48Hours} due within 48 hours</td></tr>
              <tr><td>Turnaround</td><td><b>{n.avgFinalDecisionHours} h</b> average</td><td>Median {n.medianFinalDecisionHours} h across {n.decidedSampleSize} decided cases</td></tr>
              <tr><td>Attendance</td><td><b>{n.averageAttendancePct}%</b> overall average</td><td>{n.atRiskStudents} of {n.studentsTracked} students with a lecture/lab below {n.attendanceThresholdPct}% · {n.courseRiskRecords} components below threshold</td></tr>
              <tr><td>Fees</td><td><b>{n.feeCollectionRatePct}%</b> collected</td><td>{pkr(n.feeOutstandingPkr)} outstanding · {n.feeOverdueRecords} overdue records ({pkr(n.feeOverdueAmountPkr)})</td></tr>
              <tr><td>Bookings</td><td><b>{n.totalBookings}</b> bookings</td><td>{n.totalBookedHours} booked hours · busiest {a.insightLabels.busiestResource} at {n.busiestResourceBookedHours} h ({n.busiestResourceUtilisationPct}%) · least used {a.insightLabels.leastUsedResource} at {n.leastUsedResourceBookedHours} h</td></tr>
              <tr><td>Workload forecast</td><td><b>{n.forecastPeakApplications}</b> peak</td><td>{a.insightLabels.forecastPeakWeek} ({a.insightLabels.forecastPeakDemandLevel}) · {n.peakPctAboveHistoryAverage}% above the {n.historyAverageWeeklyApplications}/week simulated-history average · see forecast Details for MAE, RMSE and R²</td></tr>
              <tr><td>Documents issued</td><td><b>{n.documentsIssued}</b></td><td>Digitally verifiable documents on record</td></tr>
            </tbody>
          </table>
        </div>
        <h3 className="mt-4 text-sm font-semibold">Insight ({insight.label})</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm leading-relaxed">
          {insight.bullets.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
        <h3 className="mt-4 text-sm font-semibold">Recommended actions</h3>
        <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">
          {a.workload.overcrowding.recommendations.map((r) => (
            <li key={r}>{r}</li>
          ))}
          {a.bookingUtilisation.suggestions.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
        <p className="faint mt-3 text-xs">
          Method: {a.workload.method}. Attendance threshold {a.attendance.thresholdPct}%. All figures computed live
          from portal records at the time shown.
        </p>
      </section>
    </div>
  );
}
