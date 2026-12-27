import type { Metadata } from "next";

export const metadata: Metadata = { title: "Dashboard" };

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { forecastNext } from "@/lib/forecast";
import { StatusBadge, TYPE_LABEL, typeLabel, ROLE_LABEL, PageHeader, EmptyState, ActionCard } from "../ui";
import { getLang } from "@/lib/lang";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import { CLEARANCE_PENDING, OFFICE_LABEL, officeForRole } from "@/lib/clearance";
import { studentAlerts } from "@/lib/student-alerts";
import StudentAlerts from "../components/StudentAlerts";
import { attendanceSummary } from "@/lib/student-record";
import { assessedStudents, summariseAssessments } from "@/lib/early-warning-server";
import { StudentWhatToDo, FacultyEarlyWarning } from "./EarlyWarning";
import { trackForStudent } from "@/lib/track-server";

function AttendanceBar({ label, comp, lang = "en" }: { label: string; comp: { attended: number; total: number; pct: number; pctExact: number; belowThreshold: boolean; classesNeeded: number }; lang?: string }) {
  return (
    <div className="mt-1">
      <div className="flex flex-wrap justify-between gap-2 text-xs">
        <span>{label}: <b>{comp.pctExact}%</b> ({comp.attended}/{comp.total}){comp.belowThreshold ? <span className="badge ml-2 bg-red-100 text-red-800 dark:bg-red-500/20 dark:text-red-200">{tr(lang, "BELOW 80%")}</span> : null}</span>
        {comp.belowThreshold && <span>Attend the next {comp.classesNeeded} in a row to reach 80%</span>}
      </div>
      <div className="mt-1 h-2.5 w-full overflow-hidden rounded-full bg-[var(--border)]" role="img" aria-label={`${label} attendance ${comp.pctExact} percent${comp.belowThreshold ? ", below 80 percent" : ""}`}>
        <div className={comp.belowThreshold ? "h-full bg-red-500" : "h-full bg-green-600"} style={{ width: `${Math.min(100, comp.pctExact)}%` }} />
      </div>
    </div>
  );
}

function AppRow({ a, showApplicant, lang = "en" }: { a: any; showApplicant?: boolean; lang?: string }) {
  return (
    <li className="flex flex-col items-start justify-between gap-2 rowline py-2 last:border-0 sm:flex-row sm:items-center sm:gap-3">
      <span className="min-w-0 break-words">
        <Link className="link link-action" href={`/applications/${a.id}`}>
          {typeLabel(lang, a.type)} {tr(lang, "application")} #{a.id}
        </Link>
        {showApplicant && <span className="block truncate text-xs faint">{a.applicant.name} · {a.applicant.studentId || a.applicant.email}</span>}
        {a.deadline && <span className="block text-xs faint">Decision deadline: {new Date(a.deadline).toLocaleDateString()}</span>}
      </span>
      <StatusBadge status={a.status} lang={lang} />
    </li>
  );
}

function NoticesCard({ notices, lang = "en" }: { notices: any[]; lang?: string }) {
  return (
    <div className="card">
      <h2 dir="auto" className="mb-3 h-card">{tr(lang, "Latest notices")}</h2>
      {notices.length === 0 ? <EmptyState title={tr(lang, "No notices yet")}>{tr(lang, "When the Admin Office publishes a notice, it will appear here. You can also check the Notices page.")}</EmptyState> : (
        <ul dir="auto" className="space-y-3 text-sm">
          {notices.map((n) => (
            <li key={n.id}>
              <span className="font-medium">{n.title}</span>
              <p dir="auto" className="muted">{n.aiSummary || n.body}</p>
            </li>
          ))}
        </ul>
      )}
      <Link className="link link-action mt-3 text-sm" href="/notices">{tr(lang, "Notices & Timetable")} →</Link>
    </div>
  );
}

