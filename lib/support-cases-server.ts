// Stage 5 server logic. Privacy is enforced here, server-side:
// private counselling notes are only ever serialised for the case
// owner; the department admin sees status/dates, never notes; other
// students and other departments see nothing.
import { prisma } from "./prisma";
import { assessedStudents } from "./early-warning-server";
// @ts-ignore plain JS
import { caseFlags, CASE_STEP_LABEL } from "./support-cases.mjs";

export function snapshotOf(assessed: any) {
  return JSON.stringify({
    level: assessed.level,
    courses: (assessed.perCourse || []).map((c: any) => ({
      courseCode: c.courseCode,
      attendanceOverall: c.lecture ? c.lecture.pctExact : null, lab: c.lab ? c.lab.pctExact : null,
      marksSoFar: c.marks?.soFar ?? null,
    })),
  });
}

/** Open a case for every at-risk student who has no open case. */
export async function ensureSupportCases() {
  const assessed = await assessedStudents({});
  const created: number[] = [];
  for (const s of assessed.filter((x) => x.level === "at-risk")) {
    const existing = await prisma.supportCase.findFirst({ where: { studentId: s.userId, openKey: { not: null } } });
    if (existing) continue;
    // A closed case is not reopened for the same reasons; only a
    // genuinely new set of reasons opens a fresh case.
    const closedCases = await prisma.supportCase.findMany({
      where: { studentId: s.userId, status: "CLOSED" },
      select: { reasons: true },
    });
    const closedSameReasons = closedCases.some((c) =>
      c.reasons.split("\n").filter(Boolean).every((line) => s.reasons.includes(line)),
    );
    if (closedSameReasons) continue;
    try {
      const c = await prisma.supportCase.create({
        data: {
          studentId: s.userId, department: s.department, status: "NEW",
          reasons: s.reasons.join("\n"), openedSnapshot: snapshotOf(s),
          openKey: String(s.userId),
        },
      });
      created.push(c.id);
    } catch { /* unique openKey race: another request opened it */ }
  }
  return created;
}

export async function visibleCases(user: any) {
  await ensureSupportCases();
  const where: any =
    user.role === "ADMIN" ? {}
    : user.role === "FACULTY" ? { department: user.department }
    : user.role === "COUNSELLOR" ? { ownerId: user.id }
    : user.role === "STUDENT" ? { studentId: user.id }
    : { id: -1 };
  const cases = await prisma.supportCase.findMany({
    where, orderBy: [{ status: "asc" }, { createdAt: "asc" }],
    include: {
      student: { select: { id: true, name: true, studentId: true, department: true } },
      owner: { select: { id: true, name: true, role: true, department: true } },
      contacts: { orderBy: { createdAt: "asc" }, include: { recordedBy: { select: { name: true } } } },
      replies: { orderBy: { createdAt: "asc" } },
      legacyActions: { orderBy: { actionDate: "asc" }, include: { recordedBy: { select: { name: true } } } },
    },
  });
  return cases.map((c) => serializeCase(c, user));
}

export function serializeCase(c: any, user: any) {
  const isOwner = !!user && c.ownerId === user.id;
  const isStudent = !!user && user.role === "STUDENT" && c.studentId === user.id;
  // Contact summaries and replies: case owner and the student only.
  // Admin sees case status and dates (plus queue facts needed to
  // assign an owner), never notes or contact content.
  const canSeeContactContent = isOwner || isStudent;
  return {
    id: c.id, status: c.status, statusLabel: (CASE_STEP_LABEL as Record<string,string>)[c.status] || c.status,
    department: c.department, reasons: c.reasons.split("\n").filter(Boolean),
    student: c.student, owner: c.owner, plan: c.plan,
    nextFollowUp: c.nextFollowUp, outcome: c.outcome,
    createdAt: c.createdAt, closedAt: c.closedAt,
    openedSnapshot: c.openedSnapshot, closedSnapshot: c.closedSnapshot,
    flags: caseFlags(c),
    contacts: (c.contacts || []).map((x: any) => ({
      id: x.id, kind: x.kind, result: x.result,
      ...(canSeeContactContent ? { summary: x.summary, plan: x.plan } : {}),
      followUpDate: x.followUpDate, createdAt: x.createdAt,
      recordedByName: x.recordedBy?.name,
      // Private notes: owner only. Absent entirely for everyone else.
      ...(isOwner && x.privateNote ? { privateNote: x.privateNote } : {}),
    })),
    replies: canSeeContactContent
      ? (c.replies || []).map((r: any) => ({ id: r.id, kind: r.kind, message: r.message, createdAt: r.createdAt }))
      : [],
    // Legacy action notes carry the same privacy as contact summaries:
    // case owner and the student only, never admin/other faculty.
    legacyActions: (c.legacyActions || []).map((a: any) => ({
      id: a.id, kind: a.kind, ...(canSeeContactContent ? { note: a.note } : {}),
      actionDate: a.actionDate, recordedByName: a.recordedBy?.name,
    })),
  };
}

export async function assignableOwners(department: string) {
  return prisma.user.findMany({
    where: { OR: [{ role: "FACULTY", department }, { role: "COUNSELLOR" }] },
    select: { id: true, name: true, role: true, department: true }, orderBy: { name: "asc" },
  });
}
