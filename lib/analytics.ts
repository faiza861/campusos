import { prisma } from "./prisma";
import { forecastNext, forecastWorkload, demandAndRisk } from "./forecast";
import { buildWeeklyTrends } from "./trends";
// @ts-ignore - plain JS module
import { summariseAttendance } from "./attendance.mjs";
import { callGemini } from "./ai/gemini";
import { PROMPT_VERSION } from "./ai/prompt";
import { sha256 } from "./auth";
// @ts-ignore - plain .mjs validator, unit-tested directly by scripts/test.mjs
import { validateInsight } from "./ai/insight-validate.mjs";
// @ts-ignore - plain JS module with unit tests
import { assessStudent, countsByCourse, countsByDepartment, emptyCounts, EARLY_WARNING_RULES } from "./early-warning.mjs";

/**
 * CAMPUSOS analytics — single source of truth.
 * Every number shown on /analytics, returned by /api/analytics and quoted by
 * /api/ai/bottlenecks is computed here, live from the database, at request
 * time. The AI insight (Gemini when a key is configured, otherwise a
 * deterministic offline narrative) may only quote numbers from
 * `insightNumbers`; Gemini output is validated against that set and rejected
 * in favour of the deterministic text if it contains any other number.
 */

export const ATTENDANCE_THRESHOLD_PCT = 80; // Sample policy: 80% attendance to earn credit
export const BOOKABLE_START_MIN = 8 * 60; // bookable day 08:00–16:00
export const BOOKABLE_END_MIN = 16 * 60;
export const BOOKABLE_HOURS_PER_DAY = (BOOKABLE_END_MIN - BOOKABLE_START_MIN) / 60;

export const APPLICATION_TYPE_LABEL: Record<string, string> = {
  CHARACTER_CERTIFICATE: "Character certificate",
  MEDICAL_LEAVE_CONDONATION: "Medical leave / condonation",
  SEMESTER_FREEZE: "Semester freeze",
  SEMESTER_WITHDRAWAL: "Semester withdrawal",
  FEE_INSTALLMENT: "Fee installment",
  CLEARANCE_CERTIFICATE: "Clearance certificate",
  BONAFIDE_TRANSCRIPT: "Bonafide / transcript",
  // Legacy types (pre-v5 records, if any remain):
  LEAVE: "Leave (legacy)",
  FEE: "Fee / installment (legacy)",
  CLEARANCE: "Clearance (legacy)",
  CERTIFICATE: "Character certificate (legacy)",
};
export const KNOWN_APPLICATION_TYPES = [
  "CHARACTER_CERTIFICATE",
  "MEDICAL_LEAVE_CONDONATION",
  "SEMESTER_FREEZE",
  "SEMESTER_WITHDRAWAL",
  "FEE_INSTALLMENT",
  "CLEARANCE_CERTIFICATE",
  "BONAFIDE_TRANSCRIPT",
];
export const APPLICATION_STATUSES = [
  "SUBMITTED",
  "FACULTY_APPROVED",
  "CLEARANCE_PENDING",
  "CLEARANCE_OFFICES_APPROVED",
  "APPROVED",
  "REJECTED",
];
export const PENDING_STATUSES = [
  "SUBMITTED",
  "FACULTY_APPROVED",
  "CLEARANCE_PENDING",
  "CLEARANCE_OFFICES_APPROVED",
];

/** Bookable resources by type. Equipment is a first-class resource type. */
export const RESOURCE_CATALOGUE: { resource: string; resourceType: "ROOM" | "LAB" | "EQUIPMENT" }[] = [
  { resource: "Lab 1", resourceType: "LAB" },
  { resource: "Lab 2", resourceType: "LAB" },
  { resource: "Lab 3", resourceType: "LAB" },
  { resource: "Room 204", resourceType: "ROOM" },
  { resource: "Room 301", resourceType: "ROOM" },
  { resource: "Projector — Room 204", resourceType: "EQUIPMENT" },
  { resource: "Projector — Room 301", resourceType: "EQUIPMENT" },
  { resource: "Portable PA system", resourceType: "EQUIPMENT" },
  { resource: "Document camera — Lab 1", resourceType: "EQUIPMENT" },
];

/** True-replacement kind: a lab replaces a lab, a projector a projector.
 *  Different equipment (projector vs PA system vs document camera) is
 *  never suggested as a replacement for each other. */
export function resourceKind(resource: string): string {
  if (/^lab\b/i.test(resource)) return "LAB";
  if (/^room\b/i.test(resource)) return "ROOM";
  if (/projector/i.test(resource)) return "PROJECTOR";
  if (/\bpa system\b|speaker|microphone/i.test(resource)) return "PA_SYSTEM";
  if (/document camera|camera/i.test(resource)) return "DOCUMENT_CAMERA";
  return resource.toLowerCase();
}

export function inferResourceType(resource: string): string {
  const known = RESOURCE_CATALOGUE.find((r) => r.resource === resource);
  if (known) return known.resourceType;
  if (/^lab\b/i.test(resource)) return "LAB";
  if (/^room\b/i.test(resource)) return "ROOM";
  return "EQUIPMENT";
}