export default async function Dashboard() {
  const lang = await getLang();
  const t = (en: string) => tr(lang, en);
  const user = await getSessionUser();
  if (!user) redirect("/");
  // Each role's home is the first item in its menu.
  if (officeForRole(user.role)) redirect("/clearance");
  if (user.role === "COUNSELLOR") redirect("/support");
  if (user.role === "ADMIN") redirect("/analytics");
  const notices = await prisma.notice.findMany({ orderBy: { createdAt: "desc" }, take: 3 });
  const heading = (
    <PageHeader
      title={`Welcome, ${user.name}`}
      crumb={["Dashboard"]}
      intro={`${ROLE_LABEL[user.role]} · ${user.department}${user.studentId ? ` · ${user.studentId}` : ""}`}
    />
  );

  if (user.role === "STUDENT") {
    const mine = await prisma.application.findMany({ where: { applicantId: user.id }, include: { applicant: true, steps: true, clearanceSteps: true }, orderBy: { createdAt: "desc" }, take: 8 });
    const pending = mine.filter((a) => ["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(a.status)).length;
    const approved = mine.filter((a) => a.status === "APPROVED").length;
    const nextDeadline = mine.filter((a) => a.deadline && a.status !== "APPROVED" && a.status !== "REJECTED").sort((x, y) => +new Date(x.deadline!) - +new Date(y.deadline!))[0];
    const att = await attendanceSummary(user.id);
    const attPct = att.pct;
    const fee = await prisma.feeRecord.findFirst({ where: { userId: user.id }, orderBy: { id: "desc" } });
    const [me] = await assessedStudents({ id: user.id });
    const supportActions = await prisma.supportAction.findMany({ where: { studentId: user.id }, orderBy: { actionDate: "desc" }, include: { recordedBy: { select: { name: true } } } });
    const advisor = await prisma.user.findFirst({ where: { role: "FACULTY", department: user.department }, select: { name: true } });
    const tracked = await trackForStudent(user, lang);
    const pendingTracked = tracked.filter((tk: any) => tk.status !== "APPROVED" && tk.status !== "REJECTED").map((tk: any) => ({ id: tk.id, label: typeLabel(lang, tk.type), stage: tk.stage, deadline: tk.deadline || null }));
    const firstName = user.name.split(" ")[0];
    return (
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <nav aria-label="Breadcrumb" className="crumb mb-1 flex items-center gap-1.5">
              <span>{t("Home")}</span><span aria-hidden="true">›</span>
              <span aria-current="page" className="font-semibold">{t("Dashboard")}</span>
            </nav>
            <h1 dir="auto" className="h-page">{t("Welcome")}{lang === "ur" ? " " : ", "}<span dir="auto">{firstName}</span></h1>
            <p dir="auto" className="muted mt-1">
              {t(ROLE_LABEL[user.role])} · <span dir="auto">{user.department}{user.studentId ? ` · ${user.studentId}` : ""}.</span> {t("Here is what needs your attention first.")}
            </p>
          </div>
          <div className="flex flex-wrap gap-2" aria-label="Quick actions">
            <Link className="btn" href="/applications?tab=new">{t("New request")}</Link>
            <Link className="btn-secondary" href="/applications?tab=progress">{t("My progress")}</Link>
            <Link className="btn-secondary" href="/assistant">{t("Assistant")}</Link>
            <Link className="btn-secondary" href="/notices?tab=timetable">{t("Timetable")}</Link>
          </div>
        </div>
        <ActionCard lang={lang}
          items={[
            ...att.warnings.map((w) => `${w.course} ${w.kind} attendance is ${w.pctExact}% — attend the next ${w.classesNeeded} in a row to reach 80%.`),
            ...(pending > 0 ? [`${pending} request${pending === 1 ? " is" : "s are"} waiting for a decision — check My progress.`] : []),
            ...(fee && fee.amountDue > fee.amountPaid ? [`PKR ${(fee.amountDue - fee.amountPaid).toLocaleString()} fee is still to pay by ${fee.dueDate}.`] : []),
          ]}
          buttonHref="/applications?tab=progress"
          buttonLabel={t("See my requests")}
          emptyText={t("Nothing needs your action right now. Your attendance, requests and fees are in good order.")}
        />
        {me && (
          <StudentWhatToDo
            me={me}
            pending={pendingTracked}
            fee={fee ? { semester: fee.semester, outstanding: Math.max(0, fee.amountDue - fee.amountPaid), dueDate: fee.dueDate, status: fee.status } : null}
            advisorName={advisor?.name || null}
            lang={lang}
            supportActions={supportActions.map((a) => ({ id: a.id, kind: a.kind, note: a.note, actionDate: a.actionDate, recordedByName: a.recordedBy.name }))}
          />
        )}
        <section aria-label="Key numbers">
          <h2 dir="auto" className="h-card mb-3">{t("Your key numbers")}</h2>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="stat"><p dir="auto" className="h-page">{mine.length}</p><p dir="auto" className="text-sm faint">{t("My Requests")}</p></div>
            <div className="stat"><p dir="auto" className="h-page">{pending}</p><p dir="auto" className="text-sm faint">{t("Awaiting a decision")}</p></div>
            <div className="stat"><p dir="auto" className="h-page">{approved}</p><p dir="auto" className="text-sm faint">{t("Approved")}</p></div>
            <div className="stat"><p dir="auto" className="h-page">{attPct === null ? "—" : `${attPct}%`}</p><p dir="auto" className="text-sm faint">{t("Attendance (overall average)")}</p></div>
          </div>
        </section>
        <StudentAlerts alerts={studentAlerts(mine)} collapsibleOlder lang={lang} />
        {att.warnings.length > 0 && (
          <div dir="auto" className="alert-error" role="alert"><b>{t("Attendance warning")}:</b> <span dir="auto">below 80% in {att.warnings.map((w) => `${w.course} ${w.kind} (${w.pctExact}%; attend the next ${w.classesNeeded} in a row to reach 80%)`).join(", ")} — the 80% rule applies to every lecture and lab, even though your overall average is {attPct}%. Please contact your Batch Advisor / Department Faculty — if the shortfall is medical, apply for medical leave / short-attendance condonation with your medical certificate.</span></div>
        )}
        <div className="card">
          <h2 dir="auto" className="mb-1 h-card">{t("Course-wise attendance")} <span className="faint text-xs">{t("(sample data)")}</span></h2>
          <p dir="auto" className="mb-3 text-sm faint">{t("Overall average")}: <b>{attPct === null ? "—" : `${attPct}%`}</b>. {t("You need at least 80% in every lecture and lab component to earn credit and sit the Terminal exam.")}</p>
          {att.perCourse.length === 0 ? <EmptyState title={t("No attendance records yet")}>{t("Your course-wise attendance will appear here once classes are recorded.")}</EmptyState> : (
            <ul dir="auto" className="grid gap-x-8 gap-y-4 md:grid-cols-2">
              {att.perCourse.map((c) => (
                <li key={c.courseCode} className="rowline pb-3 last:border-0">
                  <p dir="auto" className="text-sm"><b>{c.courseCode} {c.courseName}</b> <span className="faint">· {c.teacher}</span></p>
                  {c.lecture && <AttendanceBar label={t("Lecture")} comp={c.lecture} lang={lang} />}
                  {c.lab && <AttendanceBar label={t("Lab")} comp={c.lab} lang={lang} />}
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card">
            <h2 dir="auto" className="mb-2 h-card">{t("My Requests")}</h2>
            {mine.length === 0 ? <EmptyState title={t("No requests yet")}>{t("You have not submitted any requests. Use New request above to apply for a certificate, clearance, fee installments and more.")}</EmptyState> : <ul dir="auto">{mine.map((a) => <AppRow key={a.id} a={a} lang={lang} />)}</ul>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link className="btn" href="/applications?tab=new">{t("New request")}</Link>
              <Link className="btn-secondary" href="/assistant">{t("Assistant")}</Link>
              <Link className="btn-secondary" href="/notices?tab=timetable">{t("Timetable")}</Link>
            </div>
            {nextDeadline?.deadline && <p dir="auto" className="mt-3 text-xs faint">{t("Next decision deadline")}: {new Date(nextDeadline.deadline).toLocaleDateString()} ({typeLabel(lang, nextDeadline.type)} {t("application")} #{nextDeadline.id}).</p>}
          </div>
          <div className="space-y-5">
            {fee && (
              <div className="card">
                <h2 dir="auto" className="mb-2 h-card">{t("Fee status")} — {fee.semester}</h2>
                <p dir="auto" className="text-sm">{t("Paid")} PKR {fee.amountPaid.toLocaleString()} {t("of")} PKR {fee.amountDue.toLocaleString()} · {t("Status")}: <b>{fee.status}</b> · {t("Due")} {fee.dueDate}</p>
                <div className="progress mt-3" role="img" aria-label={`Fees paid ${fee.amountDue ? Math.round((fee.amountPaid / fee.amountDue) * 100) : 100} percent`}>
                  <span style={{ width: `${fee.amountDue ? Math.min(100, (fee.amountPaid / fee.amountDue) * 100) : 100}%` }} />
                </div>
              </div>
            )}
            <NoticesCard notices={notices} lang={lang} />
          </div>
        </div>
      </div>
    );
  }

  if (user.role === "COUNSELLOR") {
    const myCases = await prisma.supportCase.count({ where: { ownerId: user.id, status: { not: "CLOSED" } } });
    return (
      <div className="space-y-5">{heading}
        <div className="card"><h2 dir="auto" className="h-card">Student support cases assigned to you</h2>
        <p dir="auto" className="mt-2 text-sm">You have <b>{myCases}</b> open case(s). Record each contact, the agreed plan and the next follow-up date. Private counselling notes are visible only to you.</p>
        <p dir="auto" className="mt-3"><Link className="btn" href="/support">Open my support cases</Link></p></div>
        <NoticesCard notices={notices} />
      </div>
    );
  }
  if (user.role === "FACULTY") {
    const queue = await prisma.application.findMany({ where: { status: "SUBMITTED", applicant: { department: user.department } }, include: { applicant: true }, orderBy: { createdAt: "asc" }, take: 10 });
    const decided = await prisma.approvalStep.findMany({ where: { approverId: user.id }, include: { application: { include: { applicant: true } } }, orderBy: { createdAt: "desc" }, take: 5 });
    const myBookings = await prisma.booking.findMany({ where: { userId: user.id, status: "CONFIRMED" }, orderBy: { date: "asc" }, take: 6 });
    // Stage 4: department-only early-warning list, at-risk first.
    // No fee records are loaded for faculty at all.
    const deptStudents = await assessedStudents({ department: user.department });
    const atRisk = deptStudents.filter((x) => x.level === "at-risk");
    const deptSummary = summariseAssessments(deptStudents);
    return (
      <div className="space-y-5">
        {heading}
        <ActionCard lang={lang}
          items={[
            ...(queue.length ? [`${queue.length} application${queue.length === 1 ? " is" : "s are"} waiting for your review, oldest first.`] : []),
            ...(atRisk.length ? [`${atRisk.length} student${atRisk.length === 1 ? "" : "s"} in ${user.department} need${atRisk.length === 1 ? "s" : ""} support — see the chart below.`] : []),
          ]}
          buttonHref="/applications"
          buttonLabel="Open Review Queue"
          emptyText="Nothing needs your action right now. Your review queue is clear."
        />
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="stat"><p dir="auto" className="h-page">{queue.length}</p><p dir="auto" className="text-xs faint">Awaiting your review</p></div>
          <div className="stat"><p dir="auto" className="h-page">{atRisk.length}</p><p dir="auto" className="text-xs faint">Students at risk — needs support (attendance/marks rules)</p></div>
          <div className="stat"><p dir="auto" className="h-page">{myBookings.length}</p><p dir="auto" className="text-xs faint">My room / lab bookings</p></div>
          <div className="stat"><p dir="auto" className="h-page">{decided.length}</p><p dir="auto" className="text-xs faint">Recent decisions by you</p></div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card">
            <h2 dir="auto" className="mb-2 h-card">Requests waiting for me — oldest first (step 1 of 2)</h2>
            <p dir="auto" className="mb-2 text-xs faint">You review new student applications first (Batch Advisor / Department Faculty, step 1). Approved applications then go to the Department Admin / Registrar for the final decision.</p>
            {queue.length === 0 ? <EmptyState title="Review queue is clear">Nothing is waiting for your review. New student applications will appear here.</EmptyState> : <ul dir="auto">{queue.map((a) => <AppRow key={a.id} a={a} showApplicant />)}</ul>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link className="btn" href="/applications">Open review queue</Link>
              <Link className="btn-secondary" href="/timetable?tab=booking">Room Booking</Link>
            </div>
            {decided.length > 0 && (
              <>
                <h3 dir="auto" className="mb-1 mt-5 text-sm h-card">Recently decided by you</h3>
                <ul dir="auto" className="text-sm muted">{decided.map((s) => <li key={s.id}>{TYPE_LABEL[s.application.type] || s.application.type} #{s.applicationId} ({s.application.applicant.name}) — {s.decision}</li>)}</ul>
              </>
            )}
          </div>
          <div className="space-y-5">
            <FacultyEarlyWarning students={deptStudents} byCourse={deptSummary.byCourse} department={user.department} />
            <div className="card">
              <h2 dir="auto" className="mb-2 h-card">My bookings</h2>
              {myBookings.length === 0 ? <EmptyState title="No upcoming bookings" action={<Link href="/timetable?tab=booking">Book a room, lab or equipment</Link>}>You have no upcoming bookings.</EmptyState> : (
                <ul dir="auto" className="space-y-1 text-sm">{myBookings.map((b) => <li key={b.id}><b>{b.resource}</b> · {b.date} {b.startTime}–{b.endTime}{b.purpose ? ` · ${b.purpose}` : ""}</li>)}</ul>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const officerOffice = officeForRole(user.role);
  if (officerOffice) {
    const label = OFFICE_LABEL[officerOffice];
    const queue = await prisma.application.findMany({
      where: {
        type: "CLEARANCE_CERTIFICATE",
        status: CLEARANCE_PENDING,
        clearanceSteps: { some: { office: officerOffice, status: "PENDING" } },
      },
      include: { applicant: true },
      orderBy: { createdAt: "asc" },
      take: 10,
    });
    const returned = await prisma.clearanceStep.count({
      where: { office: officerOffice, status: "RETURNED", application: { status: CLEARANCE_PENDING } },
    });
    const approvedByMe = await prisma.clearanceStep.count({
      where: { office: officerOffice, status: "APPROVED", officerId: user.id },
    });
    return (
      <div className="space-y-5">
        {heading}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="stat"><p dir="auto" className="h-page">{queue.length}</p><p dir="auto" className="text-xs faint">Waiting for your {label} decision</p></div>
          <div className="stat"><p dir="auto" className="h-page">{returned}</p><p dir="auto" className="text-xs faint">Returned — waiting for students</p></div>
          <div className="stat"><p dir="auto" className="h-page">{approvedByMe}</p><p dir="auto" className="text-xs faint">{label} parts approved by you</p></div>
          <div className="stat"><p dir="auto" className="h-page">3</p><p dir="auto" className="text-xs faint">Offices decide in parallel</p></div>
        </div>
        <div className="grid gap-5 md:grid-cols-2">
          <div className="card">
            <h2 dir="auto" className="mb-2 h-card">{label} clearance queue</h2>
            <p dir="auto" className="mb-2 text-xs faint">You approve or return only the {label} part, from {label.toLowerCase()} records. The certificate is issued only after Library, Hostel and Accounts all approve and the Registrar gives final approval.{officerOffice === "ACCOUNTS" ? " You can also record fee payments in your queue, which unblocks an unpaid student's Accounts part." : ""}</p>
            {queue.length === 0 ? <EmptyState title={`${label} queue is clear`}>Nothing is waiting for your {label} decision. New clearance applications will appear here.</EmptyState> : <ul dir="auto">{queue.map((a) => <AppRow key={a.id} a={a} showApplicant />)}</ul>}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link className="btn" href="/clearance">Open {label} clearance queue</Link>
              <Link className="btn-secondary" href="/notices">Notices</Link>
            </div>
          </div>
          <NoticesCard notices={notices} />
        </div>
      </div>
    );
  }

  // ADMIN (Registrar)
  const finalQueue = await prisma.application.findMany({ where: { status: { in: ["FACULTY_APPROVED", "CLEARANCE_OFFICES_APPROVED"] } }, include: { applicant: true }, orderBy: { createdAt: "asc" }, take: 10 });
  const counts = {
    submitted: await prisma.application.count({ where: { status: "SUBMITTED" } }),
    facultyApproved: await prisma.application.count({ where: { status: { in: ["FACULTY_APPROVED", "CLEARANCE_OFFICES_APPROVED"] } } }),
    clearancePending: await prisma.application.count({ where: { status: "CLEARANCE_PENDING" } }),
    approved: await prisma.application.count({ where: { status: "APPROVED" } }),
    total: await prisma.application.count(),
  };
  const history = await prisma.weeklyWorkload.findMany({ orderBy: { weekIndex: "asc" } });
  const fc = forecastNext(history.map((h) => h.applications), 4);
  const recentAudit = await prisma.auditLog.findMany({ where: { action: { notIn: ["RATE_LIMIT", "LOGIN_FAILURE"] } }, orderBy: { createdAt: "desc" }, take: 6 });
  const allBookings = await prisma.booking.count({ where: { status: "CONFIRMED" } });
  return (
    <div className="space-y-5">
      {heading}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="stat"><p dir="auto" className="h-page">{counts.facultyApproved}</p><p dir="auto" className="text-xs faint">Awaiting your final approval</p></div>
        <div className="stat"><p dir="auto" className="h-page">{counts.submitted}</p><p dir="auto" className="text-xs faint">Awaiting Batch Advisor / Department Faculty review</p></div>
        <div className="stat"><p dir="auto" className="h-page">{counts.approved} / {counts.total}</p><p dir="auto" className="text-xs faint">Approved of all requests</p></div>
        <div className="stat"><p dir="auto" className="h-page">{allBookings}</p><p dir="auto" className="text-xs faint">Confirmed bookings</p></div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <div className="card">
          <h2 dir="auto" className="mb-2 h-card">Final-approval queue — step 2 of 2</h2>
          <p dir="auto" className="mb-2 text-xs faint">The Batch Advisor / Department Faculty has already reviewed these. Your Department Admin / Registrar approval is the final decision; approving automatically generates the verifiable digital document for the request.</p>
          {finalQueue.length === 0 ? <EmptyState title="Final-approval queue is clear">Nothing is waiting for final approval. Faculty-approved and office-cleared applications will appear here.</EmptyState> : <ul dir="auto">{finalQueue.map((a) => <AppRow key={a.id} a={a} showApplicant />)}</ul>}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link className="btn" href="/applications">All applications</Link>
            <Link className="btn-secondary" href="/analytics">Analytics &amp; forecast</Link>
            <Link className="btn-secondary" href="/notices">Publish a notice</Link>
          </div>
        </div>
        <div className="space-y-5">
          <div className="card">
            <h2 dir="auto" className="mb-2 h-card">Workload outlook</h2>
            <p dir="auto" className="text-sm">Forecast applications for the next 4 weeks: <b>{fc.forecast.join(", ")}</b> per week (trend {fc.slope >= 0 ? "rising" : "falling"}, {Math.abs(fc.slope).toFixed(1)} per week).</p>
            <p dir="auto" className="mt-2 text-sm muted">Pending now: {counts.submitted + counts.facultyApproved + counts.clearancePending} requests ({counts.submitted} with Batch Advisor / Department Faculty, {counts.clearancePending} with Library/Hostel/Accounts officers, {counts.facultyApproved} with Department Admin / Registrar).</p>
            <Link className="link link-action mt-2 text-sm" href="/analytics">Full analytics and bottleneck report →</Link>
          </div>
          <div className="card">
            <h2 dir="auto" className="mb-2 h-card">Recent activity</h2>
            {recentAudit.length === 0 ? <EmptyState title="No activity yet">Approvals, payments and other actions will be recorded here as they happen.</EmptyState> : (
              <ul dir="auto" className="space-y-1 text-sm muted">{recentAudit.map((l) => <li key={l.id}>{l.actorName} — {l.action} {l.entity}{l.entityId ? ` #${l.entityId}` : ""} <span className="text-xs faint">({new Date(l.createdAt).toLocaleString()})</span></li>)}</ul>
            )}
            <Link className="link link-action mt-2 text-sm" href="/audit">Full audit log →</Link>
          </div>
          <NoticesCard notices={notices} />
        </div>
      </div>
    </div>
  );
}
