// Stage 4 — early-warning rules. Clear rules on stored data, not AI
// guesses. The same pure functions drive the student "What you should
// do" card, the faculty dashboard and admin analytics, so every screen
// shows the same level and the same exact reason for a flag.
//
// Rules (shown on screen wherever a flag appears):
//   At risk ("needs support"): attendance below 80% in ANY lecture or
//     lab component, OR below 50% of the marks available so far.
//   Watch: attendance 80% to below 85% in any component, OR marks
//     50% to below 60% of the marks available so far.
//   Safe: neither rule triggered.
// Marks available so far = quizzes/assignments (out of 20) + Mid (out
// of 30) = out of 50. The Terminal (out of 50) is still pending, so a
// course total is out of 100 once the Terminal is sat.
import { componentSummary, classesNeeded } from "./attendance.mjs";

export const MARKS_QUIZZES_ASSIGNMENTS_MAX = 20;
export const MARKS_MID_MAX = 30;
export const MARKS_TERMINAL_MAX = 50;
export const MARKS_SO_FAR_MAX = MARKS_QUIZZES_ASSIGNMENTS_MAX + MARKS_MID_MAX; // 50
export const MARKS_COURSE_MAX = MARKS_SO_FAR_MAX + MARKS_TERMINAL_MAX; // 100

export const EARLY_WARNING_RULES = [
  "At risk — needs support: attendance below 80% in any lecture or lab, or below 50% of the marks available so far (quizzes/assignments out of 20 + Mid out of 30, so out of 50; Terminal out of 50 still pending).",
  "Watch: attendance 80% to below 85% in any lecture or lab, or marks 50% to below 60% of the marks available so far.",
  "Safe: no lecture, lab or marks result triggers the at-risk or watch rule.",
  "These are clear rules on stored sample data, not AI guesses. A flag means a student needs support — it is not a prediction about their result.",
];

export const LEVEL_LABEL = {
  "at-risk": "At risk — needs support",
  watch: "Watch",
  safe: "Safe",
};

const round1 = (n) => Math.round(n * 10) / 10;

/** Level for one attendance percentage (exact, unrounded). */
export function attendanceLevel(pctExact) {
  if (pctExact == null || Number.isNaN(pctExact)) return "safe";
  if (pctExact < 80) return "at-risk";
  if (pctExact < 85) return "watch";
  return "safe";
}

/** Level for marks so far as a percentage of the 50 available. */
export function marksLevel(pctExact) {
  if (pctExact == null || Number.isNaN(pctExact)) return "safe";
  if (pctExact < 50) return "at-risk";
  if (pctExact < 60) return "watch";
  return "safe";
}

const RANK = { safe: 0, watch: 1, "at-risk": 2 };
export const worseLevel = (a, b) => (RANK[a] >= RANK[b] ? a : b);

/**
 * Terminal marks needed to reach 50% overall (50 of 100) in a course.
 * soFar is out of 50 (quizzes/assignments + Mid); Terminal is out of 50.
 * Returns { needed, possible, alreadyReached } — needed is capped at
 * the Terminal maximum in `needed`, with `possible: false` and the true
 * shortfall in `shortfall` when even full Terminal marks are not enough.
 */
export function terminalNeeded(soFar) {
  const target = MARKS_COURSE_MAX / 2; // 50 of 100
  const raw = Math.max(0, Math.ceil(target - soFar));
  return {
    needed: Math.min(raw, MARKS_TERMINAL_MAX),
    shortfall: raw,
    possible: raw <= MARKS_TERMINAL_MAX,
    alreadyReached: raw === 0,
    target,
    terminalMax: MARKS_TERMINAL_MAX,
  };
}

export function marksSummary(row) {
  if (!row) return null;
  const quizzesAssignments = row.quizzesAssignments;
  const mid = row.mid;
  const soFar = quizzesAssignments + mid;
  const pctExact = (soFar / MARKS_SO_FAR_MAX) * 100;
  return {
    quizzesAssignments,
    quizzesAssignmentsMax: MARKS_QUIZZES_ASSIGNMENTS_MAX,
    mid,
    midMax: MARKS_MID_MAX,
    terminal: row.terminal ?? null,
    terminalMax: MARKS_TERMINAL_MAX,
    terminalPending: row.terminal == null,
    soFar,
    soFarMax: MARKS_SO_FAR_MAX,
    pct: Math.round(pctExact),
    pctExact: round1(pctExact),
    level: marksLevel(pctExact),
    terminalNeeded: terminalNeeded(soFar),
  };
}

