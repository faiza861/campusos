import { parseDetails, type ProcedureType } from "./procedures";
import { UNIVERSITY_CAMPUS } from "./branding.mjs";

// Digital document issued automatically on Department Admin /
// Registrar final approval, for EVERY approved request type. Each document
// is verifiable (QR + code + HMAC-SHA256 signature over its printed
// fields, see lib/document-signing.ts) and rendered as white paper with
// a SAMPLE, NOT VALID watermark. The certificate component prints
// the certifying line + name/reg/department once, so bodies below
// must NOT repeat that phrase.
export interface DocumentSpec { type: string; title: string; body: string }

interface Holder { name: string; studentId: string | null; department: string; semester: number }
interface AppLike { id: number; type: string; reason: string; details: string; startDate: string | null; endDate: string | null }

export function documentFor(app: AppLike, holder: Holder, issuedIso: string): DocumentSpec {
  const d = parseDetails(app.details);
  const who = `${holder.name} (${holder.studentId || "registration no. on record"}), Department of ${holder.department}, semester ${holder.semester}, ${UNIVERSITY_CAMPUS}`;
  const tail =
    app.type === "CLEARANCE_CERTIFICATE"
      ? `Issued ${issuedIso} under application #${app.id} after Library, Hostel and Accounts clearance from office records and Department Admin / Registrar final approval.`
      : `Issued ${issuedIso} under application #${app.id} after Batch Advisor / Department Faculty review and Department Admin / Registrar final approval.`;
  const s = (k: string) => (d[k] === undefined || d[k] === "" ? "" : String(d[k]));
  switch (app.type as ProcedureType) {
    case "CHARACTER_CERTIFICATE":
      return { type: "CERTIFICATE", title: "Character Certificate",
        body: `${holder.name} bears a good character and conduct during the period of study at this campus. This certificate is issued for: ${s("purpose") || app.reason}. ${tail}` };
    case "CLEARANCE_CERTIFICATE":
      return { type: "CLEARANCE", title: "Clearance Certificate",
        body: `${holder.name} has been cleared by the Library, Hostel and Accounts offices from their records, with no outstanding dues, books or material recorded against the student. Purpose: ${s("purpose") || app.reason}. ${tail}` };
    case "BONAFIDE_TRANSCRIPT": {
      const kind = s("documentKind") || "Bonafide certificate";
      const title = kind.toLowerCase().includes("transcript") && !kind.toLowerCase().includes("bonafide")
        ? "Transcript Request Approval Letter" : "Bonafide Certificate";
      return { type: "BONAFIDE", title,
        body: `${holder.name} is a bona fide student of this campus. Document approved: ${kind} (${s("copies") || "1"} cop${s("copies") === "1" ? "y" : "ies"}), for: ${s("purpose") || app.reason}. ${title.includes("Transcript") ? "The official transcript will be issued through the Controller of Examinations for completed semesters with dues cleared. " : ""}${tail}` };
    }
    case "MEDICAL_LEAVE_CONDONATION":
      return { type: "MEDICAL_LEAVE", title: "Medical Leave Approval Letter",
        body: `Medical leave / short-attendance condonation is approved for ${who}, for the period ${app.startDate || ""} to ${app.endDate || ""}, on the basis of medical certificate reference: ${s("medicalCertificateRef")}. Attendance at submission: ${s("attendanceAtSubmission") || "on record"}% (80% required to earn credit). The absence is recorded as authorised for condonation consideration; exam eligibility remains subject to the 80% attendance rule and HOD discretion. ${tail}` };
    case "SEMESTER_FREEZE":
      return { type: "SEMESTER_FREEZE", title: "Semester Freeze Approval Letter",
        body: `Semester freeze is approved for ${who}, for semester ${s("semesterToFreeze") || holder.semester}${s("intendedReturnSemester") ? `, with intended return in ${s("intendedReturnSemester")}` : ""}. The student's seat is held and dues already paid will be rolled over and adjusted in the returning semester. ${tail}` };
    case "SEMESTER_WITHDRAWAL":
      return { type: "SEMESTER_WITHDRAWAL", title: "Semester Withdrawal Letter",
        body: `Semester withdrawal is approved for ${who}, for the current semester (semester ${holder.semester}). A WD (withdrawn) grade will be recorded on the transcript for every course of this semester, and the semester fee is not rolled over or refunded, as acknowledged by the student. ${tail}` };
    case "FEE_INSTALLMENT":
      return { type: "FEE_INSTALLMENT", title: "Fee Installment Approval Letter",
        body: `Fee installment plan is approved for ${who}: PKR ${Number(s("amount") || 0).toLocaleString("en-PK")} to be paid in ${s("installments") || "2"} installments${s("proposedPaymentDate") ? `, first payment proposed ${s("proposedPaymentDate")}` : ""}. Unpaid fees block the exam admit card; please pay each installment by its due date at the accounts office / payment portal. ${tail}` };
    default:
      return { type: "DOCUMENT", title: "Approval Letter",
        body: `The request of ${who} is approved: ${app.reason}. ${tail}` };
  }
}
