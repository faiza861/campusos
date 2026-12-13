// Personal-record answers for the AI assistant, computed from the database
// for the signed-in user only. A student can only ever get their own
// attendance / fees / request status / timetable; faculty get their review
// queue counts; admin gets aggregate counts. Asking about another named
// student is refused for every role (admin included — aggregates only).
import { prisma } from "../prisma";
import { attendanceSummary } from "../student-record";
// @ts-ignore - plain JS module
import { summariseAttendance } from "../attendance.mjs";
import { ATTENDANCE_THRESHOLD, PROCEDURE_META, isProcedureType } from "../procedures";

type SessionUser = { id: number; name: string; role: string; studentId: string | null; department: string; semester: number };

export interface PersonalResult {
  kind: "personal" | "refusal";
  /** Exact computed figures — shown verbatim and supplied to Gemini. */
  text: string;
}

const typeLabel = (t: string) => (isProcedureType(t) ? PROCEDURE_META[t].label : t);
const STATUS_TEXT: Record<string, string> = {
  SUBMITTED: "awaiting Batch Advisor / Department Faculty review",
  FACULTY_APPROVED: "awaiting Department Admin / Registrar final approval",
  CLEARANCE_PENDING: "with the Library, Hostel and Accounts officers (each deciding their own part)",
  CLEARANCE_OFFICES_APPROVED: "offices cleared, awaiting Registrar final approval",
  APPROVED: "approved",
  REJECTED: "rejected",
};

async function asksAboutAnotherStudent(user: SessionUser, q: string): Promise<boolean> {
  const lower = ` ${q.toLowerCase()} `;
  if (/\b(another|other) student/.test(lower)) return true;
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", NOT: { id: user.id } },
    select: { name: true, studentId: true },
  });
  return students.some(
    (s) =>
      lower.includes(s.name.toLowerCase()) ||
      (s.studentId !== null && lower.includes(s.studentId.toLowerCase())),
  );
}

function refusal(user: SessionUser): PersonalResult {
  return {
    kind: "refusal",
    text:
      `From your records\n\nI can only answer about ${user.role === "STUDENT" ? "your own record" : "your own queue and aggregate counts"} — I cannot disclose another student's attendance, fees, or applications to anyone through the assistant` +
      `${user.role === "ADMIN" ? " (admins get aggregate counts here; individual records stay in the authorised dashboards)" : ""}. ` +
      `Ask me about ${user.role === "STUDENT" ? "your attendance, fees, request status, or timetable" : "how many applications are waiting, or aggregate at-risk counts"} instead.\n\nConfidence: High`,
  };
}