/**
 * Assess one course for one student.
 * attRow: attendance row or null. marksRow: marks row or null.
 * Returns level + exact reasons (only for triggered rules).
 */
export function assessCourse(attRow, marksRow) {
  const courseCode = (attRow || marksRow)?.courseCode;
  const courseName = (attRow || marksRow)?.courseName;
  const teacher = (attRow || marksRow)?.teacher;
  const course = `${courseCode} ${courseName}`;
  const lecture = attRow ? componentSummary("lecture", attRow.lectureAttended, attRow.lectureTotal) : null;
  const lab = attRow ? componentSummary("lab", attRow.labAttended, attRow.labTotal) : null;
  const marks = marksSummary(marksRow);
  const reasons = [];
  let level = "safe";
  for (const comp of [lecture, lab]) {
    if (!comp) continue;
    const compLevel = attendanceLevel((comp.attended / comp.total) * 100);
    level = worseLevel(level, compLevel);
    if (compLevel === "at-risk") {
      reasons.push(
        `${course} ${comp.kind} attendance ${comp.pctExact}% (${comp.attended}/${comp.total}) is below 80% — needs support; attend the next ${comp.classesNeeded} ${comp.kind}${comp.classesNeeded === 1 ? "" : "s"} in a row to reach 80%.`,
      );
    } else if (compLevel === "watch") {
      reasons.push(
        `${course} ${comp.kind} attendance ${comp.pctExact}% (${comp.attended}/${comp.total}) is in the watch range (80% to below 85%).`,
      );
    }
  }
  if (marks) {
    level = worseLevel(level, marks.level);
    if (marks.level === "at-risk") {
      reasons.push(
        `${course} marks ${marks.soFar}/${marks.soFarMax} (${marks.pctExact}% of marks available so far: quizzes/assignments ${marks.quizzesAssignments}/20 + Mid ${marks.mid}/30) are below 50% — needs support.`,
      );
    } else if (marks.level === "watch") {
      reasons.push(
        `${course} marks ${marks.soFar}/${marks.soFarMax} (${marks.pctExact}% of marks available so far: quizzes/assignments ${marks.quizzesAssignments}/20 + Mid ${marks.mid}/30) are in the watch range (50% to below 60%).`,
      );
    }
  }
  return { courseCode, courseName, teacher, course, lecture, lab, marks, level, reasons };
}

/**
 * Assess a whole student from their attendance + marks rows (merged by
 * course code). Level is the worst course level; reasons list every
 * triggered rule exactly.
 */
export function assessStudent(attendanceRows = [], marksRows = []) {
  const codes = [...new Set([...attendanceRows.map((r) => r.courseCode), ...marksRows.map((r) => r.courseCode)])].sort();
  const perCourse = codes.map((code) =>
    assessCourse(
      attendanceRows.find((r) => r.courseCode === code) || null,
      marksRows.find((r) => r.courseCode === code) || null,
    ),
  );
  const level = perCourse.reduce((acc, c) => worseLevel(acc, c.level), "safe");
  const reasons = perCourse.flatMap((c) => c.reasons);
  // Worst (largest) Terminal requirement across courses, for the
  // student card's plain-language recovery line.
  const terminal = perCourse
    .filter((c) => c.marks)
    .map((c) => ({ course: c.course, courseCode: c.courseCode, ...c.marks.terminalNeeded }))
    .sort((a, b) => b.shortfall - a.shortfall)[0] || null;
  return { level, levelLabel: LEVEL_LABEL[level], reasons, perCourse, terminal };
}

export function emptyCounts() {
  return { safe: 0, watch: 0, "at-risk": 0, total: 0 };
}

/** students: [{department, level}] -> { department: counts } */
export function countsByDepartment(students) {
  const out = {};
  for (const s of students) {
    const dept = s.department || "Unknown department";
    out[dept] = out[dept] || emptyCounts();
    out[dept][s.level] += 1;
    out[dept].total += 1;
  }
  return out;
}

/**
 * students: [{perCourse: [{courseCode, course, level}]}]
 * -> [{courseCode, course, safe, watch, at-risk, total}] sorted by code.
 * A student's course level counts once per course they take.
 */
export function countsByCourse(students) {
  const map = new Map();
  for (const s of students) {
    for (const c of s.perCourse || []) {
      const row = map.get(c.courseCode) || { courseCode: c.courseCode, course: c.course, ...emptyCounts() };
      row[c.level] += 1;
      row.total += 1;
      map.set(c.courseCode, row);
    }
  }
  return [...map.values()].sort((a, b) => a.courseCode.localeCompare(b.courseCode));
}

export { classesNeeded };
