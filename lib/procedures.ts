// CAMPUSOS v5 — realistic university procedures (shared metadata + validation).
// Pure module (no Prisma / server imports) so the client form, the API route
// and the detail page all use exactly the same type definitions and rules.
// There is deliberately NO generic "leave" application: a short absence needs
// no application (attendance simply drops); a long/medical break, a semester
// freeze and a semester withdrawal are separate procedures with their own
// eligibility rules, sample demonstration rules.

export const ATTENDANCE_THRESHOLD = 80; // % attendance required to earn credit

export const PROCEDURE_TYPES = [
  "CHARACTER_CERTIFICATE",
  "MEDICAL_LEAVE_CONDONATION",
  "SEMESTER_FREEZE",
  "SEMESTER_WITHDRAWAL",
  "FEE_INSTALLMENT",
  "CLEARANCE_CERTIFICATE",
  "BONAFIDE_TRANSCRIPT",
] as const;
export type ProcedureType = (typeof PROCEDURE_TYPES)[number];

export interface ProcedureMeta {
  label: string;
  short: string;
  description: string;
  /** Named approval chain shown in the UI. */
  chain: [string, string];
  /** Working days allowed for the full decision (drives the deadline). */
  deadlineDays: number;
  /** Eligibility / consequence notes shown on the form before submitting. */
  guidance: string[];
}

export const PROCEDURE_META: Record<ProcedureType, ProcedureMeta> = {
  CHARACTER_CERTIFICATE: {
    label: "Character certificate",
    short: "Character certificate",
    description:
      "Certificate of conduct and enrolment, issued as a digitally verifiable document (QR code + verification code + HMAC-SHA256 signature).",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 3,
    guidance: [
      "Your enrolment, dues and discipline record are checked from the demo records before approval (see the checklist below).",
      "State the purpose (e.g. job application, scholarship, visa) — it is recorded on the application.",
      "Processing takes up to 3 working days after final approval.",
    ],
  },
  MEDICAL_LEAVE_CONDONATION: {
    label: "Medical leave / short-attendance condonation",
    short: "Medical leave / condonation",
    description:
      "For a long medical break, or to request condonation of short attendance on medical grounds. A short absence of a day or two needs no application — attendance simply drops.",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 5,
    guidance: [
      `You must maintain at least ${ATTENDANCE_THRESHOLD}% attendance in each course to earn credit and sit the Terminal exam.`,
      "A medical certificate reference (hospital / registered doctor, certificate no. and date) is required — bring the original to the department office.",
      "Condonation is discretionary: approval records the absence as authorised but does not guarantee exam eligibility.",
    ],
  },
  SEMESTER_FREEZE: {
    label: "Semester freeze",
    short: "Semester freeze",
    description:
      "Pause your studies for one semester and rejoin with the next intake. Your seat is held and dues already paid are rolled over to the semester you return in.",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 7,
    guidance: [
      "Eligible from the 2nd semester onwards — a first-semester student cannot freeze.",
      "Apply before the commencement of the semester you want to freeze.",
      "Dues already paid are rolled over (adjusted) to your returning semester; they are not refunded.",
    ],
  },
  SEMESTER_WITHDRAWAL: {
    label: "Semester withdrawal",
    short: "Semester withdrawal",
    description:
      "Withdraw from all courses of the current semester. This is different from a freeze: the semester is recorded as withdrawn and the fee is not carried forward.",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 5,
    guidance: [
      "The last date to withdraw is before the Mid examinations.",
      "Warning: a “WD” (withdrawn) grade is recorded on your transcript for every course of this semester.",
      "The semester fee is NOT rolled over and is not refunded on withdrawal.",
    ],
  },
  FEE_INSTALLMENT: {
    label: "Fee installment / concession",
    short: "Fee installment",
    description:
      "Request to pay the semester fee in installments, or a concession on documented financial grounds.",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 5,
    guidance: [
      "State the amount you need to spread (PKR) and the reason; supporting documents may be asked for by the accounts office.",
      "Unpaid fees block the exam admit card, so apply before the fee deadline.",
    ],
  },
  CLEARANCE_CERTIFICATE: {
    label: "Clearance certificate",
    short: "Clearance certificate",
    description:
      "No-dues clearance decided separately by the Library, Hostel and Accounts officers from their own records, required before the degree / final transcript is issued.",
    chain: ["Library, Hostel and Accounts officers (parallel)", "Department Admin / Registrar final approval"],
    deadlineDays: 5,
    guidance: [
      "There is nothing to self-declare: each office checks its own records — Library (books issued/returned and fines), Hostel (room and dues; day scholars are not applicable) and Accounts (fee balance).",
      "An unpaid fee balance blocks Accounts clearance and the certificate until the Accounts officer records the payment. The certificate is issued only after all three offices approve and the Registrar gives final approval.",
    ],
  },
  BONAFIDE_TRANSCRIPT: {
    label: "Bonafide / transcript request",
    short: "Bonafide / transcript",
    description:
      "Bonafide certificate (proof of enrolment) or an official transcript, issued through the Controller of Examinations.",
    chain: ["Batch Advisor / Department Faculty review", "Department Admin / Registrar final approval"],
    deadlineDays: 5,
    guidance: [
      "State the purpose (e.g. bank account, scholarship, higher studies).",
      "Transcripts are issued only for completed semesters with dues cleared.",
    ],
  },
};

