// Server-only loader for Stage 4 early-warning assessments. Rules live
// in lib/early-warning.mjs (pure, unit-tested); this file only fetches
// stored attendance + sample marks + support actions and applies them.
// Callers enforce scope: a student loads only their own id, faculty
// load only their department, admin loads everyone.
import { prisma } from "./prisma";
// @ts-ignore - plain JS module with unit tests
import { assessStudent, countsByCourse, countsByDepartment, emptyCounts } from "./early-warning.mjs";

export interface AssessedStudent {
  userId: number;
  name: string;
  studentId: string | null;
  department: string;
  level: "safe" | "watch" | "at-risk";
  levelLabel: string;
  reasons: string[];
  perCourse: any[];
  terminal: any;
  supportActionCount: number;
  latestSupportAction: { kind: string; note: string; actionDate: Date; recordedByName: string } | null;
}

const RANK: Record<string, number> = { "at-risk": 0, watch: 1, safe: 2 };

export async function assessedStudents(where: { id?: number; department?: string } = {}): Promise<AssessedStudent[]> {
  const students = await prisma.user.findMany({
    where: { role: "STUDENT", ...(where.id ? { id: where.id } : {}), ...(where.department ? { department: where.department } : {}) },
    orderBy: { name: "asc" },
    include: {
      attendance: { orderBy: { courseCode: "asc" } },
      marks: { orderBy: { courseCode: "asc" } },
      supportActionsReceived: {
        orderBy: { actionDate: "desc" },
        include: { recordedBy: { select: { name: true } } },
      },
    },
  });
  return students
    .map((s) => {
      const a = assessStudent(s.attendance, s.marks);
      const latest = s.supportActionsReceived[0] || null;
      return {
        userId: s.id,
        name: s.name,
        studentId: s.studentId,
        department: s.department,
        level: a.level,
        levelLabel: a.levelLabel,
        reasons: a.reasons,
        perCourse: a.perCourse,
        terminal: a.terminal,
        supportActionCount: s.supportActionsReceived.length,
        latestSupportAction: latest
          ? { kind: latest.kind, note: latest.note, actionDate: latest.actionDate, recordedByName: latest.recordedBy.name }
          : null,
      } as AssessedStudent;
    })
    .sort((x, y) => RANK[x.level] - RANK[y.level] || x.name.localeCompare(y.name));
}

export function summariseAssessments(students: AssessedStudent[]) {
  const counts = emptyCounts();
  for (const s of students) {
    counts[s.level] += 1;
    counts.total += 1;
  }
  return {
    counts,
    byDepartment: countsByDepartment(students),
    byCourse: countsByCourse(students),
    atRiskNoSupport: students.filter((s) => s.level === "at-risk" && s.supportActionCount === 0),
  };
}
