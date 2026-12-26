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
import { StatusBadge, TYPE_LABEL, typeLabel, PageHeader, Tabs } from "../ui";
import { getLang } from "@/lib/lang";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import { visibleCases } from "@/lib/support-cases-server";
import SupportClient from "../support/SupportClient";
import { trackForStudent } from "@/lib/track-server";
import AutoRefresh from "../track/AutoRefresh";
import { attendanceSummary, characterCertificateChecklist } from "@/lib/student-record";
import { clearanceSummary, officeForRole } from "@/lib/clearance";
import { studentAlerts } from "@/lib/student-alerts";
import StudentAlerts from "../components/StudentAlerts";

export default async function Applications({ searchParams: searchParamsPromise }: { searchParams?: Promise<{ tab?: string }> }) {
  const searchParams = await searchParamsPromise;
  const lang = await getLang();
  const t = (en: string) => tr(lang, en);
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (officeForRole(user.role)) redirect("/clearance");
  if (user.role === "COUNSELLOR") redirect("/support");
  const tab = user.role === "STUDENT" && ["new", "progress", "support"].includes(searchParams?.tab || "")
    ? (searchParams!.tab as string)
    : "progress";

  const title = user.role === "STUDENT" ? t("My Requests") : user.role === "FACULTY" ? t("Review Queue") : t("Applications");
  const intro =
    user.role === "STUDENT"
      ? t("Start a new request, follow its progress, or see your support — all in one place.")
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

  const myCases = user.role === "STUDENT" && tab === "support" ? await visibleCases(user) : [];
  const tracks = user.role === "STUDENT" && tab === "progress" ? await trackForStudent(user, lang) : [];
  return (
    <div className="space-y-5">
      <PageHeader lang={lang} title={title} intro={intro} />
      {user.role === "STUDENT" && (
        <Tabs
          active={`/applications?tab=${tab}`}
          tabs={[
            ["/applications?tab=new", t("New request")],
            ["/applications?tab=progress", t("My progress")],
            ["/applications?tab=support", t("My support")],
          ]}
        />
      )}
      {user.role === "STUDENT" && tab === "support" && (
        <>
          <p dir="auto" className="muted text-sm">{t("A friendly invitation to get help early, your agreed plan, dates and contact person.")}</p>
          <SupportClient cases={JSON.parse(JSON.stringify(myCases))} owners={[]} me={{ id: user.id, role: user.role }} />
        </>
      )}
      {user.role === "STUDENT" && tab === "new" && (
        <div className="card">
          <h2 dir="auto" className="h-card mb-3">{t("New request")}</h2>
          {formProps && <NewForm {...formProps} lang={lang} />}
        </div>
      )}
      {user.role !== "STUDENT" || tab === "progress" ? (<>
      {user.role === "STUDENT" && <StudentAlerts alerts={studentAlerts(apps)} lang={lang} />}
      {user.role === "STUDENT" && tracks.length > 0 && (
        <div className="card">
          <h2 dir="auto" className="h-card mb-1">{t("Where each request has reached")}</h2>
          <p dir="auto" className="faint mb-3 text-sm">{t("This page refreshes every 15 seconds.")}</p>
          <AutoRefresh />
          <ul dir="auto" className="space-y-3 text-sm">
            {tracks.map((tk: any) => (
              <li key={tk.id} className="rowline pb-3 last:border-0">
                <Link className="link font-medium" href={`/applications/${tk.id}`}>{typeLabel(lang, tk.type)} #{tk.id}</Link>
                <span className="muted block">{t("Stage")}: {tk.stage} · {t("Waiting with")}: {tk.waitingWith}</span>
                <span className="muted block">{t("Next step")}: {tk.nextStep}</span>
                {tk.rejectionReason && <span className="block text-red-700 dark:text-red-300">{t("Reason")}: <span dir="auto">{tk.rejectionReason}</span></span>}
                {tk.download && <Link className="link font-semibold" href={tk.download.href}>{`${t("Download")} ${tk.download.title} (${tk.download.code})`}</Link>}
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="card">
        <h2 dir="auto" className="h-card mb-3">
          {user.role === "STUDENT" ? `${t("Your requests")} (${apps.length})` : user.role === "FACULTY" ? `Waiting for your review (${apps.length})` : `All requests (${apps.length})`}
        </h2>
        <SearchFilter
          lang={lang}
          rows={rows}
          showApplicant={user.role !== "STUDENT"}
          emptyText={
            user.role === "STUDENT"
              ? t("You have not submitted any requests yet. Use the form above to make your first request.")
              : user.role === "FACULTY"
                ? "Nothing is waiting for your review right now."
                : "No requests have been submitted yet."
          }
        />
      </div>
      </>) : null}
      {user.role === "FACULTY" && decidedByMe.length > 0 && (
        <div className="card">
          <h2 dir="auto" className="h-card mb-3">Recently decided by you</h2>
          <ul dir="auto" className="space-y-2 text-sm">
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