export function isProcedureType(t: unknown): t is ProcedureType {
  return typeof t === "string" && (PROCEDURE_TYPES as readonly string[]).includes(t);
}

/** Unambiguous pre-v5 names are normalised; generic LEAVE is refused. */
const ALIASES: Record<string, ProcedureType> = {
  CERTIFICATE: "CHARACTER_CERTIFICATE",
  FEE: "FEE_INSTALLMENT",
  CLEARANCE: "CLEARANCE_CERTIFICATE",
};
export function normaliseType(t: unknown): ProcedureType | null {
  if (isProcedureType(t)) return t;
  if (typeof t === "string" && ALIASES[t]) return ALIASES[t];
  return null;
}

export type Details = Record<string, string | number | boolean>;

export function parseDetails(json: string | null | undefined): Details {
  if (!json) return {};
  try {
    const v = JSON.parse(json);
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Details) : {};
  } catch {
    return {};
  }
}

const DETAIL_LABELS: Record<string, string> = {
  purpose: "Purpose",
  copies: "Copies requested",
  medicalCertificateRef: "Medical certificate reference",
  coursesAffected: "Course(s) affected",
  attendanceAtSubmission: "Attendance overall average at submission",
  attendanceWarnings: "Below 80% (course-wise)",
  semesterToFreeze: "Semester to freeze",
  intendedReturnSemester: "Intended return semester",
  duesRolloverAcknowledged: "Dues rollover acknowledged",
  beforeCommencementDeclared: "Declared: applying before commencement",
  beforeMidtermDeclared: "Declared: applying before the Mid",
  wdAcknowledged: "WD transcript warning acknowledged",
  feeNotRolledOverAcknowledged: "Fee not rolled over acknowledged",
  amount: "Amount to spread (PKR)",
  installments: "Installments requested",
  proposedPaymentDate: "Proposed first payment date",
  documentKind: "Document requested",
};

export function detailRows(details: Details): [string, string][] {
  return Object.entries(details)
    .filter(([, v]) => v !== "" && v !== undefined && v !== null)
    .map(([k, v]) => [
      DETAIL_LABELS[k] || k,
      v === true ? "Yes" : v === false ? "No" : k === "attendanceAtSubmission" ? `${v}%` : String(v),
    ]);
}

export interface ValidationContext {
  /** Applicant's current semester (User.semester). */
  semester: number;
  /** Applicant's attendance overall average %, or null if no records. */
  attendancePct: number | null;
  /** Course-wise components below 80% (lecture/lab), for the record. */
  attendanceWarnings?: string[];
}

export interface ValidatedApplication {
  type: ProcedureType;
  reason: string;
  details: Details;
  startDate: string | null;
  endDate: string | null;
  deadlineDays: number;
}

