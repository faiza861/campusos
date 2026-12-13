import type { Metadata } from "next";

export async function generateMetadata(): Promise<Metadata> {
  const user = await getSessionUser();
  const title = !user ? "Applications" : user.role === "STUDENT" ? "My Requests" : user.role === "FACULTY" ? "Review Queue" : "Applications";
  return { title };
}

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NewForm from "./NewForm";
import SearchFilter from "../components/SearchFilter";
import { StatusBadge, TYPE_LABEL, PageHeader } from "../ui";
import { attendanceSummary, characterCertificateChecklist } from "@/lib/student-record";
import { clearanceSummary, officeForRole } from "@/lib/clearance";
import { studentAlerts } from "@/lib/student-alerts";
import StudentAlerts from "../components/StudentAlerts";

export default async function Applications() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (officeForRole(user.role)) redirect("/clearance");

  const title = user.role === "STUDENT" ? "My Requests" : user.role === "FACULTY" ? "Review Queue" : "Applications";
  const intro =
    user.role === "STUDENT"
      ? "Submit an application and track it here: Batch Advisor / Department Faculty review first, then Department Admin / Registrar final approval, after which your verifiable digital document is generated automatically. Clearance is decided in parallel by the Library, Hostel and Accounts officers from their records, then the Registrar. You only see your own applications, and you can delete a request made by mistake before a final decision."
      : user.role === "FACULTY"
        ? `New applications from your department (Department of ${user.department}) waiting for your Batch Advisor / Department Faculty review (step 1 of 2). Approving sends an application to the Department Admin / Registrar for the final decision.`
        : "Every student application. Those awaiting final approval have passed Batch Advisor / Department Faculty review — or, for clearance, Library, Hostel and Accounts approval — and need your Registrar decision.";

  const where =
    user.role === "STUDENT" ? { applicantId: user.id } : user.role === "FACULTY" ? { status: "SUBMITTED" as never, applicant: { department: user.department } } : {};
  const apps = await prisma.application.findMany({
    where,
    include: { applicant: true, documents: true, steps: true, clearanceSteps: true },
    orderBy: user.role === "STUDENT" ? { createdAt: "desc" } : { createdAt: "asc" },
  });
  const decidedByMe =
    user.role === "FACULTY"
      ? await prisma.approvalStep.findMany({
          where: { approverId: user.id },
          include: { application: { include: { applicant: true, documents: true } } },
          orderBy: { createdAt: "desc" },
          take: 8,
        })
      : [];

  const formProps =
    user.role === "STUDENT"
      ? {
          attendance: await (async () => { const a = await attendanceSummary(user.id); return { pct: a.pct, warnings: a.warnings.map((w) => ({ course: w.course, kind: w.kind, pctExact: w.pctExact, classesNeeded: w.classesNeeded })) }; })(),
          semester: user.semester,
          checklist: await characterCertificateChecklist(user.id),
          clearance: await (async () => {
            const c = await clearanceSummary(user.id);
            return {
              accounts: c.accounts.detail,
              accountsRecordClear: c.accounts.clear,
              library: c.library.detail,
              libraryRecordClear: c.library.clear,
              hostel: c.hostel.detail,
              hostelRecordClear: c.hostel.clear,
            };
          })(),
        }
      : null;

  const rows = apps.map((a) => ({
    id: a.id,
    type: a.type,
    status: a.status,
    reason: a.reason,
    deadline: a.deadline ? new Date(a.deadline).toLocaleDateString() : null,
    applicantName: a.applicant.name,
    applicantRef: a.applicant.studentId || a.applicant.email,
    certificateCode: a.documents[0]?.verificationCode ?? null,
    documentTitle: a.documents[0]?.title ?? null,
    department: a.applicant.department,
    canDelete: user.role === "STUDENT" && ["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(a.status),
  }));

  return (
    <div className="space-y-5">
      <PageHeader title={title} intro={intro} />
      {user.role === "STUDENT" && <StudentAlerts alerts={studentAlerts(apps)} />}
      {user.role === "STUDENT" && (
        <div className="card">
          <h2 className="h-card mb-3">New application</h2>
          {formProps && <NewForm {...formProps} />}
        </div>
      )}
      <div className="card">
        <h2 className="h-card mb-3">
          {user.role === "STUDENT" ? `Your requests (${apps.length})` : user.role === "FACULTY" ? `Waiting for your review (${apps.length})` : `All requests (${apps.length})`}
        </h2>
        <SearchFilter
          rows={rows}
          showApplicant={user.role !== "STUDENT"}
          emptyText={
            user.role === "STUDENT"
              ? "You have not submitted any requests yet. Use the form above to make your first request."
              : user.role === "FACULTY"
                ? "Nothing is waiting for your review right now."
                : "No requests have been submitted yet."
          }
        />
      </div>
      {user.role === "FACULTY" && decidedByMe.length > 0 && (
        <div className="card">
          <h2 className="h-card mb-3">Recently decided by you</h2>
          <ul className="space-y-2 text-sm">
            {decidedByMe.map((s) => (
              <li key={s.id} className="rowline flex flex-wrap items-center justify-between gap-3 pb-2">
                <Link className="link link-action" href={`/applications/${s.applicationId}`}>
                  {TYPE_LABEL[s.application.type] || s.application.type} #{s.applicationId} — {s.application.applicant.name}
                </Link>
                <span className="muted">You: {s.decision}</span>
                <StatusBadge status={s.application.status} />
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
