import type { Metadata } from "next";
export const metadata: Metadata = { title: "Track My Requests" };
export const dynamic = "force-dynamic";

import { redirect } from "next/navigation";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { trackForStudent } from "@/lib/track-server";
import { StatusBadge, TYPE_LABEL, PageHeader } from "../ui";
import AutoRefresh from "./AutoRefresh";

export default async function TrackPage() {
  const user = await getSessionUser();
  if (!user) redirect("/");
  if (user.role !== "STUDENT") redirect("/applications");
  const tracks = await trackForStudent(user);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Track My Requests"
        intro="Every request and certificate you have submitted: its current stage, who it is waiting with, completed steps with dates, any rejection or return reason, your next step, and the download link once a document is issued. You only ever see your own requests."
      />
      <AutoRefresh />
      {tracks.length === 0 ? (
        <div className="card empty-state">
          <p className="empty-title">You have not submitted any requests yet.</p>
          <p className="muted mt-1 text-sm">
            When you submit one, it will appear here with its stage and who it is waiting with.{" "}
            <Link href="/applications">Start a new request under My Requests</Link>.
          </p>
        </div>
      ) : (
        tracks.map((t: any) => (
          <section key={t.id} className="card space-y-3" aria-label={`${TYPE_LABEL[t.type] || t.type} request ${t.id}`}>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="h-card">
                <Link className="link" href={`/applications/${t.id}`}>
                  {TYPE_LABEL[t.type] || t.type} #{t.id}
                </Link>
              </h2>
              <StatusBadge status={t.status} />
              <span className="faint text-xs">Submitted {t.submittedAt}{t.deadline ? ` · decision deadline ${t.deadline}` : ""}</span>
            </div>
            <dl className="grid gap-2 text-sm sm:grid-cols-3">
              <div><dt className="faint text-xs font-semibold uppercase">Current stage</dt><dd className="font-medium">{t.stage}</dd></div>
              <div><dt className="faint text-xs font-semibold uppercase">Waiting with</dt><dd className="font-medium">{t.waitingWith}</dd></div>
              <div><dt className="faint text-xs font-semibold uppercase">Next step</dt><dd>{t.nextStep}</dd></div>
            </dl>
            {t.rejectionReason && (
              <p className="alert-error" role="status"><b>Reason:</b> {t.rejectionReason}</p>
            )}
            <ol className="space-y-2.5 text-sm">
              {t.steps.map((s: any) => (
                <li key={s.label} className="flex items-start gap-2">
                  <span aria-hidden="true">{s.state === "done" ? "✓" : s.state === "rejected" ? "✕" : "○"}</span>
                  <span>
                    <b>{s.label}</b> <span className="faint">— {s.who}</span>
                    <span className="muted block text-xs">{s.when}</span>
                    {s.state === "current" && (
                      <span className="badge bg-teal-100 text-teal-900 dark:bg-teal-500/25 dark:text-teal-100">Current step</span>
                    )}
                  </span>
                </li>
              ))}
            </ol>
            {t.download && (
              <p className="text-sm">
                <Link className="link font-semibold" href={t.download.href}>
                  Download {t.download.title} ({t.download.code})
                </Link>
                {t.download.revoked ? <span className="badge ml-2 bg-red-100 text-red-900 dark:bg-red-500/20 dark:text-red-200">REVOKED</span> : null}
                <span className="muted"> — view/print the document; anyone can verify it on the </span>
                <Link className="link" href="/verify">public verification page</Link>.
              </p>
            )}
          </section>
        ))
      )}
    </div>
  );
}