async function studentPersonal(user: SessionUser, q: string, force?: string): Promise<PersonalResult | null> {
  // Own-record markers in English, Roman Urdu and Urdu script:
  // "meri fees kitni baqi hai?", "میری حاضری کتنی ہے؟" are personal.
  const mine = /\b(my|mine|i|me|meri|mera|mere|mujhe)\b/.test(q) || /(میری|میرا|میرے|مجھے)/.test(q);
  if (force === "attendance" || (/\b(attendance|hazri)\b/.test(q) || /حاضری/.test(q)) && (mine || /eligible|credit|exam/.test(q) && /\bam i\b/.test(q))) {
    const att = await attendanceSummary(user.id);
    if (att.pct === null)
      return { kind: "personal", text: `From your records\n\nNo attendance records are on file for you yet, ${user.name}. The credit rule requires at least ${ATTENDANCE_THRESHOLD}% attendance in each course.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const lines = att.perCourse.map((c) => {
      const parts = [c.lecture ? `lecture ${c.lecture.attended}/${c.lecture.total} (${c.lecture.pctExact}%)` : null, c.lab ? `lab ${c.lab.attended}/${c.lab.total} (${c.lab.pctExact}%)` : null].filter(Boolean).join(", ");
      return `• ${c.course}: ${parts}`;
    }).join("\n");
    const warn = att.warnings.map((w) => `${w.course} ${w.kind} is ${w.pctExact}% — attend the next ${w.classesNeeded} in a row to reach ${ATTENDANCE_THRESHOLD}%`).join("; ");
    return {
      kind: "personal",
      text:
        `From your records\n\nYour attendance overall average is ${att.pct}% (${att.attended} of ${att.total} classes). Course-wise:\n${lines}\n\n` +
        (att.belowThreshold
          ? `Warning: ${warn}. The ${ATTENDANCE_THRESHOLD}% rule applies to every lecture and lab, even if your overall average is above it. If the shortfall is medical, apply for medical leave / short-attendance condonation with your medical certificate.`
          : `Every lecture and lab is at or above the ${ATTENDANCE_THRESHOLD}% required to earn credit — keep it there.`) +
        `\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
    };
  }
  if (force === "my_fees" || (/\b(fee|fees|dues|balance|owe|paid|payable|challan|baqi)\b/.test(q) || /(فیس|باقی)/.test(q)) && mine) {
    const fees = await prisma.feeRecord.findMany({ where: { userId: user.id }, orderBy: { id: "desc" } });
    if (fees.length === 0)
      return { kind: "personal", text: `From your records\n\nNo fee record is on file for you yet.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const lines = fees
      .map((f) => `• ${f.semester}: paid PKR ${f.amountPaid.toLocaleString()} of PKR ${f.amountDue.toLocaleString()} — balance PKR ${(f.amountDue - f.amountPaid).toLocaleString()}, status ${f.status}, due ${f.dueDate}`)
      .join("\n");
    const balance = fees.reduce((s, f) => s + f.amountDue - f.amountPaid, 0);
    return {
      kind: "personal",
      text: `From your records\n\n${lines}\n\nYour total outstanding balance is PKR ${balance.toLocaleString()}${balance > 0 ? ". Unpaid fees block the exam admit card; you can apply for a fee installment under My Requests." : " — nothing to pay."}\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
    };
  }
  if (force === "requests" || force === "certificate_tracking" || (/\b(request|requests|application|applications|status|pending|approved|certificate|darkhwast)\b/.test(q) || /درخواست/.test(q)) && mine) {
    const apps = await prisma.application.findMany({
      where: { applicantId: user.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: { documents: { select: { verificationCode: true } } },
    });
    if (apps.length === 0)
      return { kind: "personal", text: `From your records\n\nYou have not submitted any applications yet. You can start one under My Requests.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const lines = apps
      .map(
        (a) =>
          `• #${a.id} ${typeLabel(a.type)} — ${STATUS_TEXT[a.status] ?? a.status}${a.deadline ? ` (decision deadline ${new Date(a.deadline).toLocaleDateString()})` : ""}${a.documents[0] ? ` — certificate code ${a.documents[0].verificationCode}` : ""}`,
      )
      .join("\n");
    const pending = apps.filter((a) =>
      ["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(a.status),
    ).length;
    return {
      kind: "personal",
      text: `From your records\n\nYour applications (most recent first):\n${lines}\n\n${pending} of these ${pending === 1 ? "is" : "are"} still awaiting a decision.\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
    };
  }
  if (force === "timetable" || /\b(timetable|classes|schedule|lectures?)\b/.test(q) && (mine || /\btoday\b/.test(q))) {
    const days = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    const today = days[new Date().getDay()];
    const day = /\b(tomorrow|kal)\b/.test(q) || /کل/.test(q) ? days[(new Date().getDay() + 1) % 7] : today;
    const entries = await prisma.timetableEntry.findMany({ where: { day }, orderBy: { startTime: "asc" } });
    if (entries.length === 0)
      return { kind: "personal", text: `From your records\n\nNo classes are scheduled on ${day} in the campus timetable. Classes run Monday to Friday.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const lines = entries.map((e) => `• ${e.startTime}–${e.endTime} ${e.course} (${e.room}${e.teacher ? `, ${e.teacher}` : ""})`).join("\n");
    return {
      kind: "personal",
      text: `From your records\n\nYour ${day} classes:\n${lines}\n\nSource: your CAMPUSOS record (campus timetable)\n\nConfidence: High`,
    };
  }
  return null;
}

async function staffPersonal(user: SessionUser, q: string): Promise<PersonalResult | null> {
  const queueAsk = /\b(queue|pending|waiting|review|applications?|requests?)\b/.test(q) && /\b(how many|count|my|waiting|pending|queue)\b/.test(q);
  const atRiskAsk = /\b(at[- ]?risk|below|short attendance|attendance)\b/.test(q) && /\b(how many|count|students)\b/.test(q);
  const feeAsk = user.role === "ADMIN" && /\b(fee|fees|overdue|dues)\b/.test(q) && /\b(how many|count|total|students)\b/.test(q);
  if (!queueAsk && !atRiskAsk && !feeAsk) return null;

  const parts: string[] = [];
  if (queueAsk) {
    if (user.role.endsWith("_OFFICER")) {
      const office = user.role.replace("_OFFICER", "");
      const waiting = await prisma.clearanceStep.count({
        where: { office, status: "PENDING", application: { status: "CLEARANCE_PENDING" } },
      });
      const returned = await prisma.clearanceStep.count({
        where: { office, status: "RETURNED", application: { status: "CLEARANCE_PENDING" } },
      });
      parts.push(
        `${waiting} clearance part${waiting === 1 ? " is" : "s are"} waiting for your ${office.toLowerCase()} decision; ${returned} returned part${returned === 1 ? " is" : "s are"} waiting for students to fix and resubmit.`,
      );
    } else if (user.role === "FACULTY") {
      const queue = await prisma.application.findMany({ where: { status: "SUBMITTED" }, select: { type: true } });
      const byType = queue.reduce<Record<string, number>>((m, a) => ((m[typeLabel(a.type)] = (m[typeLabel(a.type)] ?? 0) + 1), m), {});
      parts.push(
        `${queue.length} application${queue.length === 1 ? " is" : "s are"} waiting for Batch Advisor / Department Faculty review (step 1)` +
          (queue.length ? `: ${Object.entries(byType).map(([k, v]) => `${k} ×${v}`).join(", ")}.` : "."),
      );
    } else {
      const [submitted, facultyApproved, clearancePending, approved, rejected, total] = await Promise.all([
        prisma.application.count({ where: { status: "SUBMITTED" } }),
        prisma.application.count({
          where: { status: { in: ["FACULTY_APPROVED", "CLEARANCE_OFFICES_APPROVED"] } },
        }),
        prisma.application.count({ where: { status: "CLEARANCE_PENDING" } }),
        prisma.application.count({ where: { status: "APPROVED" } }),
        prisma.application.count({ where: { status: "REJECTED" } }),
        prisma.application.count(),
      ]);
      parts.push(
        `${facultyApproved} application${facultyApproved === 1 ? " is" : "s are"} waiting for your Department Admin / Registrar final approval; ${submitted} awaiting Batch Advisor / Department Faculty review; ${clearancePending} clearance application${clearancePending === 1 ? " is" : "s are"} with the Library, Hostel and Accounts officers; ${approved} approved and ${rejected} rejected of ${total} total.`,
      );
    }
  }
  if (atRiskAsk) {
    const rows = await prisma.attendanceRecord.findMany({ select: { userId: true, courseCode: true, courseName: true, teacher: true, lectureAttended: true, lectureTotal: true, labAttended: true, labTotal: true } });
    const per = new Map<number, typeof rows>();
    for (const r of rows) { const a = per.get(r.userId) ?? []; a.push(r); per.set(r.userId, a); }
    const atRisk = [...per.values()].filter((rs) => summariseAttendance(rs).belowThreshold).length;
    parts.push(`${atRisk} of ${per.size} students with attendance records have a lecture or lab below the ${ATTENDANCE_THRESHOLD}% credit threshold (aggregate count only).`);
  }
  if (feeAsk) {
    const fees = await prisma.feeRecord.findMany({ select: { amountDue: true, amountPaid: true, status: true } });
    const outstanding = fees.filter((f) => f.amountDue > f.amountPaid);
    const totalDue = outstanding.reduce((s, f) => s + f.amountDue - f.amountPaid, 0);
    parts.push(`${outstanding.length} fee record${outstanding.length === 1 ? " has" : "s have"} an outstanding balance, totalling PKR ${totalDue.toLocaleString()} (aggregate only).`);
  }
  return {
    kind: "personal",
    text: `From your records\n\n${parts.join("\n")}\n\nSource: your CAMPUSOS record (scoped counts)\n\nConfidence: High`,
  };
}

/**
 * How-to / policy intent: the student is asking how something works, not
 * for their own figures — even when the question says "my" ("How can I get
 * my character certificate?", "Can I pay my fees in parts?", "What happens
 * if my attendance is short?"). These route to sample-policy retrieval.
 * Direct personal-value questions ("What is my attendance?", "How much do
 * I owe?", "Status of my application?") do not match and stay personal.
 */
export function isPolicyIntent(q: string): boolean {
  return (
    /\bhow\s+(can|do|does|to)\b/.test(q) ||
    /\bwhat\s+(happens|if)\b/.test(q) ||
    /\bcan\s+i\s+(pay|apply|get|obtain|freeze|withdraw|book|request|submit|appeal|change|transfer)\b/.test(q) ||
    /\bwho\s+(will\s+)?(approve|approves|decide|decides|review|reviews)\b/.test(q) ||
    /\b(kaise|kese|kaisay|tareeqa|tariqa)\b/.test(q) ||
    /(کیسے|طریقہ)/.test(q) ||
    /\b(am\s+i|are\s+students?|is\s+it)\s+(allowed|eligible|possible|permitted)\b/.test(q) ||
    /\b(procedure|process|steps?|rules?|policy|policies|requirements?|eligibility|condonation|installments?|in\s+parts|apply\s+for|application\s+for)\b/.test(q)
  );
}

/** Returns a personal/refusal result, or null for a general policy question. */
export async function personalAnswer(user: SessionUser, question: string): Promise<PersonalResult | null> {
  const q = question.toLowerCase();
  const personalTopic = /\b(attendance|hazri|fee|fees|baqi|dues|balance|request|requests|application|applications|darkhwast|status|timetable|classes|schedule)\b/.test(q) || /(حاضری|فیس|باقی|درخواست)/.test(q);
  if (personalTopic && (await asksAboutAnotherStudent(user, question))) return refusal(user);
  if (user.role === "STUDENT") {
    if (isPolicyIntent(q)) return null; // how-to question -> sample policies
    return studentPersonal(user, q);
  }
  return staffPersonal(user, q);
}

/**
 * Stage 2: answer a classified personal intent from the signed-in user's
 * own record only. The classifier never supplies a user id; this function
 * only ever queries by session user.id. Other-student asks are refused.
 */
export async function personalForIntent(user: SessionUser, intent: string, question: string): Promise<PersonalResult | null> {
  if (await asksAboutAnotherStudent(user, question)) return refusal(user);
  if (user.role !== "STUDENT") return staffPersonal(user, question.toLowerCase());
  if (intent === "certificate_tracking") {
    const apps = await prisma.application.findMany({
      where: { applicantId: user.id }, orderBy: { createdAt: "desc" }, take: 6,
      include: { documents: { select: { verificationCode: true, title: true } } },
    });
    const issued = apps.filter((a) => a.documents.length > 0);
    const pending = apps.filter((a) => a.documents.length === 0 && ["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(a.status));
    const lines: string[] = [];
    for (const a of issued) lines.push(`• ${a.documents[0].title} — issued, certificate code ${a.documents[0].verificationCode}. Anyone can check it on the Verify page (/verify).`);
    for (const a of pending) lines.push(`• ${typeLabel(a.type)} — not issued yet: ${STATUS_TEXT[a.status] ?? a.status}${a.deadline ? ` (decision deadline ${new Date(a.deadline).toLocaleDateString()})` : ""}.`);
    return {
      kind: "personal",
      text: `From your records\n\n${lines.length ? lines.join("\n") : "You have no issued certificates and no pending certificate requests yet. Apply under My Requests → New Request."}\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
    };
  }
  return studentPersonal(user, question.toLowerCase(), intent);
}