const str = (v: unknown) => (typeof v === "string" ? v.trim() : v == null ? "" : String(v).trim());
const truthy = (v: unknown) => v === true || v === "true" || v === "on" || v === "yes";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Server-side eligibility validation for one procedure submission.
 * `body` is the raw request JSON; per-type fields may arrive nested under
 * `details` or flat at the top level. Returns a clear 400 message or the
 * normalised application to store.
 */
export function validateApplication(
  body: Record<string, unknown>,
  ctx: ValidationContext,
): { error: string } | { value: ValidatedApplication } {
  const rawType = str(body.type);
  if (rawType === "LEAVE") {
    return {
      error:
        "There is no generic leave application. A short absence needs no application (attendance simply drops); for a long or medical break use “Medical leave / short-attendance condonation”, or “Semester freeze” / “Semester withdrawal” for a whole semester.",
    };
  }
  const type = normaliseType(rawType);
  if (!type) {
    return {
      error: `Invalid application type. Choose one of: ${PROCEDURE_TYPES.map((t) => PROCEDURE_META[t].label).join(", ")}.`,
    };
  }
  const nested = (body.details && typeof body.details === "object" ? body.details : {}) as Record<string, unknown>;
  const d: Record<string, unknown> = { ...body, ...nested };
  const reason = str(d.reason ?? d.purpose).slice(0, 1000);
  const details: Details = {};
  let startDate: string | null = null;
  let endDate: string | null = null;

  const needReason = (what = "reason") =>
    reason.length >= 3 ? null : `Please give a ${what} (at least a few words) for this ${PROCEDURE_META[type].label.toLowerCase()} application.`;

  switch (type) {
    case "CHARACTER_CERTIFICATE": {
      const purpose = str(d.purpose ?? d.reason);
      if (purpose.length < 3) return { error: "Please state the purpose of the character certificate (e.g. job application, scholarship, visa)." };
      details.purpose = purpose.slice(0, 300);
      const copies = Number(d.copies ?? 1);
      if (!Number.isInteger(copies) || copies < 1 || copies > 5) return { error: "Copies requested must be between 1 and 5." };
      details.copies = copies;
      break;
    }
    case "MEDICAL_LEAVE_CONDONATION": {
      const err = needReason("medical reason");
      if (err) return { error: err };
      startDate = str(d.startDate);
      endDate = str(d.endDate);
      if (!DATE_RE.test(startDate) || !DATE_RE.test(endDate))
        return { error: "Please give the start and end dates of the medical break (YYYY-MM-DD)." };
      const span = (Date.parse(endDate) - Date.parse(startDate)) / 86_400_000;
      if (Number.isNaN(span) || span < 0) return { error: "The end date must be on or after the start date." };
      if (span > 120)
        return { error: "A medical break longer than 120 days is handled as a semester freeze or withdrawal — please apply under one of those procedures instead." };
      const ref = str(d.medicalCertificateRef);
      if (ref.length < 3)
        return { error: "A medical certificate reference is required (hospital / registered doctor, certificate number and date). Bring the original to the department office." };
      details.medicalCertificateRef = ref.slice(0, 300);
      if (str(d.coursesAffected)) details.coursesAffected = str(d.coursesAffected).slice(0, 300);
      if (ctx.attendancePct !== null) details.attendanceAtSubmission = ctx.attendancePct;
      if (ctx.attendanceWarnings?.length) details.attendanceWarnings = ctx.attendanceWarnings.join("; ");
      break;
    }
    case "SEMESTER_FREEZE": {
      if (ctx.semester < 2)
        return {
          error: `Semester freeze is available from the 2nd semester onwards. Your record shows semester ${ctx.semester}, so you are not eligible to freeze yet — please contact your Batch Advisor / Department Faculty if this record is wrong.`,
        };
      const err = needReason();
      if (err) return { error: err };
      if (!truthy(d.beforeCommencementDeclared))
        return { error: "Semester freeze must be applied for before the commencement of the semester. Please confirm you are applying before commencement." };
      if (!truthy(d.duesRolloverAcknowledged))
        return { error: "Please acknowledge that dues already paid will be rolled over to your returning semester (not refunded)." };
      details.semesterToFreeze = Number(d.semesterToFreeze) || ctx.semester;
      if (str(d.intendedReturnSemester)) details.intendedReturnSemester = str(d.intendedReturnSemester).slice(0, 60);
      details.beforeCommencementDeclared = true;
      details.duesRolloverAcknowledged = true;
      break;
    }
    case "SEMESTER_WITHDRAWAL": {
      const err = needReason();
      if (err) return { error: err };
      if (!truthy(d.beforeMidtermDeclared))
        return { error: "Semester withdrawal is only allowed before the Mid examinations. Please confirm you are applying before the midterm; after the midterm, contact the Department Admin / Registrar office." };
      if (!truthy(d.wdAcknowledged) || !truthy(d.confirmWithdrawal))
        return {
          error:
            "Please confirm you understand the consequences: a “WD” (withdrawn) grade will appear on your transcript for every course this semester, and the semester fee will not be rolled over or refunded.",
        };
      details.beforeMidtermDeclared = true;
      details.wdAcknowledged = true;
      details.feeNotRolledOverAcknowledged = true;
      break;
    }
    case "FEE_INSTALLMENT": {
      const amount = Number(d.amount);
      if (!Number.isFinite(amount) || amount <= 0)
        return { error: "Please give the amount (PKR) you need to pay in installments." };
      if (amount > 1_000_000) return { error: "That amount is larger than a semester fee — please check the figure (PKR)." };
      const err = needReason();
      if (err) return { error: err };
      details.amount = Math.round(amount);
      const installments = Number(d.installments ?? 2);
      if (!Number.isInteger(installments) || installments < 2 || installments > 4)
        return { error: "Installments requested must be between 2 and 4." };
      details.installments = installments;
      if (str(d.proposedPaymentDate)) {
        if (!DATE_RE.test(str(d.proposedPaymentDate))) return { error: "Proposed first payment date must be YYYY-MM-DD." };
        details.proposedPaymentDate = str(d.proposedPaymentDate);
      }
      break;
    }
    case "CLEARANCE_CERTIFICATE": {
      // No self-declared library/hostel/accounts checkboxes: any such
      // fields in the request are ignored and never stored. Each office
      // decides from its own records (FeeRecord / LibraryRecord /
      // HostelRecord) in the parallel clearance steps.
      details.purpose = (str(d.purpose ?? d.reason) || "Degree issuance").slice(0, 300);
      break;
    }
    case "BONAFIDE_TRANSCRIPT": {
      const kind = str(d.documentKind || "BONAFIDE").toUpperCase();
      if (!["BONAFIDE", "TRANSCRIPT", "BOTH"].includes(kind))
        return { error: "Document requested must be a bonafide certificate, a transcript, or both." };
      const purpose = str(d.purpose ?? d.reason);
      if (purpose.length < 3) return { error: "Please state the purpose (e.g. bank account, scholarship, higher studies)." };
      details.documentKind = kind === "BOTH" ? "Bonafide + transcript" : kind === "TRANSCRIPT" ? "Transcript" : "Bonafide certificate";
      details.purpose = purpose.slice(0, 300);
      const copies = Number(d.copies ?? 1);
      if (!Number.isInteger(copies) || copies < 1 || copies > 5) return { error: "Copies requested must be between 1 and 5." };
      details.copies = copies;
      break;
    }
  }

  return {
    value: {
      type,
      reason: reason || str(details.purpose) || PROCEDURE_META[type].label,
      details,
      startDate,
      endDate,
      deadlineDays: PROCEDURE_META[type].deadlineDays,
    },
  };
}

/** Decision deadline = N working days from `from` (weekends skipped). */
export function workingDayDeadline(days: number, from: Date = new Date()): Date {
  const d = new Date(from);
  let added = 0;
  while (added < days) {
    d.setDate(d.getDate() + 1);
    if (d.getDay() !== 0 && d.getDay() !== 6) added++;
  }
  return d;
}
