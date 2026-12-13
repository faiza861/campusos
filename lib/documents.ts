import { parseDetails, type ProcedureType } from "./procedures";

// Digital document issued automatically on Department Admin /
// Registrar final approval, for EVERY approved request type. Each document
// is verifiable (QR + code + HMAC-SHA256 signature over its printed
// fields, see lib/document-signing.ts) and rendered as white paper with
// a SAMPLE, NOT VALID watermark. The certificate component prints the
// name, registration number and department ONCE, so bodies below must
// not repeat them; they refer to "the above-named student".
export interface DocumentSpec { type: string; title: string; body: string }

interface Holder { name: string; studentId: string | null; department: string; semester: number }
interface AppLike { id: number; type: string; reason: string; details: string; startDate: string | null; endDate: string | null }

export function isCertificateTitle(title: string): boolean {
  return /certificate/i.test(title);
}

export function documentFor(app: AppLike, holder: Holder, issuedIso: string): DocumentSpec {
  const d = parseDetails(app.details);
  const tail =
    app.type === "CLEARANCE_CERTIFICATE"
      ? `This document was issued under application #${app.id}, after clearance by the Library, Hostel and Accounts offices from their own records and final approval by the Department Admin / Registrar.`
      : `This document was issued under application #${app.id}, after review by the Batch Advisor / Department Faculty and final approval by the Department Admin / Registrar.`;
  const s = (k: string) => (d[k] === undefined || d[k] === "" ? "" : String(d[k]));
  switch (app.type as ProcedureType) {
    case "CHARACTER_CERTIFICATE":
      return { type: "CERTIFICATE", title: "Character Certificate",
        body: `The above-named student bears a good character and conduct during the period of study at this university. This certificate is issued for the following purpose: ${s("purpose") || app.reason}. ${tail}` };
    case "CLEARANCE_CERTIFICATE":
      return { type: "CLEARANCE", title: "Clearance Certificate",
        body: `The above-named student has been cleared by the Library, Hostel and Accounts offices on the basis of their records. No outstanding dues, books or university material are recorded against the student. Purpose: ${s("purpose") || app.reason}. ${tail}` };
    case "BONAFIDE_TRANSCRIPT": {
      const kind = s("documentKind") || "Bonafide certificate";
      const title = kind.toLowerCase().includes("transcript") && !kind.toLowerCase().includes("bonafide")
        ? "Transcript Request Approval Letter" : "Bonafide Certificate";
      return { type: "BONAFIDE", title,
        body: title.includes("Transcript")
          ? `The request for an official transcript (${s("copies") || "1"} cop${s("copies") === "1" ? "y" : "ies"}), for the following purpose: ${s("purpose") || app.reason}, has been approved. The official transcript will be issued through the Controller of Examinations for completed semesters, subject to all dues being cleared. ${tail}`
          : `The above-named student is a bona fide student of this university. This certificate is issued for the following purpose: ${s("purpose") || app.reason}. ${tail}` };
    }
    case "MEDICAL_LEAVE_CONDONATION":
      return { type: "MEDICAL_LEAVE", title: "Medical Leave Approval Letter",
        body: `Medical leave and short-attendance condonation have been approved for the period ${app.startDate || "stated in the application"} to ${app.endDate || "stated in the application"}, on the basis of medical certificate reference ${s("medicalCertificateRef") || "provided with the application"}. Attendance at the time of submission was ${s("attendanceAtSubmission") || "as recorded"}% (80% is required to earn credit). The absence is recorded as authorised for condonation consideration; eligibility to sit the Terminal examination remains subject to the 80% attendance rule and the discretion of the Head of Department. ${tail}` };
    case "SEMESTER_FREEZE":
      return { type: "SEMESTER_FREEZE", title: "Semester Freeze Approval Letter",
        body: `A semester freeze has been approved for semester ${s("semesterToFreeze") || holder.semester}${s("intendedReturnSemester") ? `, with an intended return in ${s("intendedReturnSemester")}` : ""}. The student's seat will be held, and dues already paid will be rolled over and adjusted in the semester of return. ${tail}` };
    case "SEMESTER_WITHDRAWAL":
      return { type: "SEMESTER_WITHDRAWAL", title: "Semester Withdrawal Letter",
        body: `Withdrawal from all courses of the current semester (semester ${holder.semester}) has been approved. A WD (withdrawn) grade will be recorded on the transcript for every course of this semester. The semester fee will not be rolled over or refunded, as acknowledged by the student in the application. ${tail}` };
    case "FEE_INSTALLMENT":
      return { type: "FEE_INSTALLMENT", title: "Fee Installment Approval Letter",
        body: `A fee installment plan has been approved: PKR ${Number(s("amount") || 0).toLocaleString("en-PK")} is to be paid in ${s("installments") || "2"} installments${s("proposedPaymentDate") ? `, with the first payment proposed for ${s("proposedPaymentDate")}` : ""}. Each installment must be paid by its due date through the Accounts office or the university payment portal. Unpaid fees will block the examination admit card. ${tail}` };
    default:
      return { type: "DOCUMENT", title: "Approval Letter",
        body: `The following request has been approved: ${app.reason}. ${tail}` };
  }
}
