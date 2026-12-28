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
import { trackForStudent } from "../track-server";
import { assessedStudents } from "../early-warning-server";
// @ts-ignore - plain JS module
import { trackSummaryLine, TRACK_PATH } from "../track.mjs";

type SessionUser = { id: number; name: string; role: string; studentId: string | null; department: string; semester: number };

export interface PersonalResult {
  kind: "personal" | "refusal";
  /** Exact computed figures — shown verbatim and supplied to Gemini. */
  text: string;
}

const typeLabel = (t: string) => (isProcedureType(t) ? PROCEDURE_META[t].label : t);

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
  if (/\bcounsell?or\b/.test(q) || /مشیر/.test(q)) {
    const supportCase = await prisma.supportCase.findFirst({
      where: { studentId: user.id, status: { not: "CLOSED" } },
      include: { owner: { select: { name: true, role: true } } },
      orderBy: { createdAt: "desc" },
    });
    if (supportCase?.owner)
      return { kind: "personal", text: `From your records\n\nYour support contact is ${supportCase.owner.name} (${supportCase.owner.role === "COUNSELLOR" ? "Counsellor" : "Teacher"}). You can see your plan and reply under My Requests → My support.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    if (supportCase)
      return { kind: "personal", text: `From your records\n\nYour support contact is being arranged — we will let you know here and under My Requests → My support as soon as someone is assigned.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const advisor = await prisma.user.findFirst({ where: { role: "FACULTY", department: user.department }, select: { name: true } });
    return { kind: "personal", text: `From your records\n\nYou do not have a support case right now, so no counsellor is assigned to you. Your Batch Advisor is ${advisor?.name || "your department faculty"} — you can ask them for help any time.\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
  }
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
    // Stage 3: same shared derivation as the /track page, so this
    // answer matches Track My Requests exactly.
    const tracks = await trackForStudent(user);
    if (tracks.length === 0)
      return { kind: "personal", text: `From your records\n\nYou have not submitted any applications yet. You can start one under My Requests, then follow it on Track My Requests (${TRACK_PATH}).\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const shown = force === "certificate_tracking"
      ? tracks.filter((t: any) => t.download || /CERTIFICATE/.test(t.type))
      : tracks;
    if (force === "certificate_tracking" && shown.length === 0)
      return { kind: "personal", text: `From your records\n\nYou have no certificate application yet, so there is no certificate to download. To apply: open My Requests, choose New request, pick Character certificate, fill the purpose and submit. Then follow it under My Requests → My progress (${TRACK_PATH}).\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    const list = (shown.length ? shown : tracks).slice(0, 6);
    const lines = list.map((t: any) => trackSummaryLine(t, typeLabel(t.type))).join("\n");
    const pending = tracks.filter((t: any) =>
      ["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(t.status),
    ).length;
    if (force === "certificate_tracking") {
      const cert = list.find((t: any) => /CERTIFICATE/.test(t.type)) || list[0];
      if (cert?.download)
        return { kind: "personal", text: `From your records\n\nYour ${typeLabel(cert.type).toLowerCase()} is ready now — download it here: ${cert.download.href} (code ${cert.download.code}).\n${trackSummaryLine(cert, typeLabel(cert.type))}\nFollow it live under My Requests → My progress (${TRACK_PATH}).\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
      if (cert)
        return { kind: "personal", text: `From your records\n\nYour ${typeLabel(cert.type).toLowerCase()} is at this stage: ${cert.stage}, waiting with ${cert.waitingWith}.${cert.deadline ? ` The decision deadline is ${cert.deadline}.` : ""} Next step: ${cert.nextStep} Follow it live under My Requests → My progress (${TRACK_PATH}).\n\nSource: your CAMPUSOS record\n\nConfidence: High` };
    }
    return {
      kind: "personal",
      text: `From your records\n\nYour applications (most recent first):\n${lines}\n\n${pending} of these ${pending === 1 ? "is" : "are"} still awaiting a decision. Track every stage live on Track My Requests (${TRACK_PATH}).\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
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
  const wrap = (text: string): PersonalResult => ({
    kind: "personal",
    text: `From your records\n\n${text}\n\nSource: your CAMPUSOS record\n\nConfidence: High`,
  });
  // Bookings summary (topic questions): same role scope as GET /api/bookings
  // — Admin sees every booking, faculty only their own, other staff roles
  // have no bookings access. Counts come from the booking records only.
  if (/\b(bookings?|reservation)\b/.test(q) || /بکنگ/.test(q)) {
    if (!["ADMIN", "FACULTY"].includes(user.role))
      return wrap("Bookings are not part of your role, so I cannot show booking records here. Faculty and Admin manage room and lab bookings.");
    const where = user.role === "ADMIN" ? {} : { userId: user.id };
    const todayPkt = new Date(Date.now() + 5 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const [byStatus, upcoming, today] = await Promise.all([
      prisma.booking.groupBy({ by: ["status"], where, _count: { _all: true } }),
      prisma.booking.findMany({ where: { ...where, status: "CONFIRMED", date: { gte: todayPkt } }, orderBy: [{ date: "asc" }, { startTime: "asc" }], take: 3, select: { resource: true, date: true, startTime: true, endTime: true } }),
      prisma.booking.count({ where: { ...where, status: "CONFIRMED", date: todayPkt } }),
    ]);
    const counts = Object.fromEntries(byStatus.map((r) => [r.status, r._count._all]));
    const total = byStatus.reduce((sum, r) => sum + r._count._all, 0);
    const scope = user.role === "ADMIN" ? "Bookings (all records)" : "Your bookings";
    const next = upcoming.length
      ? ` Next upcoming: ${upcoming.map((b) => `${b.resource} on ${b.date} ${b.startTime}-${b.endTime}`).join("; ")}.`
      : " No upcoming confirmed bookings.";
    return wrap(`${scope}: ${total} total — ${counts.CONFIRMED || 0} confirmed, ${counts.PENDING || 0} pending${counts.CANCELLED ? `, ${counts.CANCELLED} cancelled` : ""}. ${today} confirmed booking${today === 1 ? "" : "s"} today (Pakistan time).${next} See the Bookings screen for the full list.`);
  }
  // Audit log summary: Admin only, aggregate counts (no record contents).
  if (/\b(audit|activity log)\b/.test(q) || /آڈٹ/.test(q)) {
    if (user.role !== "ADMIN")
      return wrap("The audit log is Admin only, so I cannot show it here.");
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [total, lastWeek, byAction, latest] = await Promise.all([
      prisma.auditLog.count(),
      prisma.auditLog.count({ where: { createdAt: { gte: weekAgo } } }),
      prisma.auditLog.groupBy({ by: ["action"], _count: { _all: true } }),
      prisma.auditLog.findFirst({ orderBy: { createdAt: "desc" }, select: { action: true, createdAt: true } }),
    ]);
    const top = [...byAction].sort((a, b) => b._count._all - a._count._all).slice(0, 4).map((r) => `${r.action.replace(/_/g, " ").toLowerCase()} x${r._count._all}`).join(", ");
    return wrap(`Audit log: ${total} recorded actions in total, ${lastWeek} in the last 7 days${top ? `; most common: ${top}` : ""}.${latest ? ` Latest action: ${latest.action.replace(/_/g, " ").toLowerCase()} on ${latest.createdAt.toISOString().slice(0, 10)}.` : ""} Open the Audit Log screen for actor, action and time details.`);
  }
  const feeTopic = /\b(fee|fees|overdue|dues|balance|outstanding|baqi)\b/.test(q) || /(فیس|بقایا)/.test(q);
  // Fees: only the student, Accounts and Admin may see fee data.
  if (feeTopic && !["ADMIN", "ACCOUNTS_OFFICER"].includes(user.role))
    return wrap("Fee details are only visible to the student, the Accounts office and Admin, so I cannot show them here. The Accounts clearance queue holds fee records.");
  if (feeTopic && ["ADMIN", "ACCOUNTS_OFFICER"].includes(user.role)) {
    const fees = await prisma.feeRecord.findMany({ select: { amountDue: true, amountPaid: true, status: true, dueDate: true } });
    const outstanding = fees.filter((f) => f.amountDue > f.amountPaid);
    const overdue = outstanding.filter((f) => f.status === "OVERDUE");
    const totalDue = outstanding.reduce((sum, f) => sum + f.amountDue - f.amountPaid, 0);
    return wrap(`${overdue.length} fee record${overdue.length === 1 ? " is" : "s are"} overdue; ${outstanding.length} record${outstanding.length === 1 ? " has" : "s have"} an outstanding balance, totalling PKR ${totalDue.toLocaleString()}. Follow up in the Accounts clearance queue.`);
  }

  if (user.role === "FACULTY" && /\b(need support|needing support|at[- ]?risk|support|madad)\b/.test(q) || user.role === "FACULTY" && /(مدد|سپورٹ)/.test(q)) {
    const dept = await assessedStudents({ department: user.department });
    const flagged = dept.filter((x) => x.level !== "safe");
    if (!flagged.length) return wrap(`No student in ${user.department} needs support right now under the attendance and marks rules.`);
    const lines = flagged.map((x) => `• ${x.name} (${x.studentId || "—"}) — ${x.levelLabel}: ${x.reasons.join("; ")}`).join("\n");
    return wrap(`Students in ${user.department} who need support (clear attendance/marks rules, sample marks):\n${lines}\n\nOpen Student Support to see their cases.`);
  }
  if (user.role === "COUNSELLOR" && /\b(case|cases|assigned|follow[- ]?up)\b/.test(q) || user.role === "COUNSELLOR" && /(کیس|فالو اپ)/.test(q)) {
    const cases = await prisma.supportCase.findMany({
      where: { ownerId: user.id, status: { not: "CLOSED" } },
      include: { student: { select: { name: true, studentId: true } } },
      orderBy: { nextFollowUp: "asc" },
    });
    if (!cases.length) return wrap("No open cases are assigned to you right now.");
    const lines = cases.map((c) => `• ${c.student.name} (${c.student.studentId || "—"}) — ${c.status.replace(/_/g, " ").toLowerCase()}${c.nextFollowUp ? `, next follow-up ${new Date(c.nextFollowUp).toLocaleDateString("en-GB")}` : ""}`).join("\n");
    return wrap(`Cases assigned to you:\n${lines}\n\nOpen My Cases to record contacts and plans.`);
  }
  if (user.role === "ADMIN" && /\b(bottleneck|support|pending|waiting|approval|approvals|queue|manzoori)\b/.test(q) || user.role === "ADMIN" && /(منظوری|قطار)/.test(q)) {
    const [submitted, finalApproval, clearancePending, openCases, unowned, overdueFollowUps] = await Promise.all([
      prisma.application.count({ where: { status: "SUBMITTED" } }),
      prisma.application.count({ where: { status: { in: ["FACULTY_APPROVED", "CLEARANCE_OFFICES_APPROVED"] } } }),
      prisma.application.count({ where: { status: "CLEARANCE_PENDING" } }),
      prisma.supportCase.count({ where: { status: { not: "CLOSED" } } }),
      prisma.supportCase.count({ where: { status: { not: "CLOSED" }, ownerId: null } }),
      prisma.supportCase.count({ where: { status: { not: "CLOSED" }, nextFollowUp: { lt: new Date() } } }),
    ]);
    const stages: [string, number][] = [
      ["waiting for faculty review", submitted],
      ["waiting for your final approval", finalApproval],
      ["with Library, Hostel and Accounts officers", clearancePending],
    ];
    const bottleneck = [...stages].sort((a, b) => b[1] - a[1])[0];
    return wrap(`${finalApproval} application${finalApproval === 1 ? " is" : "s are"} waiting for your final approval; ${submitted} awaiting faculty review; ${clearancePending} clearance application${clearancePending === 1 ? " is" : "s are"} with the officers. The biggest bottleneck is requests ${bottleneck[0]} (${bottleneck[1]}). Students who need support: ${openCases} open case${openCases === 1 ? "" : "s"}, ${unowned} with no owner yet, ${overdueFollowUps} overdue follow-up${overdueFollowUps === 1 ? "" : "s"}.`);
  }

  const queueAsk = (/\b(queue|pending|waiting|review|applications?|requests?|clearance|darkhwast\w*)\b/.test(q) || /(قطار|درخواست)/.test(q)) && (/\b(how many|count|my|waiting|pending|queue|kitni|kitne|meri|mere)\b/.test(q) || /(کتنی|کتنے|میری)/.test(q));
  const atRiskAsk = /\b(at[- ]?risk|below|short attendance|attendance)\b/.test(q) && /\b(how many|count|students)\b/.test(q);
  if (!queueAsk && !atRiskAsk) return null;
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
      parts.push(`${waiting} clearance part${waiting === 1 ? " is" : "s are"} waiting for your ${office.toLowerCase()} decision; ${returned} returned part${returned === 1 ? " is" : "s are"} waiting for students to fix and resubmit. Open your Clearance Queue to decide them.`);
    } else if (user.role === "FACULTY") {
      const queue = await prisma.application.findMany({
        where: { status: "SUBMITTED", applicant: { department: user.department } },
        select: { type: true },
      });
      const byType = queue.reduce<Record<string, number>>((m, a) => ((m[typeLabel(a.type)] = (m[typeLabel(a.type)] ?? 0) + 1), m), {});
      parts.push(`${queue.length} application${queue.length === 1 ? " is" : "s are"} waiting for your review in ${user.department}` +
        (queue.length ? `: ${Object.entries(byType).map(([k, v]) => `${k} ×${v}`).join(", ")}.` : "."));
    } else if (user.role === "ADMIN") {
      const [submitted, facultyApproved, clearancePending, approved, rejected, total] = await Promise.all([
        prisma.application.count({ where: { status: "SUBMITTED" } }),
        prisma.application.count({ where: { status: { in: ["FACULTY_APPROVED", "CLEARANCE_OFFICES_APPROVED"] } } }),
        prisma.application.count({ where: { status: "CLEARANCE_PENDING" } }),
        prisma.application.count({ where: { status: "APPROVED" } }),
        prisma.application.count({ where: { status: "REJECTED" } }),
        prisma.application.count(),
      ]);
      parts.push(`${facultyApproved} application${facultyApproved === 1 ? " is" : "s are"} waiting for your final approval; ${submitted} awaiting faculty review; ${clearancePending} with the officers; ${approved} approved and ${rejected} rejected of ${total} total.`);
    } else {
      return null;
    }
  }
  if (atRiskAsk && ["FACULTY", "ADMIN"].includes(user.role)) {
    const dept = await assessedStudents(user.role === "FACULTY" ? { department: user.department } : {});
    const atRisk = dept.filter((x) => x.level === "at-risk").length;
    parts.push(`${atRisk} of ${dept.length} students${user.role === "FACULTY" ? ` in ${user.department}` : ""} need support under the attendance and marks rules.`);
  }
  if (!parts.length) return null;
  return wrap(parts.join("\n"));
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
    /\b(procedure|process|steps?|rules?|policy|policies|requirements?|eligibility|condonation|installments?|in\s+parts|apply\s+for|application\s+for)\b/.test(q) ||
    /\bdo i need\b/.test(q) ||
    // Fee-policy topics are not the student's own balance.
    (/\b(transport|hostel|refund|refunded|waiver|concession|late fee)\b/.test(q) && /\b(fee|fees|dues)\b/.test(q)) ||
    /(قسط|ہاسٹل|ٹرانسپورٹ)/.test(q)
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
  // Fee access rule first for staff who may never see fees.
  if (user.role !== "STUDENT" && !["ADMIN", "ACCOUNTS_OFFICER"].includes(user.role) && /\b(fee|fees|dues|balance|owe|baqi)\b/i.test(question))
    return staffPersonal(user, question.toLowerCase());
  if (await asksAboutAnotherStudent(user, question)) return refusal(user);
  if (user.role !== "STUDENT") return staffPersonal(user, question.toLowerCase());
  if (intent === "certificate_tracking" || intent === "requests")
    return studentPersonal(user, question.toLowerCase(), intent);
  return studentPersonal(user, question.toLowerCase(), intent);
}
