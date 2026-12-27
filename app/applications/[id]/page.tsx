import type { Metadata } from "next";

export const metadata: Metadata = { title: "Application Details" };

import { redirect, notFound } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import DecisionForm from "./DecisionForm";
import DeleteRequestButton from "../DeleteRequestButton";
import { StatusBadge, TYPE_LABEL, PageHeader } from "../../ui";
import {
  ATTENDANCE_THRESHOLD,
  PROCEDURE_META,
  detailRows,
  isProcedureType,
  parseDetails,
} from "@/lib/procedures";
import { attendanceSummary, characterCertificateChecklist } from "@/lib/student-record";
import {
  CLEARANCE_OFFICES_APPROVED,
  CLEARANCE_PENDING,
  clearanceStepView,
  clearanceSummary,
  officeForRole,
} from "@/lib/clearance";
import { OfficerDecisionForm, ResubmitPartButton } from "../../clearance/ClearanceActions";
import PremiumBackLink from "../../components/PremiumBackLink";
import StepTracker from "../../components/StepTracker";
import { getLang } from "@/lib/lang";

export default async function AppDetail({ params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const lang = await getLang();
  const user = await getSessionUser();
  if (!user) redirect("/");
  const app = await prisma.application.findUnique({
    where: { id: Number(params.id) },
    include: {
      applicant: true,
      steps: { include: { approver: true }, orderBy: { createdAt: "asc" } },
      clearanceSteps: { include: { officer: true }, orderBy: { id: "asc" } },
      documents: true,
    },
  });
  if (!app) notFound();
  // Students may only open their own applications.
  if (user.role === "STUDENT" && app.applicantId !== user.id) redirect("/applications");
  const isClearance = app.type === "CLEARANCE_CERTIFICATE";
  const myOffice = officeForRole(user.role);
  // Officers only open clearance applications; faculty do not decide clearance.
  if (myOffice && !isClearance) redirect("/clearance");
  if (user.role === "FACULTY" && isClearance) redirect("/applications");
  if (user.role === "COUNSELLOR") redirect("/support");
  if (user.role === "FACULTY" && user.department !== app.applicant.department) redirect("/applications");
  const clearance = isClearance ? await clearanceSummary(app.applicantId) : null;
  const clearanceViews =
    clearance && isClearance
      ? app.clearanceSteps
          .filter((step) => !myOffice || step.office === myOffice)
          .map((step) => clearanceStepView(step, clearance))
      : [];

  const meta = isProcedureType(app.type) ? PROCEDURE_META[app.type] : null;
  const details = parseDetails(app.details);
  const rows = detailRows(details);
  const isCharacter = app.type === "CHARACTER_CERTIFICATE" || app.type === "CERTIFICATE";
  const checklist = isCharacter ? await characterCertificateChecklist(app.applicantId) : [];
  const att = app.type === "MEDICAL_LEAVE_CONDONATION" ? await attendanceSummary(app.applicantId) : null;

  const isOwn = app.applicantId === user.id;
  const sameDepartment = user.department === app.applicant.department;
  const canDecide =
    !isOwn &&
    ((user.role === "FACULTY" && app.status === "SUBMITTED" && sameDepartment) ||
      (user.role === "ADMIN" &&
        (app.status === "FACULTY_APPROVED" ||
          (isClearance && app.status === CLEARANCE_OFFICES_APPROVED))));
  const canDelete =
    isOwn &&
    user.role === "STUDENT" &&
    ["SUBMITTED", "FACULTY_APPROVED", CLEARANCE_PENDING, CLEARANCE_OFFICES_APPROVED].includes(app.status);
  const backLabel = myOffice
    ? "← Clearance Queue"
    : user.role === "STUDENT"
      ? "← My Requests"
      : user.role === "FACULTY"
        ? "← Review Queue"
        : "← Applications";
  const backHref = myOffice ? "/clearance" : "/applications";
  const deadlineText = app.deadline ? new Date(app.deadline).toLocaleDateString() : "—";
  const overdue =
    app.deadline !== null &&
    new Date(app.deadline) < new Date() &&
    app.status !== "APPROVED" &&
    app.status !== "REJECTED";

  // Status timeline. Clearance: three offices in parallel, then Registrar.
  // Other types: Batch Advisor / Department Faculty, then Registrar.
  const facultyStep = app.steps.find((s) => s.role === "FACULTY");
  const adminStep = app.steps.find((s) => s.role === "ADMIN");
  const timeline = isClearance
    ? [
        {
          label: "Student submits the clearance application",
          who: app.applicant.name,
          when: new Date(app.createdAt).toLocaleString(),
          state: "done" as const,
        },
        ...clearanceViews.map((v) => ({
          label: `${v.label} officer — ${v.label} part`,
          who: v.officerName || `${v.label} officer`,
          when:
            v.displayStatus === "APPROVED"
              ? `APPROVED${v.decidedAt ? ` · ${new Date(v.decidedAt).toLocaleString()}` : ""}`
              : v.displayStatus === "RETURNED"
                ? `RETURNED to the student${v.comment ? `: ${v.comment}` : ""} · fix by ${v.deadline ? new Date(v.deadline).toLocaleDateString() : "—"}, then resubmit this part`
                : v.displayStatus === "BLOCKED"
                  ? `BLOCKED — ${v.blockReason || v.recordDetail}`
                  : `Pending · decision deadline ${v.deadline ? new Date(v.deadline).toLocaleDateString() : "—"}`,
          state:
            v.displayStatus === "APPROVED"
              ? ("done" as const)
              : v.displayStatus === "RETURNED" || v.displayStatus === "BLOCKED"
                ? ("rejected" as const)
                : app.status === CLEARANCE_PENDING
                  ? ("current" as const)
                  : ("pending" as const),
        })),
        {
          label: "Department Admin / Registrar final approval",
          who: adminStep ? adminStep.approver.name : "Department Admin / Registrar",
          when: adminStep
            ? `${adminStep.decision} · ${new Date(adminStep.createdAt).toLocaleString()}`
            : app.status === CLEARANCE_OFFICES_APPROVED
              ? `All three offices approved · decision deadline ${deadlineText}`
              : "Only after Library, Hostel and Accounts have all approved",
          state: adminStep
            ? adminStep.decision === "REJECT"
              ? ("rejected" as const)
              : ("done" as const)
            : app.status === CLEARANCE_OFFICES_APPROVED
              ? ("current" as const)
              : ("pending" as const),
        },
      ]
    : [
        {
          label: "Student submits the application",
          who: app.applicant.name,
          when: new Date(app.createdAt).toLocaleString(),
          state: "done" as const,
        },
        {
          label: `Step 1 — ${meta?.chain[0] ?? "Batch Advisor / Department Faculty review"}`,
          who: facultyStep ? facultyStep.approver.name : "Batch Advisor / Department Faculty",
          when: facultyStep
            ? `${facultyStep.decision} · ${new Date(facultyStep.createdAt).toLocaleString()}`
            : `Decision deadline ${deadlineText}`,
          state: facultyStep
            ? facultyStep.decision === "REJECT"
              ? ("rejected" as const)
              : ("done" as const)
            : app.status === "SUBMITTED"
              ? ("current" as const)
              : ("pending" as const),
        },
        {
          label: `Step 2 — ${meta?.chain[1] ?? "Department Admin / Registrar final approval"}`,
          who: adminStep ? adminStep.approver.name : "Department Admin / Registrar",
          when: adminStep
            ? `${adminStep.decision} · ${new Date(adminStep.createdAt).toLocaleString()}`
            : `Decision deadline ${deadlineText}`,
          state: adminStep
            ? adminStep.decision === "REJECT"
              ? ("rejected" as const)
              : ("done" as const)
            : app.status === "FACULTY_APPROVED"
              ? ("current" as const)
              : ("pending" as const),
        },
      ];

  const decisionNote = isClearance
    ? myOffice
      ? `You decide only the ${clearanceViews.find((v) => v.office === myOffice)?.label} part, from that office's records. The other offices decide their own parts in parallel; the Registrar gives final approval only after all three approve.`
      : canDecide
        ? "All three offices (Library, Hostel, Accounts) have approved from their records. Your Registrar approval is the final decision and will automatically generate the clearance certificate (QR code + verification code + HMAC-SHA256 signature). The records are re-checked at approval, so an unpaid balance would still block it."
        : isOwn
          ? app.status === CLEARANCE_OFFICES_APPROVED
            ? "Library, Hostel and Accounts have all approved. Your clearance is now with the Department Admin / Registrar for final approval."
            : "The Library, Hostel and Accounts officers are deciding their own parts in parallel from their records. If a part is returned, fix what the comment says and resubmit that part below. An unpaid fee balance blocks the Accounts part until the Accounts officer records the payment."
          : app.status === CLEARANCE_PENDING
            ? "This clearance is with the Library, Hostel and Accounts officers. The Registrar can only decide after all three approve; no certificate can be issued before that."
            : app.status === CLEARANCE_OFFICES_APPROVED
              ? "All three offices have approved; awaiting Department Admin / Registrar final approval."
              : "This clearance application has been decided. No further action is needed."
    : canDecide
    ? user.role === "FACULTY"
      ? "You are step 1 of 2 (Batch Advisor / Department Faculty review). If you approve, this application goes to the Department Admin / Registrar for the final decision. If you reject, it ends here."
      : "You are step 2 of 2 — Department Admin / Registrar final approval. The Batch Advisor / Department Faculty has already reviewed this application." +
        " Approving will automatically generate the verifiable digital document for this request (QR code + verification code + HMAC-SHA256 signature)."
    : isOwn
      ? "This is your application, so you cannot approve or reject it yourself. The Batch Advisor / Department Faculty reviews it first, then the Department Admin / Registrar decides."
      : user.role === "FACULTY" && app.status === "SUBMITTED" && !sameDepartment
        ? `This application belongs to the Department of ${app.applicant.department} and is routed to its Batch Advisor / Department Faculty. Your department is ${user.department}, so you cannot decide it.`
        : app.status === "SUBMITTED"
          ? "This application is waiting for Batch Advisor / Department Faculty review (step 1). The Department Admin / Registrar can only decide after that approval."
        : app.status === "FACULTY_APPROVED"
          ? "The Batch Advisor / Department Faculty has approved this application. It is now waiting for the Department Admin / Registrar's final decision (step 2)."
          : "This application has been decided. No further action is needed.";

  return (
    <div className="space-y-5">
      <div>
        <PageHeader
          title={`${TYPE_LABEL[app.type] || app.type} application #${app.id}`}
          crumb={[{ label: backLabel.replace("← ", ""), href: backHref }, `Application #${app.id}`]}
        />
        <div className="mt-2 flex flex-wrap items-center gap-3">
          <StatusBadge status={app.status} />
          <PremiumBackLink href={backHref} label={backLabel.replace("← ", "")} ariaLabel={backLabel} />
        </div>
      </div>

      <div className="card space-y-1.5 text-sm">
        <p dir="auto">
          <b>Student:</b> {app.applicant.name} ({app.applicant.studentId || app.applicant.email}) ·{" "}
          {app.applicant.department} · Semester {app.applicant.semester}
        </p>
        <p dir="auto"><b>Reason / purpose:</b> {app.reason}</p>
        {app.startDate && <p dir="auto"><b>Medical break:</b> {app.startDate} to {app.endDate}</p>}
        {rows.map(([k, v]) => (
          <p dir="auto" key={k}><b>{k}:</b> {v}</p>
        ))}
        <p dir="auto"><b>Submitted:</b> {new Date(app.createdAt).toLocaleString()}</p>
        <p dir="auto">
          <b>Decision deadline:</b> {deadlineText}
          {meta ? ` (${meta.deadlineDays} working days)` : ""}
          {overdue && <span className="badge ml-2 bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200">Overdue</span>}
        </p>
        {meta && (
          <ul dir="auto" className="muted list-disc space-y-0.5 px-5 text-xs">
            {meta.guidance.map((g) => <li key={g}>{g}</li>)}
          </ul>
        )}
      </div>

      {att && att.pct !== null && (
        <p dir="auto" className={att.belowThreshold ? "alert-error" : "alert-info"} role="status">
          Applicant attendance overall average: <b>{att.pct}%</b> ({att.attended}/{att.total} classes)
          {att.belowThreshold
            ? ` — below ${ATTENDANCE_THRESHOLD}% in: ${att.warnings.map((w) => `${w.course} ${w.kind} ${w.pctExact}% (needs ${w.classesNeeded} in a row)`).join(", ")}. The rule applies to every lecture and lab. Condonation is at the HOD's discretion and needs the medical certificate on file.`
            : ` — every lecture and lab at or above the ${ATTENDANCE_THRESHOLD}% credit threshold.`}
        </p>
      )}

      {isCharacter && (
        <div className="card space-y-1.5 text-sm">
          <h2 dir="auto" className="h-card">Required-information verification checklist</h2>
          <p dir="auto" className="faint text-xs">Computed from the student record for the Batch Advisor / Department Faculty and Department Admin / Registrar reviewers.</p>
          {checklist.map((c) => (
            <p dir="auto" key={c.label}>
              <span aria-hidden="true">{c.ok ? "✓" : "✕"}</span> <b>{c.label}:</b>{" "}
              <span className="muted">{c.detail}</span>
            </p>
          ))}
        </div>
      )}

      {isClearance && clearance && (
        <div className="card space-y-4">
          <div>
            <h2 dir="auto" className="h-card">Office clearance — Library, Hostel and Accounts (parallel)</h2>
            <p dir="auto" className="faint mt-1 text-xs">
              Each part is decided by that office&apos;s officer from its own records — there is no
              self-declaration. The clearance certificate is generated only after all three offices
              approve and the Department Admin / Registrar gives final approval.
            </p>
          </div>
          {clearanceViews.map((v) => (
            <div key={v.office} className="rowline space-y-2 pb-4 last:border-0">
              <p dir="auto" className="flex flex-wrap items-center gap-2 text-sm">
                <b>{v.label} office</b>
                <span
                  className={`badge ${
                    v.displayStatus === "APPROVED"
                      ? "bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200"
                      : v.displayStatus === "RETURNED" || v.displayStatus === "BLOCKED"
                        ? "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200"
                        : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200"
                  }`}
                >
                  {v.displayStatus}
                </span>
                <span className="faint text-xs">
                  Deadline: {v.deadline ? new Date(v.deadline).toLocaleDateString() : "—"}
                  {v.officerName ? ` · Officer: ${v.officerName}` : ""}
                  {v.decidedAt ? ` · Decided ${new Date(v.decidedAt).toLocaleString()}` : ""}
                  {v.resubmittedAt ? ` · Resubmitted ${new Date(v.resubmittedAt).toLocaleString()}` : ""}
                </span>
              </p>
              <p dir="auto" className="muted text-sm">
                <b>{v.label} record:</b> {v.recordDetail}
              </p>
              {v.blocked && v.blockReason && (
                <p dir="auto" className="alert-error" role="alert">
                  <b>BLOCKED:</b> {v.blockReason}
                </p>
              )}
              {v.comment && (
                <p dir="auto" className="text-sm">
                  <b>{v.label} officer comment:</b> {v.comment}
                </p>
              )}
              {isOwn && user.role === "STUDENT" && v.status === "RETURNED" && app.status === CLEARANCE_PENDING && (
                <ResubmitPartButton applicationId={app.id} office={v.office} officeLabel={v.label} />
              )}
              {myOffice === v.office && v.status === "PENDING" && app.status === CLEARANCE_PENDING && (
                <OfficerDecisionForm
                  applicationId={app.id}
                  office={v.office}
                  officeLabel={v.label}
                  blocked={v.blocked}
                  blockReason={v.blockReason}
                />
              )}
            </div>
          ))}
        </div>
      )}

      <div className="card">
        <h2 dir="auto" className="mb-3 h-card">Approval timeline</h2>
        <div className="mb-4">
          <StepTracker
            lang={lang}
            steps={[
              ...timeline,
              {
                label: isClearance ? "System automatically generates the clearance certificate" : "Step 3 — System automatically generates the verifiable digital document",
                when: app.documents[0] ? `${app.documents[0].title} issued · verification code ${app.documents[0].verificationCode}` : "Generated immediately on Department Admin / Registrar final approval",
                state: app.documents[0] ? ("done" as const) : ("pending" as const),
              },
            ]}
          />
        </div>
        <ol dir="auto" className="space-y-2.5 text-sm">
          {timeline.map((s) => (
            <li key={s.label} className="flex items-start gap-2">
              <span aria-hidden="true">{s.state === "done" ? "✓" : s.state === "rejected" ? "✕" : "○"}</span>
              <span>
                <b>{s.label}</b> <span className="faint">— {s.who}</span>
                <span className="muted block text-xs">{s.when}</span>
                {s.state === "current" && (
                  <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">Current step</span>
                )}
              </span>
            </li>
          ))}
          {app.status === "REJECTED" && (
            <li className="text-red-800 dark:text-red-300">✕ This application was rejected. The student can submit a new application.</li>
          )}
          <li className="flex items-start gap-2">
            <span aria-hidden="true">{app.documents[0] ? "✓" : "○"}</span>
            <span>
              <b>{isClearance ? "System automatically generates the clearance certificate" : "Step 3 — System automatically generates the verifiable digital document"}</b>
              <span className="muted block text-xs">{app.documents[0] ? `${app.documents[0].title} issued · verification code ${app.documents[0].verificationCode}` : "Generated immediately on Department Admin / Registrar final approval, with QR code + verification code + HMAC-SHA256 signature."}</span>
            </span>
          </li>
          {app.status === "APPROVED" && (
            <li className="text-green-800 dark:text-green-300">✓ Approved — final decision recorded; the verifiable digital document below has been generated.</li>
          )}
        </ol>
        {app.steps.some((s) => s.comment) && (
          <>
            <h3 dir="auto" className="mb-1 mt-5 h-card">Reviewer comments</h3>
            <ul dir="auto" className="space-y-1 text-sm">
              {app.steps.filter((s) => s.comment).map((s) => (
                <li key={s.id}>
                  {s.role === "FACULTY" ? "Batch Advisor / Department Faculty" : "Department Admin / Registrar"} — {s.approver.name}: {s.comment}
                </li>
              ))}
            </ul>
          </>
        )}
      </div>

      {app.documents[0] && (
        <div className="card" style={{ background: "var(--success-bg)", borderColor: "var(--success-border)" }}>
          <h2 dir="auto" className="h-card">Document generated — {app.documents[0].title}</h2>
          <p dir="auto" className="mt-1 text-sm">
            Verification code:{" "}
            <Link className="link font-mono font-bold" href={`/documents/${app.documents[0].verificationCode}`}>
              {app.documents[0].verificationCode}
            </Link>
          </p>
          <p dir="auto" className="mt-1 text-sm muted">
            <Link className="link font-semibold" href={`/documents/${app.documents[0].verificationCode}`}>View / download document</Link>
            {" "}— it carries a QR code linking to its verification page. Anyone — for example an employer — can
            check whether it matches the CAMPUSOS demo record by scanning the QR code or entering the code on the{" "}
            <Link className="link" href="/verify">public verification page</Link>, without signing in.
          </p>
        </div>
      )}

      {isOwn && user.role === "STUDENT" && (
        <div className="card">
          <h2 dir="auto" className="mb-2 h-card">Made a mistake?</h2>
          {canDelete ? (
            <>
              <p dir="auto" className="muted mb-3 text-sm">You can delete this request before a final decision. It will also be removed from the reviewer queues{isClearance ? " (Library, Hostel and Accounts)" : " (Batch Advisor / Department Faculty)"} and the Department Admin / Registrar console.</p>
              <DeleteRequestButton id={app.id} label={TYPE_LABEL[app.type] || app.type} redirectTo="/applications" />
            </>
          ) : (
            <p dir="auto" className="muted text-sm">This request has been finally decided and is part of the final record, so it can no longer be deleted. Contact the Department Admin / Registrar office if you believe this is an error.</p>
          )}
        </div>
      )}

      <div className="card">
        <h2 dir="auto" className="mb-2 h-card">Decision</h2>
        <p dir="auto" className="mb-3 text-sm muted">{decisionNote}</p>
        <DecisionForm id={app.id} canDecide={canDecide} />
      </div>
    </div>
  );
}
