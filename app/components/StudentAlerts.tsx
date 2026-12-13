import Link from "next/link";
import type { StudentAlert } from "@/lib/student-alerts";

export default function StudentAlerts({ alerts }: { alerts: StudentAlert[] }) {
  if (alerts.length === 0) return null;
  return (
    <section aria-label="Request alerts" className="space-y-2">
      <h2 className="h-card">Request alerts</h2>
      {alerts.map((alert) => (
        <div
          key={alert.id}
          role="status"
          className={alert.kind === "approved" ? "alert-success" : "alert-warn"}
        >
          <p className="break-words">
            <b>{alert.kind === "approved" ? "Approved:" : "Returned:"}</b>{" "}
            <Link className="link link-action" href={`/applications/${alert.applicationId}`}>
              {alert.title}
            </Link>
          </p>
          <p className="mt-1 break-words">
            <b>Reason:</b> {alert.reason}
          </p>
          <p className="mt-1 text-xs opacity-80">
            {new Date(alert.at).toLocaleString()}
          </p>
        </div>
      ))}
    </section>
  );
}