const round1 = (n: number) => Math.round(n * 10) / 10;
const round2 = (n: number) => Math.round(n * 100) / 100;
const pct = (part: number, whole: number) => (whole > 0 ? round1((part / whole) * 100) : 0);
function median(values: number[]): number {
  if (!values.length) return 0;
  const s = [...values].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
function toMin(t: string): number {
  const [h, m] = String(t).split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

export interface ResourceUtilisation {
  resource: string;
  resourceType: string;
  bookingCount: number;
  bookedHours: number;
  utilisationPct: number; // bookedHours / (windowWeekdays * bookable hours per day)
}

/**
 * Booking utilisation per resource over the observed booking window
 * (earliest→latest confirmed booking date; weekdays only, minimum 1 day).
 * Catalogue resources with no bookings are included at 0% so optimisation
 * suggestions can point at genuinely idle capacity.
 */
export function bookingUtilisation(
  bookings: { resource: string; resourceType: string; date: string; startTime: string; endTime: string }[],
) {
  const dates = bookings.map((b) => b.date).filter(Boolean).sort();
  let windowWeekdays = 1;
  let windowStart: string | null = null;
  let windowEnd: string | null = null;
  if (dates.length) {
    windowStart = dates[0];
    windowEnd = dates[dates.length - 1];
    const start = new Date(`${windowStart}T00:00:00Z`);
    const end = new Date(`${windowEnd}T00:00:00Z`);
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && end >= start) {
      let count = 0;
      for (let d = new Date(start); d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
        const day = d.getUTCDay();
        if (day >= 1 && day <= 5) count++;
      }
      windowWeekdays = Math.max(1, count);
    }
  }
  const capacityHoursPerResource = windowWeekdays * BOOKABLE_HOURS_PER_DAY;

  const byResource = new Map<string, ResourceUtilisation>();
  for (const r of RESOURCE_CATALOGUE) {
    byResource.set(r.resource, { resource: r.resource, resourceType: r.resourceType, bookingCount: 0, bookedHours: 0, utilisationPct: 0 });
  }
  for (const b of bookings) {
    const entry =
      byResource.get(b.resource) ??
      { resource: b.resource, resourceType: b.resourceType || inferResourceType(b.resource), bookingCount: 0, bookedHours: 0, utilisationPct: 0 };
    entry.bookingCount += 1;
    entry.bookedHours = round1(entry.bookedHours + Math.max(0, toMin(b.endTime) - toMin(b.startTime)) / 60);
    byResource.set(b.resource, entry);
  }
  const resources = [...byResource.values()]
    .map((r) => ({ ...r, utilisationPct: pct(r.bookedHours, capacityHoursPerResource) }))
    .sort((a, b) => b.bookedHours - a.bookedHours || a.resource.localeCompare(b.resource));

  // Booked hours by start-hour slot, to find the quietest suitable slot.
  const slotHours = new Map<number, number>();
  for (let h = BOOKABLE_START_MIN / 60; h < BOOKABLE_END_MIN / 60; h++) slotHours.set(h, 0);
  for (const b of bookings) {
    const h = Math.floor(toMin(b.startTime) / 60);
    if (slotHours.has(h)) slotHours.set(h, round1((slotHours.get(h) || 0) + Math.max(0, toMin(b.endTime) - toMin(b.startTime)) / 60));
  }
  const slots = [...slotHours.entries()].map(([hour, bookedHours]) => ({
    slot: `${String(hour).padStart(2, "0")}:00`,
    bookedHours,
  }));
  const leastUsedSlot = [...slots].sort((a, b) => a.bookedHours - b.bookedHours || a.slot.localeCompare(b.slot))[0];
  const busiestSlot = [...slots].sort((a, b) => b.bookedHours - a.bookedHours || a.slot.localeCompare(b.slot))[0];

  const byType = ["LAB", "ROOM", "EQUIPMENT"].map((resourceType) => {
    const rows = resources.filter((r) => r.resourceType === resourceType);
    const bookedHours = round1(rows.reduce((s, r) => s + r.bookedHours, 0));
    return {
      resourceType,
      resourceCount: rows.length,
      bookingCount: rows.reduce((s, r) => s + r.bookingCount, 0),
      bookedHours,
      utilisationPct: pct(bookedHours, capacityHoursPerResource * Math.max(1, rows.length)),
    };
  });

  const busiest = resources[0] ?? null;
  const leastUsed = [...resources].sort((a, b) => a.bookedHours - b.bookedHours || a.resource.localeCompare(b.resource))[0] ?? null;
  const suggestions: string[] = [];
  // Same-kind rule: a resource may only ever be suggested as an alternative
  // for another resource of the SAME kind (lab for a lab, room for a room,
  // equipment for equipment). Equipment is never suggested to replace a
  // room or lab; with no suitable same-kind alternative, no resource
  // suggestion is made at all.
  const sameTypeIdle = busiest
    ? resources
        .filter((r) => resourceKind(r.resource) === resourceKind(busiest.resource) && r.resource !== busiest.resource)
        .sort((a, b) => a.bookedHours - b.bookedHours)[0]
    : undefined;
  const sameKindIdleResource =
    busiest && sameTypeIdle && busiest.bookedHours > sameTypeIdle.bookedHours ? sameTypeIdle : null;
  if (busiest && leastUsed && busiest.resource !== leastUsed.resource) {
    if (sameTypeIdle && busiest.bookedHours > sameTypeIdle.bookedHours) {
      suggestions.push(
        `${busiest.resource} is the most booked resource at ${busiest.bookedHours} booked hours (${busiest.utilisationPct}% of bookable time in the window), while ${sameTypeIdle.resource} has only ${sameTypeIdle.bookedHours} booked hours (${sameTypeIdle.utilisationPct}%). Offer ${sameTypeIdle.resource} first for new ${busiest.resourceType.toLowerCase()} bookings to balance load.`,
      );
    }
    suggestions.push(
      `The quietest start slot is ${leastUsedSlot.slot} with ${leastUsedSlot.bookedHours} booked hours starting then, versus ${busiestSlot.bookedHours} booked hours starting at ${busiestSlot.slot}. Steering flexible bookings to ${leastUsedSlot.slot} spreads demand across the day.`,
    );
    if (leastUsed.bookedHours === 0 && resourceKind(leastUsed.resource) === resourceKind(busiest.resource)) {
      suggestions.push(`${leastUsed.resource} (${leastUsed.resourceType.toLowerCase()}) has 0 bookings in the window — it is idle ${leastUsed.resourceType.toLowerCase()} capacity that can absorb overflow ${leastUsed.resourceType.toLowerCase()} bookings from ${busiest.resource}.`);
    }
  }

  return {
    windowStart,
    windowEnd,
    windowWeekdays,
    bookableHoursPerDay: BOOKABLE_HOURS_PER_DAY,
    capacityHoursPerResource,
    totalBookings: bookings.length,
    totalBookedHours: round1(resources.reduce((s, r) => s + r.bookedHours, 0)),
    resources,
    byType,
    slots,
    leastUsedSlot,
    busiestSlot,
    busiestResource: busiest,
    leastUsedResource: leastUsed,
    sameKindIdleResource,
    suggestions,
  };
}

/** Least-used resource of a type that is free for the requested slot (for conflict responses). */
export function leastUsedFreeAlternative(
  bookings: { resource: string; resourceType: string; date: string; startTime: string; endTime: string }[],
  resourceType: string,
  date: string,
  startTime: string,
  endTime: string,
  excludeResource: string,
) {
  const utilisation = bookingUtilisation(bookings);
  const busy = new Set(
    bookings
      .filter((b) => b.date === date && toMin(startTime) < toMin(b.endTime) && toMin(endTime) > toMin(b.startTime))
      .map((b) => b.resource),
  );
  const candidates = utilisation.resources
    .filter((r) => r.resourceType === resourceType && resourceKind(r.resource) === resourceKind(excludeResource) && r.resource !== excludeResource && !busy.has(r.resource))
    .sort((a, b) => a.bookedHours - b.bookedHours || a.resource.localeCompare(b.resource));
  return candidates[0] ?? null;
}

export async function computeAnalytics(now = new Date()) {
  const [apps, attendance, fees, bookings, timetable, history, documentsIssued, noticesCount, marks, supportActions, studentUsers] = await Promise.all([
    prisma.application.findMany({
      include: {
        applicant: { select: { id: true, name: true, department: true, studentId: true } },
        steps: { orderBy: { createdAt: "asc" } },
        clearanceSteps: { orderBy: { id: "asc" } },
      },
      orderBy: { createdAt: "asc" },
    }),
    prisma.attendanceRecord.findMany({ include: { user: { select: { id: true, name: true, studentId: true } } } }),
    prisma.feeRecord.findMany({ include: { user: { select: { id: true, name: true, studentId: true } } } }),
    prisma.booking.findMany({ where: { status: "CONFIRMED" }, orderBy: { date: "asc" } }),
    prisma.timetableEntry.findMany(),
    prisma.weeklyWorkload.findMany({ orderBy: { weekIndex: "asc" } }),
    prisma.document.count(),
    prisma.notice.count(),
    prisma.marksRecord.findMany(),
    prisma.supportAction.findMany({ orderBy: { actionDate: "desc" } }),
    prisma.user.findMany({ where: { role: "STUDENT" }, select: { id: true, name: true, studentId: true, department: true } }),
  ]);
  const nowMs = now.getTime();
  const HOUR = 3600 * 1000;
  const DAY = 24 * HOUR;

  // --- Applications by type / status -------------------------------------
  const byStatusCounts: Record<string, number> = {};
  for (const a of apps) byStatusCounts[a.status] = (byStatusCounts[a.status] || 0) + 1;
  const byStatus = APPLICATION_STATUSES.map((status) => ({
    status,
    count: byStatusCounts[status] || 0,
    pctOfTotal: pct(byStatusCounts[status] || 0, apps.length),
  }));
  for (const [status, count] of Object.entries(byStatusCounts)) {
    if (!APPLICATION_STATUSES.includes(status)) byStatus.push({ status, count, pctOfTotal: pct(count, apps.length) });
  }
  const typeKeys = [...KNOWN_APPLICATION_TYPES, ...new Set(apps.map((a) => a.type).filter((t) => !KNOWN_APPLICATION_TYPES.includes(t)))];
  const byType = typeKeys.map((type) => {
    const rows = apps.filter((a) => a.type === type);
    return {
      type,
      label: APPLICATION_TYPE_LABEL[type] || type,
      count: rows.length,
      pending: rows.filter((a) => PENDING_STATUSES.includes(a.status)).length,
      approved: rows.filter((a) => a.status === "APPROVED").length,
      rejected: rows.filter((a) => a.status === "REJECTED").length,
    };
  });

  const pendingApps = apps.filter((a) => PENDING_STATUSES.includes(a.status));
  const decidedApps = apps.filter((a) => a.status === "APPROVED" || a.status === "REJECTED");
  const approvedCount = byStatusCounts["APPROVED"] || 0;

  // --- Approval turnaround (from ApprovalStep timestamps) -----------------
  const firstStepHours: number[] = [];
  const finalDecisionHours: number[] = [];
  const facultyStageHours: number[] = [];
  const adminStageHours: number[] = [];
  for (const a of apps) {
    const created = new Date(a.createdAt).getTime();
    const decisionTimes = [
      ...a.steps.map((step) => new Date(step.createdAt).getTime()),
      ...a.clearanceSteps
        .filter((step) => step.decidedAt)
        .map((step) => new Date(step.decidedAt as Date).getTime()),
    ].sort((x, y) => x - y);
    if (!decisionTimes.length) continue;
    firstStepHours.push(Math.max(0, (decisionTimes[0] - created) / HOUR));
    if (!a.steps.length) continue;
    let prev = created;
    for (const step of a.steps) {
      const t = new Date(step.createdAt).getTime();
      if (step.role === "FACULTY") facultyStageHours.push(Math.max(0, (t - created) / HOUR));
      if (step.role === "ADMIN") adminStageHours.push(Math.max(0, (t - prev) / HOUR));
      prev = t;
    }
    if (a.status === "APPROVED" || a.status === "REJECTED") {
      finalDecisionHours.push(Math.max(0, (new Date(a.steps[a.steps.length - 1].createdAt).getTime() - created) / HOUR));
    }
  }
  // Displayed at 0.1 h precision; a recorded decision never displays as
  // 0 h (a sub-0.05 h decision rounds up to the 0.1 h minimum shown).
  const displayHours = (v: number) => Math.max(0.1, round1(v));
  const summariseHours = (values: number[]) => ({
    sampleSize: values.length,
    avgHours: values.length ? displayHours(values.reduce((s, v) => s + v, 0) / values.length) : 0,
    medianHours: values.length ? displayHours(median(values)) : 0,
    minHours: values.length ? displayHours(Math.min(...values)) : 0,
    maxHours: values.length ? displayHours(Math.max(...values)) : 0,
  });
  const turnaround = {
    firstResponse: summariseHours(firstStepHours),
    finalDecision: summariseHours(finalDecisionHours),
    facultyStage: summariseHours(facultyStageHours),
    adminStage: summariseHours(adminStageHours),
    note: "Submission → recorded decision timestamps (0.1 h precision, 0.1 h minimum).",
  };

  // --- Pending aging + deadline breaches ----------------------------------
  const agingBuckets = [
    { label: "0–1 days", minDays: 0, maxDays: 1, count: 0 },
    { label: "1–3 days", minDays: 1, maxDays: 3, count: 0 },
    { label: "3–7 days", minDays: 3, maxDays: 7, count: 0 },
    { label: "Over 7 days", minDays: 7, maxDays: Infinity, count: 0 },
  ];
  const pendingDetail = pendingApps
    .map((a) => {
      const ageDays = round1(Math.max(0, (nowMs - new Date(a.createdAt).getTime()) / DAY));
      const bucket = agingBuckets.find((b) => ageDays >= b.minDays && ageDays < b.maxDays) ?? agingBuckets[agingBuckets.length - 1];
      bucket.count += 1;
      return {
        id: a.id,
        type: a.type,
        typeLabel: APPLICATION_TYPE_LABEL[a.type] || a.type,
        status: a.status,
        applicant: a.applicant.name,
        department: a.applicant.department,
        ageDays,
        deadline: a.deadline ? new Date(a.deadline).toISOString() : null,
        deadlineBreached: a.deadline ? new Date(a.deadline).getTime() < nowMs : false,
        dueWithin48Hours: a.deadline ? new Date(a.deadline).getTime() >= nowMs && new Date(a.deadline).getTime() - nowMs <= 48 * HOUR : false,
      };
    })
    .sort((x, y) => y.ageDays - x.ageDays);
  const deadlineBreaches = pendingDetail.filter((p) => p.deadlineBreached);
  const pendingByDepartment: Record<string, number> = {};
  for (const a of pendingApps) pendingByDepartment[a.applicant.department] = (pendingByDepartment[a.applicant.department] || 0) + 1;
  const pending = {
    count: pendingApps.length,
    awaitingFaculty: byStatusCounts["SUBMITTED"] || 0,
    awaitingClearanceOffices: byStatusCounts["CLEARANCE_PENDING"] || 0,
    awaitingFinalApproval:
      (byStatusCounts["FACULTY_APPROVED"] || 0) +
      (byStatusCounts["CLEARANCE_OFFICES_APPROVED"] || 0),
    olderThan3Days: pendingDetail.filter((p) => p.ageDays > 3).length,
    agingBuckets: agingBuckets.map(({ label, count }) => ({ label, count })),
    oldest: pendingDetail.slice(0, 10),
    deadlineBreachCount: deadlineBreaches.length,
    deadlineBreaches,
    dueWithin48HoursCount: pendingDetail.filter((p) => p.dueWithin48Hours).length,
    byDepartment: pendingByDepartment,
  };

  // --- Attendance risk: ANY lecture/lab component below 80% -------------
  const rowsByStudent = new Map<number, typeof attendance>();
  for (const r of attendance) { const a = rowsByStudent.get(r.userId) ?? []; a.push(r); rowsByStudent.set(r.userId, a); }
  const students = [...rowsByStudent.entries()].map(([userId, rows]) => {
    const sum = summariseAttendance(rows);
    return {
      userId, name: rows[0].user.name, studentId: rows[0].user.studentId,
      attended: sum.attended, total: sum.total,
      pct: sum.pct === null ? 0 : round1((sum.attended / sum.total) * 100), // overall average
      atRisk: sum.belowThreshold,
      warnings: sum.warnings,
    };
  }).sort((a, b) => a.pct - b.pct);
  const courseRisk = students.flatMap((st) => st.warnings.map((w: any) => ({
    userId: st.userId, name: st.name, studentId: st.studentId,
    course: w.course, courseCode: w.courseCode, kind: w.kind,
    attended: w.attended, total: w.total, pct: w.pctExact,
    classesNeededToReachThreshold: w.classesNeeded,
  }))).sort((a, b) => a.pct - b.pct);
  const attendanceSummary = {
    thresholdPct: ATTENDANCE_THRESHOLD_PCT,
    studentsTracked: students.length,
    averagePct: students.length ? round1(students.reduce((s, x) => s + x.pct, 0) / students.length) : 0,
    atRiskCount: students.filter((s) => s.atRisk).length,
    atRiskStudents: students.filter((s) => s.atRisk),
    students,
    courseRiskCount: courseRisk.length,
    courseRisk,
  };

  // --- Fees ----------------------------------------------------------------
  const feeDue = fees.reduce((s, f) => s + f.amountDue, 0);
  const feePaid = fees.reduce((s, f) => s + f.amountPaid, 0);
  const overdueRows = fees.filter((f) => f.status === "OVERDUE" && f.amountDue - f.amountPaid > 0);
  const feesSummary = {
    records: fees.length,
    totalDue: feeDue,
    totalPaid: feePaid,
    outstanding: feeDue - feePaid,
    collectionRatePct: pct(feePaid, feeDue),
    overdueCount: overdueRows.length,
    overdueAmount: overdueRows.reduce((s, f) => s + (f.amountDue - f.amountPaid), 0),
    overdue: overdueRows.map((f) => ({
      id: f.id,
      name: f.user.name,
      studentId: f.user.studentId,
      semester: f.semester,
      amountDue: f.amountDue,
      amountPaid: f.amountPaid,
      outstanding: f.amountDue - f.amountPaid,
      dueDate: f.dueDate,
      status: f.status,
    })),
    unpaidCount: fees.filter((f) => f.amountDue - f.amountPaid > 0).length,
  };

  // Reason beside each at-risk student, from real records only.
  const atRiskWithReasons = attendanceSummary.atRiskStudents.map((st) => {
    const reasons: string[] = [`Attendance ${st.pct}% overall average; below ${ATTENDANCE_THRESHOLD_PCT}% in ${(st as any).warnings.map((w: any) => `${w.course} ${w.kind} ${w.pctExact}%`).join(", ")}`];
    const feeOutstanding = fees
      .filter((f) => f.userId === st.userId && f.amountDue - f.amountPaid > 0)
      .reduce((sum, f) => sum + (f.amountDue - f.amountPaid), 0);
    if (feeOutstanding > 0) reasons.push(`PKR ${feeOutstanding.toLocaleString("en-US")} fee outstanding`);
    const pendingCount = pendingApps.filter((a) => a.applicantId === st.userId).length;
    if (pendingCount > 0) reasons.push(`${pendingCount} pending request${pendingCount === 1 ? "" : "s"}`);
    return { ...st, reasons, reason: reasons.join(" · ") };
  });
  attendanceSummary.atRiskStudents = atRiskWithReasons as typeof attendanceSummary.atRiskStudents;

  // --- Booking utilisation + timetable room load ---------------------------
  const utilisation = bookingUtilisation(bookings);
  const roomLoadMap = new Map<string, number>();
  for (const e of timetable) {
    roomLoadMap.set(e.room, round1((roomLoadMap.get(e.room) || 0) + Math.max(0, toMin(e.endTime) - toMin(e.startTime)) / 60));
  }
  const timetableRoomLoad = [...roomLoadMap.entries()]
    .map(([room, scheduledHoursPerWeek]) => ({
      room,
      scheduledHoursPerWeek,
      utilisationPct: pct(scheduledHoursPerWeek, 5 * BOOKABLE_HOURS_PER_DAY),
    }))
    .sort((a, b) => b.scheduledHoursPerWeek - a.scheduledHoursPerWeek);

  // --- Workload forecast + overcrowding ------------------------------------
  const historyValues = history.map((h) => h.applications);
  const fc = forecastNext(historyValues, 4);
  // Period-aware candidate (trend + Admission/Registration/Exam/Regular
  // offsets) backtested against the straight line on held-back simulated
  // weeks; adopted only on a clear win (see lib/forecast.mjs).
  const fw = forecastWorkload(history, 4);
  const periodGroups = new Map<string, number[]>();
  for (const h of history) periodGroups.set(h.period, [...(periodGroups.get(h.period) || []), h.applications]);
  const periodAverages = [...periodGroups.entries()]
    .map(([period, values]) => ({ period, weeks: values.length, avgApplications: round1(values.reduce((s, v) => s + v, 0) / values.length) }))
    .sort((a, b) => b.avgApplications - a.avgApplications);
  const historyAvg = historyValues.length ? round1(historyValues.reduce((s, v) => s + v, 0) / historyValues.length) : 0;
  const historyPeak = historyValues.length ? Math.max(...historyValues) : 0;
  const forecast = fw.forecast.map((f) => {
    const applications = f.applications;
    // Demand-level label by the simulated-history period whose average it is
    // closest to — a similarity label, not a claim about the calendar. The
    // assumed period itself comes from the simulated cycle (lib/forecast.mjs).
    // Demand label must agree with the week's assumed period: a Regular
    // week is never labelled "Exam-level demand" just because its
    // forecast value is numerically closest to the Exam average.
    const nearest = periodAverages.find((p) => p.period === f.period) ?? null;
    const weekDemand = demandAndRisk(applications, historyAvg, historyPeak);
    return {
      weekOffset: f.weekOffset,
      label: `Forecast week ${f.weekOffset}`,
      applications,
      period: f.period,
      explanation: f.explanation,
      demandLevel: weekDemand.demandLevel,
      nearestPeriod: nearest?.period ?? null,
      nearestPeriodAvg: nearest?.avgApplications ?? null,
    };
  });
  const forecastPeak = forecast.length ? Math.max(...forecast.map((f) => f.applications)) : 0;
  const forecastPeakWeek = forecast.find((f) => f.applications === forecastPeak) ?? null;
  const forecastLow = forecast.length ? Math.min(...forecast.map((f) => f.applications)) : 0;
  const forecastLowWeek = forecast.find((f) => f.applications === forecastLow) ?? null;
  const peakPctAboveAverage = historyAvg > 0 ? round1(((forecastPeak - historyAvg) / historyAvg) * 100) : 0;
  // Same derivation as the demand level, so card labels always agree.
  const peakDemandRisk = demandAndRisk(forecastPeak, historyAvg, historyPeak);
  const overcrowdingRisk = peakDemandRisk.risk;
  const peakPerWorkingDay = round1(forecastPeak / 5);
  const balancedPerWorkingDay = round1(historyAvg / 5);
  const r2Pct = Math.round(Math.max(0, Math.min(1, fc.r2)) * 100);
  const workload = {
    // The weekly series is seeded SIMULATED history for the forecast demo.
    // It is not derived from, and must not be read as, the seeded
    // demonstration applications above (those are counted live, separately).
    historyLabel: "Simulated history",
    historyNote: "Simulated history — seeded weekly counts for the forecast demo, not counts of the seeded demonstration applications.",
    forecastLabel: "Forecast from simulated history",
    method:
      fw.method === "period-aware"
        ? "Period-aware forecast: least-squares trend plus shrunk Admission/Registration/Exam/Regular period offsets, adopted because it clearly beat the straight line in backtesting (lib/forecast.mjs, no ML library)"
        : "Ordinary least-squares linear regression on the simulated weekly history (lib/forecast.mjs, no ML library); a period-aware variant was backtested and not adopted because it did not clearly beat the straight line",
    forecastMethod: fw.method,
    periodAssumption: fw.periodAssumption,
    periodOffsets: fw.periodOffsets,
    backtest: fw.backtest,
    historyWeeks: history.length,
    history: history.map((h) => ({ weekLabel: h.weekLabel, weekIndex: h.weekIndex, applications: h.applications, period: h.period })),
    historyAverage: historyAvg,
    historyPeak,
    periodAverages,
    slopePerWeek: round2(fc.slope),
    intercept: round2(fc.intercept),
    r2: round2(fc.r2),
    r2PlainWords:
      history.length < 2
        ? "There is not enough simulated weekly history yet to judge how well the trend line fits."
        : `The trend line explains about ${r2Pct}% of the week-to-week variation in application volume (R² = ${round2(fc.r2)}). ${
            r2Pct >= 70
              ? "That is a strong fit, so the forecast direction is fairly reliable, though individual weeks will still vary."
              : r2Pct >= 40
                ? "That is a moderate fit, so treat the forecast as a planning guide rather than a promise."
                : "That is a weak fit, so use the forecast only as a rough indication and staff flexibly."
          }`,
    forecastWeeks: forecast.length,
    forecast,
    forecastNext4Weeks: forecast.map((f) => f.applications),
    overcrowding: {
      risk: overcrowdingRisk,
      predictedPeakApplications: forecastPeak,
      predictedPeakWeek: forecastPeakWeek?.label ?? null,
      predictedPeakDemandLevel: forecastPeakWeek?.demandLevel ?? null,
      predictedLowApplications: forecastLow,
      predictedLowWeek: forecastLowWeek?.label ?? null,
      peakPctAboveHistoryAverage: peakPctAboveAverage,
      historyAverage: historyAvg,
      historyPeak,
      peakApplicationsPerWorkingDay: peakPerWorkingDay,
      balancedApplicationsPerWorkingDay: balancedPerWorkingDay,
      recommendations: [
        `Plan front-desk and approver capacity for ${forecastPeak} applications in ${forecastPeakWeek?.label ?? "the peak forecast week"} (${forecastPeakWeek?.demandLevel ?? "peak demand"}), about ${peakPerWorkingDay} applications per working day, versus a simulated-history average of ${historyAvg} per week (${balancedPerWorkingDay} per working day).`,
        `Stagger admission, registration and exam-period appointments across the 5 working days and across morning/afternoon slots so no single day carries the whole ${forecastPeak}-application peak.`,
        `Move non-urgent, deadline-free requests toward ${forecastLowWeek?.label ?? "the quietest forecast week"}, forecast at ${forecastLow} applications, to flatten the peak.`,
        `Clear the ${pending.count} currently pending applications (${pending.olderThan3Days} already older than 3 days) before the peak week so the queue does not compound.`,
      ],
    },
  };

  // Weekly trends for the interactive Admin chart. Computed once here so
  // the summary cards and the chart read the same numbers. Approvals are
  // recorded APPROVE approval steps; forecast values are the existing
  // forecast above, unchanged.
  const trends = buildWeeklyTrends({
    submittedAt: apps.map((a) => a.createdAt),
    approvedAt: apps.flatMap((a) => a.steps.filter((s) => s.decision === "APPROVE").map((s) => s.createdAt)),
    forecast: forecast.map((f) => f.applications),
    now,
  });

  const totals = {
    applications: apps.length,
    pending: pending.count,
    approved: approvedCount,
    rejected: byStatusCounts["REJECTED"] || 0,
    decided: decidedApps.length,
    approvalRatePctOfDecided: pct(approvedCount, decidedApps.length),
    documentsIssued,
    notices: noticesCount,
    bookings: bookings.length,
    studentsTrackedForAttendance: students.length,
  };

  // Flat number set the insight narrative is allowed to quote. Every number
  // in the deterministic insight — and every number Gemini is permitted to
  // use — appears here and is also displayed on the analytics page.
  const insightNumbers: Record<string, number> = {
    totalApplications: totals.applications,
    pendingApplications: pending.count,
    awaitingFaculty: pending.awaitingFaculty,
    awaitingClearanceOffices: pending.awaitingClearanceOffices,
    awaitingFinalApproval: pending.awaitingFinalApproval,
    approvedApplications: totals.approved,
    rejectedApplications: totals.rejected,
    approvalRatePctOfDecided: totals.approvalRatePctOfDecided,
    pendingOlderThan3Days: pending.olderThan3Days,
    agingThresholdDays: 3,
    dueSoonHours: 48,
    deadlineBreaches: pending.deadlineBreachCount,
    dueWithin48Hours: pending.dueWithin48HoursCount,
    avgFinalDecisionHours: turnaround.finalDecision.avgHours,
    medianFinalDecisionHours: turnaround.finalDecision.medianHours,
    decidedSampleSize: turnaround.finalDecision.sampleSize,
    attendanceThresholdPct: ATTENDANCE_THRESHOLD_PCT,
    studentsTracked: attendanceSummary.studentsTracked,
    averageAttendancePct: attendanceSummary.averagePct,
    atRiskStudents: attendanceSummary.atRiskCount,
    courseRiskRecords: attendanceSummary.courseRiskCount,
    feeCollectionRatePct: feesSummary.collectionRatePct,
    feeOutstandingPkr: feesSummary.outstanding,
    feeOverdueRecords: feesSummary.overdueCount,
    feeOverdueAmountPkr: feesSummary.overdueAmount,
    totalBookings: utilisation.totalBookings,
    totalBookedHours: utilisation.totalBookedHours,
    busiestResourceBookedHours: utilisation.busiestResource?.bookedHours ?? 0,
    busiestResourceUtilisationPct: utilisation.busiestResource?.utilisationPct ?? 0,
    leastUsedResourceBookedHours: utilisation.leastUsedResource?.bookedHours ?? 0,
    sameKindIdleResourceBookedHours: utilisation.sameKindIdleResource?.bookedHours ?? 0,
    historyWeeks: workload.historyWeeks,
    historyAverageWeeklyApplications: historyAvg,
    historyPeakWeeklyApplications: historyPeak,
    forecastWeeks: workload.forecastWeeks,
    forecastPeakApplications: forecastPeak,
    forecastLowApplications: forecastLow,
    peakPctAboveHistoryAverage: peakPctAboveAverage,
    peakApplicationsPerWorkingDay: peakPerWorkingDay,
    slopeApplicationsPerWeek: workload.slopePerWeek,
    r2: workload.r2,
    r2ExplainedPct: r2Pct,
    backtestHoldoutWeeks: fw.backtest.holdoutWeeks,
    backtestStraightLineMae: fw.backtest.straightLine.mae ?? 0,
    backtestPeriodAwareMae: fw.backtest.periodAware.mae ?? 0,
    documentsIssued,
  };

  // --- Top bottleneck + one suggested action (shown first) ----------------
  const bottleneckStages = [
    {
      stage: "FACULTY_REVIEW",
      label: "Batch Advisor / Department Faculty review",
      count: pending.awaitingFaculty,
      suggestedAction:
        "Ask Batch Advisors / Department Faculty to clear the oldest faculty-stage requests first, starting with any past their deadline.",
    },
    {
      stage: "CLEARANCE_OFFICES",
      label: "Library / Hostel / Accounts clearance offices",
      count: pending.awaitingClearanceOffices,
      suggestedAction:
        "Chase the clearance office holding the most parts and remind students with returned parts to fix and resubmit them.",
    },
    {
      stage: "FINAL_APPROVAL",
      label: "Department Admin / Registrar final approval",
      count: pending.awaitingFinalApproval,
      suggestedAction:
        "Clear the Registrar final-approval queue oldest-first so approved documents are issued without another wait.",
    },
  ].sort((x, y) => y.count - x.count);
  const topStage = bottleneckStages[0];
  const topBottleneck =
    pending.count === 0
      ? {
          stage: "NONE",
          label: "No pending bottleneck",
          count: 0,
          detail: "No applications are currently pending at any stage.",
          suggestedAction: `Staff for the forecast peak of ${forecastPeak} applications in ${forecastPeakWeek?.label ?? "the peak forecast week"} so the queue stays clear.`,
        }
      : {
          stage: topStage.stage,
          label: topStage.label,
          count: topStage.count,
          detail: `${topStage.count} of ${pending.count} pending applications are waiting at ${topStage.label}; ${pending.olderThan3Days} pending applications are older than 3 days and ${pending.deadlineBreachCount} have passed their deadline.`,
          suggestedAction: topStage.suggestedAction,
        };

  // --- Stage 4 early warning: clear rules, not AI guesses ---------------
  const supportByStudent = new Map<number, typeof supportActions>();
  for (const a of supportActions) { const arr = supportByStudent.get(a.studentId) ?? []; arr.push(a); supportByStudent.set(a.studentId, arr); }
  const ewStudents = studentUsers.map((u) => {
    const a = assessStudent(
      attendance.filter((r) => r.userId === u.id),
      marks.filter((r) => r.userId === u.id),
    );
    return {
      userId: u.id, name: u.name, studentId: u.studentId, department: u.department,
      level: a.level, levelLabel: a.levelLabel, reasons: a.reasons, perCourse: a.perCourse,
      supportActionCount: (supportByStudent.get(u.id) || []).length,
    };
  }).sort((x: any, y: any) => ({ "at-risk": 0, watch: 1, safe: 2 } as any)[x.level] - ({ "at-risk": 0, watch: 1, safe: 2 } as any)[y.level] || x.name.localeCompare(y.name));
  const ewCounts = emptyCounts();
  for (const st of ewStudents) { ewCounts[st.level as "safe" | "watch" | "at-risk"] += 1; ewCounts.total += 1; }
  const earlyWarning = {
    rules: EARLY_WARNING_RULES,
    sampleDataNote: "Sample attendance and sample marks (quizzes/assignments /20, Mid /30, Terminal /50 pending).",
    counts: ewCounts,
    byDepartment: countsByDepartment(ewStudents),
    byCourse: countsByCourse(ewStudents),
    students: ewStudents,
    atRiskNoSupport: ewStudents.filter((st: any) => st.level === "at-risk" && st.supportActionCount === 0),
  };
  // Admin action cards: stuck, near-deadline and overdue-fee records.
  const actionCards = {
    stuckRequests: pendingDetail.filter((p) => p.ageDays > 3 || p.deadlineBreached).slice(0, 10),
    stuckCount: pendingDetail.filter((p) => p.ageDays > 3 || p.deadlineBreached).length,
    nearDeadlines: pendingDetail.filter((p) => p.deadline && (p.deadlineBreached || p.dueWithin48Hours)).slice(0, 10),
    nearDeadlineCount: pendingDetail.filter((p) => p.deadline && (p.deadlineBreached || p.dueWithin48Hours)).length,
    overdueFees: feesSummary.overdue,
    overdueFeeCount: feesSummary.overdueCount,
  };

  return {
    generatedAt: now.toISOString(),
    topBottleneck,
    dataAsOf: now.toISOString(),
    totals,
    applications: { byStatus, byType },
    // Backwards-compatible flat fields (earlier API shape):
    byStatus: byStatusCounts,
    feeDue,
    feePaid,
    forecastNext4Weeks: workload.forecastNext4Weeks,
    slope: workload.slopePerWeek,
    r2: workload.r2,
    turnaround,
    pending,
    attendance: attendanceSummary,
    fees: feesSummary,
    earlyWarning,
    actionCards,
    bookingUtilisation: utilisation,
    timetableRoomLoad,
    workload,
    trends,
    insightNumbers,
    // Names the insight may mention alongside the numbers above.
    insightLabels: {
      busiestResource: utilisation.busiestResource?.resource ?? null,
      leastUsedResource: utilisation.leastUsedResource?.resource ?? null,
      // Only this same-kind alternative may be suggested for the busiest
      // resource; null means say nothing about a replacement resource.
      sameKindIdleResource: utilisation.sameKindIdleResource?.resource ?? null,
      busiestResourceType: utilisation.busiestResource?.resourceType ?? null,
      forecastPeakWeek: forecastPeakWeek?.label ?? null,
      forecastPeakDemandLevel: forecastPeakWeek?.demandLevel ?? null,
      overcrowdingRisk,
      topPeriod: periodAverages[0]?.period ?? null,
      topPeriodAvgApplications: periodAverages[0]?.avgApplications ?? null,
    },
  };
}

export type Analytics = Awaited<ReturnType<typeof computeAnalytics>>;

/** Deterministic insight: exactly 3 bullets, quoting only insightNumbers. */
export function deterministicInsight(a: Analytics): string {
  const n = a.insightNumbers;
  const l = a.insightLabels;
  const bullets = [
    `${n.pendingApplications} of ${n.totalApplications} applications are pending (${n.awaitingFaculty} awaiting faculty review, ${n.awaitingClearanceOffices} with the clearance offices, ${n.awaitingFinalApproval} awaiting final approval); ${n.pendingOlderThan3Days} are older than ${n.agingThresholdDays} days, ${n.deadlineBreaches} have passed their deadline and ${n.dueWithin48Hours} fall due within ${n.dueSoonHours} hours, so clear the oldest and breached cases first.`,
    `Decided cases took an average of ${n.avgFinalDecisionHours} hours to final decision (median ${n.medianFinalDecisionHours} hours, ${n.decidedSampleSize} cases); ${n.atRiskStudents} of ${n.studentsTracked} tracked students have a lecture or lab below the ${n.attendanceThresholdPct}% attendance threshold and fee collection is ${n.feeCollectionRatePct}% with PKR ${n.feeOutstandingPkr.toLocaleString("en-US")} outstanding.`,
    `Simulated weekly history averaged ${n.historyAverageWeeklyApplications} applications over ${n.historyWeeks} weeks (peak ${n.historyPeakWeeklyApplications}); the forecast from that simulated history peaks at ${n.forecastPeakApplications} in ${l.forecastPeakWeek} (${l.forecastPeakDemandLevel}), ${n.peakPctAboveHistoryAverage}% above the simulated-history average, so stagger appointments across the week${l.busiestResource && l.sameKindIdleResource ? ` and use ${l.sameKindIdleResource} (${n.sameKindIdleResourceBookedHours} booked hours) to absorb overflow from ${l.busiestResource} (${n.busiestResourceBookedHours} booked hours)` : ""}.`,
  ];
  return bullets.map((b) => `- ${b}`).join("\n");
}

/** Split an insight into its bullet lines (accepts -, • or * markers). */
export function insightBullets(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => /^[-•*]\s+/.test(line))
    .map((line) => line.replace(/^[-•*]\s+/, ""));
}

