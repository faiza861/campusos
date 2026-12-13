// Server-only helpers computing a student's own record from the database:
// attendance (against the 80% credit rule), fee balance, and the
// required-information verification checklist for a character certificate.
// Used by the application form/detail pages and the AI assistant's
// personal-record answers. Always scoped to one user id by the caller.
import { prisma } from "./prisma";
import { ATTENDANCE_THRESHOLD } from "./procedures";
// @ts-ignore - plain JS module with unit tests
import { summariseAttendance } from "./attendance.mjs";

export interface AttendanceComponent {
  kind: "lecture" | "lab";
  attended: number;
  total: number;
  pct: number;
  pctExact: number;
  belowThreshold: boolean;
  classesNeeded: number;
}
export interface AttendanceWarning {
  courseCode: string; courseName: string; course: string; kind: "lecture" | "lab";
  attended: number; total: number; pct: number; pctExact: number; classesNeeded: number; label: string;
}
export interface AttendanceSummary {
  pct: number | null; // overall average across all components, rounded
  attended: number;
  total: number;
  perCourse: {
    courseCode: string; courseName: string; teacher: string; course: string;
    lecture: AttendanceComponent | null; lab: AttendanceComponent | null; belowThreshold: boolean;
  }[];
  warnings: AttendanceWarning[];
  belowThreshold: boolean; // ANY lecture/lab component below 80%
}

export async function attendanceSummary(userId: number): Promise<AttendanceSummary> {
  const rows = await prisma.attendanceRecord.findMany({ where: { userId }, orderBy: { courseCode: "asc" } });
  return summariseAttendance(rows) as AttendanceSummary;
}

export interface ChecklistItem {
  label: string;
  ok: boolean;
  detail: string;
}

/**
 * Character-certificate required-information verification, computed from the
 * database where possible: enrolment record, dues cleared, discipline hold.
 * There is no disciplinary-hold table, so that item honestly reports what the
 * CAMPUSOS record shows (no hold on file) rather than inventing a clearance.
 */
export async function characterCertificateChecklist(userId: number): Promise<ChecklistItem[]> {
  const [user, fees, att] = await Promise.all([
    prisma.user.findUnique({ where: { id: userId } }),
    prisma.feeRecord.findMany({ where: { userId }, orderBy: { id: "desc" } }),
    attendanceSummary(userId),
  ]);
  if (!user) return [];
  const balance = fees.reduce((s, f) => s + (f.amountDue - f.amountPaid), 0);
  return [
    {
      label: "Enrolment verified",
      ok: Boolean(user.studentId),
      detail: user.studentId
        ? `${user.name} · ${user.studentId} · ${user.department} · Semester ${user.semester}`
        : "No registration number on record — the Department Admin / Registrar office must complete the enrolment record first.",
    },
    {
      label: "Dues cleared",
      ok: balance <= 0,
      detail:
        fees.length === 0
          ? "No fee record on file — accounts clearance to be confirmed by the accounts office."
          : balance <= 0
            ? `Fee balance PKR 0 (${fees[0].semester} fully paid).`
            : `Outstanding balance PKR ${balance.toLocaleString()} — dues must be cleared before the certificate is issued.`,
    },
    {
      label: "Discipline record",
      ok: true,
      detail: "No disciplinary hold is recorded against this student in CAMPUSOS; the Batch Advisor / Department Faculty confirms conduct at review.",
    },
    {
      label: `Attendance (informational, ${ATTENDANCE_THRESHOLD}% credit rule)`,
      ok: !att.belowThreshold,
      detail:
        att.pct === null
          ? "No attendance records on file."
          : `${att.pct}% overall average (${att.attended}/${att.total} classes)${att.belowThreshold ? ` — below ${ATTENDANCE_THRESHOLD}% in: ${att.warnings.map((w) => `${w.course} ${w.kind} ${w.pctExact}%`).join(", ")}; the HOD may ask about this at review.` : ` — every lecture and lab at or above ${ATTENDANCE_THRESHOLD}%.`}`,
    },
  ];
}
