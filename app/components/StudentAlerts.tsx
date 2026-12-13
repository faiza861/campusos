import Link from "next/link";
import type { StudentAlert } from "@/lib/student-alerts";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";

function AlertBox({ alert, lang = "en" }: { alert: StudentAlert; lang?: string }) {
  return (
    <div dir="auto" role="status" className={alert.kind === "approved" ? "alert-success" : "alert-warn"}>
      <p dir="auto" className="break-words">
        <b>{tr(lang, alert.kind === "approved" ? "Approved:" : "Returned:")}</b>{" "}
        <Link className="link link-action" href={`/applications/${alert.applicationId}`}>
          {alert.title}
        </Link>
      </p>
      <p dir="auto" className="mt-1 break-words">
        <b>{`${tr(lang, "Reason")}:`}</b> <span dir="auto">{alert.reason}</span>
      </p>
      <p dir="auto" className="mt-1 text-xs opacity-80">{new Date(alert.at).toLocaleString()}</p>
    </div>
  );
}

export default function StudentAlerts({
  alerts,
  collapsibleOlder = false,
  lang = "en",
}: {
  alerts: StudentAlert[];
  lang?: string;
  /** Dashboard: newest alert open, older alerts in a collapsible list. */
  collapsibleOlder?: boolean;
}) {
  if (alerts.length === 0) return null;
  const shown = collapsibleOlder ? alerts.slice(0, 1) : alerts;
  const older = collapsibleOlder ? alerts.slice(1) : [];
  return (
    <section aria-label={tr(lang, "Request alerts")} className="space-y-2">
      <h2 dir="auto" className="h-card">{tr(lang, "Request alerts")}</h2>
      {shown.map((alert) => (
        <AlertBox key={alert.id} alert={alert} lang={lang} />
      ))}
      {older.length > 0 && (
        <details>
          <summary className="link link-action text-sm">{tr(lang, "Older alerts")} ({older.length})</summary>
          <div className="mt-2 space-y-2">
            {older.map((alert) => (
              <AlertBox key={alert.id} alert={alert} lang={lang} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