/**
 * Extract numbers from narrative text and check each one against the allowed
 * set (allowing the same value rounded to fewer decimals, and thousands
 * separators). Returns the list of numbers not present in the allowed set.
 */
export function inventedNumbers(text: string, allowed: Record<string, number>): number[] {
  const allowedValues = Object.values(allowed);
  const matches = text.match(/-?\d[\d,]*(?:\.\d+)?/g) || [];
  const bad: number[] = [];
  for (const raw of matches) {
    const value = Number(raw.replace(/,/g, ""));
    if (!Number.isFinite(value)) continue;
    const ok = allowedValues.some(
      (v) => Math.abs(v - value) < 1e-9 || Math.round(v) === value || round1(v) === value || round2(v) === value,
    );
    if (!ok) bad.push(value);
  }
  return bad;
}

export interface Insight {
  text: string;
  /** Exactly 3 bullets (the lines of `text` without their markers). */
  bullets: string[];
  mode: "gemini" | "offline";
  /** True when a Gemini key is configured (label/footnote honesty). */
  geminiConfigured: boolean;
  label: string;
  model: string;
  numbers: Record<string, number>;
}

/**
 * AI insight panel content. With GEMINI_API_KEY set, Gemini writes the
 * narrative from ONLY the computed numbers (server-side via lib/ai/gemini.ts);
 * the result is number-validated and discarded if it invents a figure.
 * Without a key — or if Gemini fails validation — the deterministic insight
 * is returned, labelled "Auto-generated insight — offline".
 */
