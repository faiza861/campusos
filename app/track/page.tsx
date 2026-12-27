import type { Metadata } from "next";
export const metadata: Metadata = { title: "Track My Requests" };
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { trackForStudent } from "@/lib/track-server";
import { StatusBadge, typeLabel, PageHeader } from "../ui";
import { getLang } from "@/lib/lang";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import AutoRefresh from "./AutoRefresh";
import StepTracker from "../components/StepTracker";

export default async function TrackPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "STUDENT") redirect("/applications");
  const lang = await getLang();
  const t = (en: string) => tr(lang, en);
  const tracks = await trackForStudent(user, lang);

  return (
    <div className="space-y-5">
      <PageHeader
        lang={lang}
        title={t("My progress")}
        intro={t("Track My Requests: the stage, who it is waiting with, and your next step for every request.")}
      />
      <AutoRefresh />
      {tracks.length === 0 ? (
        <div className="card empty-state">
          <p dir="auto" className="empty-title">{t("You have not submitted any requests yet.")}</p>
          <p dir="auto" className="muted mt-1 text-sm">
            {t("When you submit one, it will appear here with its stage and who it is waiting with.")}{" "}
            <Link href="/applications?tab=new">{t("Start a new request under My Requests")}</Link>.
          </p>
        </div>
      ) : (
        tracks.map((tk: any) => (
          <section key={tk.id} className="card space-y-3" aria-label={`${typeLabel(lang, tk.type)} request ${tk.id}`}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 dir="auto" className="h-card">
                <Link className="link" href={`/applications/${tk.id}`}>
                  {typeLabel(lang, tk.type)} #{tk.id}
                </Link>
              </h2>
              <StatusBadge status={tk.status} lang={lang} />
              <span className="faint text-xs">{t("Submitted")} {tk.submittedAt}{tk.deadline ? ` · ${t("decision deadline")} ${tk.deadline}` : ""}</span>
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-3">
              <div><dt dir="auto" className="faint text-xs font-semibold uppercase">{t("Current stage")}</dt><dd dir="auto" className="font-medium">{tk.stage}</dd></div>
              <div><dt dir="auto" className="faint text-xs font-semibold uppercase">{t("Waiting with")}</dt><dd dir="auto" className="font-medium">{tk.waitingWith}</dd></div>
              <div><dt dir="auto" className="faint text-xs font-semibold uppercase">{t("Next step")}</dt><dd dir="auto">{tk.nextStep}</dd></div>
            </dl>
            {tk.rejectionReason && (
              <p dir="auto" className="alert-error" role="status"><b>{`${t("Reason")}:`}</b> <span dir="auto">{tk.rejectionReason}</span></p>
            )}
            <StepTracker steps={tk.steps} lang={lang} />
            <ol dir="auto" className="space-y-2.5 text-sm">
              {tk.steps.map((s: any) => (
                <li key={s.label} className="flex items-start gap-2">
                  <span aria-hidden="true">{s.state === "done" ? "✓" : s.state === "rejected" ? "✕" : "○"}</span>
                  <span>
                    <b>{s.label}</b> <span className="faint">— {s.who}</span>
                    <span className="muted block text-xs">{s.when}</span>
                    {s.state === "current" && (
                      <span className="badge bg-violet-100 text-violet-900 dark:bg-violet-500/25 dark:text-violet-100">{t("Current step")}</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {tk.download && (
              <p dir="auto" className="text-sm">
                <Link className="link font-semibold" href={tk.download.href}>
                  {`${t("Download")} ${tk.download.title} (${tk.download.code})`}
                </Link>
                {tk.download.revoked ? <span className="badge ml-2 bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200">REVOKED</span> : null}
                <span className="muted"> — {t("view/print the document; anyone can verify it on the")} </span>
                <Link className="link" href="/verify">{t("public verification page")}</Link>.
              </p>
            )}
          </section>
        ))
      )}
    </div>
  );
}
