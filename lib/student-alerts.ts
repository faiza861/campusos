import { OFFICE_LABEL } from "@/lib/clearance";

export type StudentAlert = {
  id: string;
  applicationId: number;
  kind: "approved" | "returned";
  title: string;
  reason: string;
  at: Date;
};

type AlertApplication = {
  id: number;
  type: string;
  status: string;
  updatedAt: Date;
  steps?: {
    id: number;
    role: string;
    decision: string;
    comment: string | null;
    createdAt: Date;
  }[];
  clearanceSteps?: {
    id: number;
    office: string;
    status: string;
    comment: string | null;
    decidedAt: Date | null;
    updatedAt: Date;
  }[];
};

const TYPE_LABEL: Record<string, string> = {
  CHARACTER_CERTIFICATE: "Character certificate",
  MEDICAL_LEAVE_CONDONATION: "Medical leave / short-attendance condonation",
  SEMESTER_FREEZE: "Semester freeze",
  SEMESTER_WITHDRAWAL: "Semester withdrawal",
  FEE_INSTALLMENT: "Fee installment / concession",
  CLEARANCE_CERTIFICATE: "Clearance certificate",
  BONAFIDE_TRANSCRIPT: "Bonafide / transcript request",
};

/**
 * In-app student alerts derived from existing decision records.
 * No separate notification table (and therefore no production migration):
 * approval-step decisions and clearance office decisions are the source
 * of truth, including the reason/comment recorded with each decision.
 */
export function studentAlerts(apps: AlertApplication[], limit = 5): StudentAlert[] {
  const alerts: StudentAlert[] = [];
  for (const app of apps) {
    const label = TYPE_LABEL[app.type] || app.type;
    for (const step of app.steps || []) {
      if (step.decision === "APPROVE") {
        alerts.push({
          id: `approval-${step.id}`,
          applicationId: app.id,
          kind: "approved",
          title: `${label} #${app.id} approved${step.role === "ADMIN" ? " (final approval)" : ""}`,
          reason: step.comment || "Approved by the reviewer.",
          at: step.createdAt,
        });
      } else if (step.decision === "REJECT") {
        alerts.push({
          id: `approval-${step.id}`,
          applicationId: app.id,
          kind: "returned",
          title: `${label} #${app.id} returned / not approved`,
          reason: step.comment || "No reason was recorded by the reviewer.",
          at: step.createdAt,
        });
      }
    }
    for (const step of app.clearanceSteps || []) {
      const office = OFFICE_LABEL[step.office as keyof typeof OFFICE_LABEL] || step.office;
      if (step.status === "APPROVED") {
        alerts.push({
          id: `clearance-${step.id}`,
          applicationId: app.id,
          kind: "approved",
          title: `${office} part of clearance #${app.id} approved`,
          reason: step.comment || `${office} record cleared.`,
          at: step.decidedAt || step.updatedAt,
        });
      } else if (step.status === "RETURNED") {
        alerts.push({
          id: `clearance-${step.id}`,
          applicationId: app.id,
          kind: "returned",
          title: `${office} part of clearance #${app.id} returned`,
          reason: step.comment || "Please check the office record and resubmit this part.",
          at: step.decidedAt || step.updatedAt,
        });
      }
    }
  }
  return alerts
    .sort((a, b) => +new Date(b.at) - +new Date(a.at))
    .slice(0, limit);
}