export async function generateInsight(a: Analytics): Promise<Insight> {
  const offlineText = deterministicInsight(a);
  const offline: Insight = {
    text: offlineText,
    bullets: insightBullets(offlineText),
    mode: "offline",
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    label: "Auto-generated insight",
    model: "deterministic",
    numbers: a.insightNumbers,
  };
  if (!process.env.GEMINI_API_KEY) return offline;
  const start = Date.now();
  try {
    const prompt = [
      "You are a campus operations analyst writing a short management insight for the Admin Office.",
      "Use ONLY the computed numbers in the JSON below. Every sentence must quote at least one of these numbers exactly as given.",
      "Do not invent, estimate or round to any number that is not in the JSON. Do not mention dates, years, or counts of sentences.",
      "Write exactly 3 bullet points and nothing else: one line per bullet, each line starting with \"- \", each bullet under 35 words, no introduction and no conclusion. Copy every number character-for-character from the JSON; never compute a new percentage, total, difference or average yourself. Write plain English sentences for a human manager — NEVER mention JSON field names (write '5 applications are pending', not the field name followed by 5). Cover (1) pending queue, bottleneck and deadline pressure, (2) approval turnaround, attendance risk and fee collection, (3) booking utilisation and the forecast from the simulated weekly history (call it simulated history, never real history). Resource rule: only ever suggest a resource as an alternative for another resource of the same kind (a lab for a lab, a room for a room, equipment for equipment); never suggest equipment to replace a room or lab. The only alternative you may suggest for the busiest resource is the sameKindIdleResource label; if it is null, say nothing about a replacement resource.",
      `Labels you may mention: ${JSON.stringify(a.insightLabels)}`,
      `Computed numbers: ${JSON.stringify(a.insightNumbers)}`,
    ].join("\n");
    // Normalise then validate (lib/ai/insight-validate.mjs): intro lines,
    // code fences and numbered bullets are tolerated, and digits inside
    // supplied labels (e.g. the forecast peak week) are not "invented".
    // A genuinely invented figure is still rejected -> honest offline label.
    const labelStrings = Object.values(a.insightLabels).filter(
      (v): v is string => typeof v === "string",
    );
    let g = await callGemini(prompt);
    let verdict = validateInsight(g.text, a.insightNumbers, labelStrings);
    for (let attempt = 0; attempt < 2 && !verdict.accepted; attempt++) {
      // Corrective retries naming the problem, then give up honestly.
      const retryPrompt =
        prompt +
        "\n\nYour previous reply was rejected" +
        (verdict.invented.length
          ? ` because it used numbers not in the JSON: ${verdict.invented.join(", ")}.`
          : verdict.keyDump?.length
            ? ` because it mentioned JSON field names (${verdict.keyDump.join(", ")}); write plain English instead.`
            : " because it was not exactly 3 bullet lines.") +
        " Reply with ONLY 3 lines, each starting with \"- \", using ONLY numbers from the JSON above, no dates and no other figures.";
      g = await callGemini(retryPrompt);
      verdict = validateInsight(g.text, a.insightNumbers, labelStrings);
    }
    const text = verdict.text;
    const bullets = verdict.bullets;
    const accepted = verdict.accepted;
    await prisma.aiCallLog.create({
      data: {
        model: accepted ? g.model : "deterministic",
        promptVersion: PROMPT_VERSION,
        latencyMs: Date.now() - start,
        fallbackUsed: !accepted,
        questionHash: sha256("analytics-insight"),
      },
    }).catch(() => {});
    if (!accepted) return offline;
    return { text, bullets, mode: "gemini", geminiConfigured: true, label: "AI insight (Gemini) — figures computed from portal records", model: g.model, numbers: a.insightNumbers };
  } catch {
    await prisma.aiCallLog.create({
      data: { model: "deterministic", promptVersion: PROMPT_VERSION, latencyMs: Date.now() - start, fallbackUsed: true, questionHash: sha256("analytics-insight") },
    }).catch(() => {});
    return offline;
  }
}
