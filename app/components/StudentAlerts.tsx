import Link from "next/link";
import type { StudentAlert } from "@/lib/student-alerts";

function AlertBox({ alert }: { alert: StudentAlert }) {
  return (
    <div role="status" className={alert.kind === "approved" ? "alert-success" : "alert-warn"}>
      <p className="break-words">
        <b>{alert.kind === "approved" ? "Approved:" : "Returned:"}</b>{" "}
        <Link className="link link-action" href={`/applications/${alert.applicationId}`}>
          {alert.title}
        </Link>
      </p>
      <p className="mt-1 break-words">
        <b>Reason:</b> {alert.reason}
      </p>
      <p className="mt-1 text-xs opacity-80">{new Date(alert.at).toLocaleString()}</p>
    </div>
  );
}

export default function StudentAlerts({
  alerts,
  collapsibleOlder = false,
}: {
  alerts: StudentAlert[];
  /** Dashboard: newest alert open, older alerts in a collapsible list. */
  collapsibleOlder?: boolean;
}) {
  if (alerts.length === 0) return null;
  const shown = collapsibleOlder ? alerts.slice(0, 1) : alerts;
  const older = collapsibleOlder ? alerts.slice(1) : [];
  return (
    <section aria-label="Request alerts" className="space-y-2">
      <h2 className="h-card">Request alerts</h2>
      {shown.map((alert) => (
        <AlertBox key={alert.id} alert={alert} />
      ))}
      {older.length > 0 && (
        <details>
          <summary className="link link-action text-sm">Older alerts ({older.length})</summary>
          <div className="mt-2 space-y-2">
            {older.map((alert) => (
              <AlertBox key={alert.id} alert={alert} />
            ))}
          </div>
        </details>
      )}
    </section>
  );
}
