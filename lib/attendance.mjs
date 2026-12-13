// Course-wise attendance rules (Stage 1). The 80% credit rule applies to
// EACH lecture and lab component separately: a student is warned / at risk
// if ANY component is below the threshold, even when the overall average
// (all components combined) is above it. Pure functions, unit-tested.
export const ATTENDANCE_THRESHOLD_PCT = 80;

/** Smallest n >= 0 with (attended + n) / (total + n) >= threshold/100. */
export function classesNeeded(attended, total, thresholdPct = ATTENDANCE_THRESHOLD_PCT) {
  if (total <= 0) return 0;
  const t = thresholdPct / 100;
  if (attended / total >= t) return 0;
  // attended + n >= t*total + t*n  =>  n*(1-t) >= t*total - attended
  return Math.max(0, Math.ceil((t * total - attended) / (1 - t) - 1e-9));
}

export function componentSummary(kind, attended, total) {
  if (attended == null || total == null || total <= 0) return null;
  const pctExact = (attended / total) * 100;
  return {
    kind, // "lecture" | "lab"
    attended,
    total,
    pct: Math.round(pctExact),
    pctExact: Math.round(pctExact * 10) / 10,
    belowThreshold: pctExact < ATTENDANCE_THRESHOLD_PCT,
    classesNeeded: classesNeeded(attended, total),
  };
}

/**
 * rows: [{courseCode, courseName, teacher, lectureAttended, lectureTotal,
 *         labAttended, labTotal}]
 * Returns overall average + per-course components + warnings (any
 * component below threshold, named by course and kind).
 */
export function summariseAttendance(rows) {
  const perCourse = rows.map((r) => {
    const lecture = componentSummary("lecture", r.lectureAttended, r.lectureTotal);
    const lab = componentSummary("lab", r.labAttended, r.labTotal);
    const components = [lecture, lab].filter(Boolean);
    return {
      courseCode: r.courseCode,
      courseName: r.courseName,
      teacher: r.teacher,
      course: `${r.courseCode} ${r.courseName}`,
      lecture,
      lab,
      belowThreshold: components.some((c) => c.belowThreshold),
    };
  });
  let attended = 0, total = 0;
  for (const c of perCourse) for (const comp of [c.lecture, c.lab]) if (comp) { attended += comp.attended; total += comp.total; }
  const pct = total > 0 ? Math.round((attended / total) * 100) : null;
  const warnings = [];
  for (const c of perCourse) {
    for (const comp of [c.lecture, c.lab]) {
      if (comp && comp.belowThreshold) {
        warnings.push({
          courseCode: c.courseCode,
          courseName: c.courseName,
          course: c.course,
          kind: comp.kind,
          attended: comp.attended,
          total: comp.total,
          pct: comp.pct,
          pctExact: comp.pctExact,
          classesNeeded: comp.classesNeeded,
          label: `${c.course} ${comp.kind} ${comp.pctExact}% (below ${ATTENDANCE_THRESHOLD_PCT}%)`,
        });
      }
    }
  }
  return {
    pct, // overall average across all components, rounded; label it as such
    attended,
    total,
    perCourse,
    warnings,
    belowThreshold: warnings.length > 0,
  };
}
