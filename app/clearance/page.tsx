import type { Metadata } from "next";

export const metadata: Metadata = { title: "Clearance Queue" };

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { PageHeader, StatusBadge, EmptyState, ActionCard } from "../ui";
import { OfficerDecisionForm, FeePaymentForm } from "./ClearanceActions";
import {
  CLEARANCE_PENDING,
  OFFICE_LABEL,
  clearanceStepView,
  clearanceSummary,
  officeForRole,
} from "@/lib/clearance";

// Each officer's own clearance queue: only their office's part is decidable
// here (the API enforces the same rule with 403 for every other role).
// The Accounts officer additionally records fee payments, which is what
// unblocks an unpaid student's Accounts part.
export default async function ClearanceQueue() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  const office = officeForRole(user.role);
  if (!office) redirect("/dashboard");
  const label = OFFICE_LABEL[office];

  const apps = await prisma.application.findMany({
    where: {
      type: "CLEARANCE_CERTIFICATE",
      clearanceSteps: { some: { office } },
    },
    include: {
      applicant: true,
      documents: true,
      clearanceSteps: {
        include: { officer: { select: { name: true } } },
        orderBy: { id: "asc" },
      },
    },
    orderBy: { createdAt: "asc" },
  });
  const withSummary = await Promise.all(
    apps.map(async (a) => ({ app: a, summary: await clearanceSummary(a.applicantId) })),
  );
  const mine = withSummary.map(({ app, summary }) => ({
    app,
    summary,
    step: app.clearanceSteps.find((s) => s.office === office)!,
  }));
  const waiting = mine.filter(
    ({ app, step }) => app.status === CLEARANCE_PENDING && step.status === "PENDING",
  );
  const returned = mine.filter(
    ({ app, step }) => app.status === CLEARANCE_PENDING && step.status === "RETURNED",
  );
  const decided = mine.filter(
    ({ app, step }) => step.status === "APPROVED" || app.status !== CLEARANCE_PENDING,
  );

  const fees =
    office === "ACCOUNTS"
      ? await prisma.feeRecord.findMany({
          include: { user: { select: { name: true, studentId: true, department: true } } },
          orderBy: { id: "asc" },
        })
      : [];

  const stepBadge = (display: string) =>
    display === "APPROVED"
      ? "bg-green-100 text-green-900 dark:bg-green-500/20 dark:text-green-200"
      : display === "RETURNED" || display === "BLOCKED"
        ? "bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200"
        : "bg-amber-100 text-amber-900 dark:bg-amber-500/20 dark:text-amber-200";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Clearance Queue"
        crumb={["Clearance Queue"]}
        intro={`You decide only the ${label} part of each clearance request, from ${label.toLowerCase()} records.`}
      />
      <ActionCard
        items={waiting.slice(0, 3).map(({ app }) => `Clearance #${app.id} for ${app.applicant.name} is waiting for your ${label} decision.`)}
        buttonHref="/clearance"
        buttonLabel="See waiting requests"
        emptyText={`Nothing needs your action right now. Your ${label} queue is clear.`}
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="stat"><p className="h-page">{waiting.length}</p><p className="text-xs faint">Waiting for your {label} decision</p></div>
        <div className="stat"><p className="h-page">{waiting.filter(({ summary }) => !summary[office === "ACCOUNTS" ? "accounts" : office === "LIBRARY" ? "library" : "hostel"].clear).length}</p><p className="text-xs faint">Blocked by {label.toLowerCase()} records</p></div>
        <div className="stat"><p className="h-page">{returned.length}</p><p className="text-xs faint">Returned — waiting for the student</p></div>
        <div className="stat"><p className="h-page">{decided.length}</p><p className="text-xs faint">Already decided / with Registrar</p></div>
      </div>

      <div className="card">
        <h2 className="h-card mb-3">Waiting for your {label} decision ({waiting.length})</h2>
        {waiting.length === 0 ? (
          <EmptyState title={`${label} queue is clear`}>Nothing is waiting for your {label} decision right now. New clearance applications will appear here.</EmptyState>
        ) : (
          <ul className="space-y-5">
            {waiting.map(({ app, summary, step }) => {
              const view = clearanceStepView(step, summary);
              return (
                <li key={app.id} className="rowline pb-5 last:border-0">
                  <p className="text-sm">
                    <Link className="link font-semibold" href={`/applications/${app.id}`}>
                      Clearance certificate #{app.id}
                    </Link>{" "}
                    — {app.applicant.name} ({app.applicant.studentId || app.applicant.email}) ·{" "}
                    {app.applicant.department} · Semester {app.applicant.semester}
                  </p>
                  <p className="muted mt-1 text-sm">
                    <b>{label} record:</b> {view.recordDetail}
                  </p>
                  <p className="faint mt-1 text-xs">
                    Submitted {new Date(app.createdAt).toLocaleString()} · your decision deadline{" "}
                    {step.deadline ? new Date(step.deadline).toLocaleDateString() : "—"}
                    {step.resubmittedAt
                      ? ` · resubmitted by the student ${new Date(step.resubmittedAt).toLocaleString()}`
                      : ""}
                    {step.comment ? ` · your previous comment: ${step.comment}` : ""}
                  </p>
                  <p className="mt-2 flex flex-wrap gap-2">
                    {app.clearanceSteps.filter((s) => s.office === office).map((s) => {
                      const v = clearanceStepView(s, summary);
                      return (
                        <span key={s.id} className={`badge ${stepBadge(v.displayStatus)}`}>
                          {v.label}: {v.displayStatus}
                        </span>
                      );
                    })}
                  </p>
                  <div className="mt-3">
                    <OfficerDecisionForm
                      applicationId={app.id}
                      office={office}
                      officeLabel={label}
                      blocked={view.blocked}
                      blockReason={view.blockReason}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      {office === "ACCOUNTS" && (
        <div className="card">
          <h2 className="h-card mb-2">Record a fee payment (Accounts officer only)</h2>
          <p className="muted mb-3 text-sm">
            Recording a payment updates the student&apos;s fee record and is written to the audit log.
            When the balance reaches PKR 0, that student&apos;s Accounts clearance part is unblocked
            and can be approved above.
          </p>
          <ul className="space-y-4">
            {fees.map((f) => {
              const balance = f.amountDue - f.amountPaid;
              return (
                <li key={f.id} className="rowline pb-4 text-sm last:border-0">
                  <p>
                    <b>{f.user.name}</b> ({f.user.studentId || "—"}) · {f.user.department} · {f.semester}:
                    paid PKR {f.amountPaid.toLocaleString()} of PKR {f.amountDue.toLocaleString()} ·{" "}
                    <b>balance PKR {balance.toLocaleString()}</b> · {f.status} · due {f.dueDate}
                  </p>
                  {balance > 0 ? (
                    <div className="mt-2">
                      <FeePaymentForm
                        feeRecordId={f.id}
                        studentLabel={`${f.user.name} (${f.user.studentId || ""})`}
                        balance={balance}
                      />
                    </div>
                  ) : (
                    <p className="faint mt-1 text-xs">Fully paid — nothing to record.</p>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {(returned.length > 0 || decided.length > 0) && (
        <div className="card">
          <h2 className="h-card mb-3">Returned and decided ({returned.length + decided.length})</h2>
          <ul className="space-y-2 text-sm">
            {[...returned, ...decided].map(({ app, summary, step }) => {
              const view = clearanceStepView(step, summary);
              return (
                <li key={app.id} className="rowline flex flex-wrap items-center justify-between gap-3 pb-2">
                  <Link className="link link-action" href={`/applications/${app.id}`}>
                    Clearance #{app.id} — {app.applicant.name} ({app.applicant.studentId || ""})
                  </Link>
                  <span className={`badge ${stepBadge(view.displayStatus)}`}>
                    {label}: {view.displayStatus}
                  </span>
                  <StatusBadge status={app.status} />
                  {app.documents[0] && (
                    <Link className="link link-action" href={`/documents/${app.documents[0].verificationCode}`}>
                      {app.documents[0].verificationCode}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
