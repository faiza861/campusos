// Stage 5 support-case rules (pure, unit-tested). Risk is decided by
// the Stage 4 early-warning rules on stored data — never by AI.
export const CASE_STEPS = ["NEW", "ASSIGNED", "CONTACTED", "PLAN_AGREED", "FOLLOW_UP", "CLOSED"];
export const CASE_STEP_LABEL = {
  NEW: "New", ASSIGNED: "Assigned", CONTACTED: "Contacted",
  PLAN_AGREED: "Plan agreed", FOLLOW_UP: "Follow-up", CLOSED: "Closed",
};
export const CONTACT_KINDS = ["IN_PERSON", "PHONE", "MESSAGE"];
export const CONTACT_KIND_LABEL = { IN_PERSON: "In person", PHONE: "Phone (recorded, not made by the app)", MESSAGE: "Message" };
export const CONTACT_RESULTS = ["REACHED", "NOT_REACHED"];

// Enforced transitions. Assigning moves NEW->ASSIGNED; recording a
// reached contact moves ASSIGNED->CONTACTED; agreeing a plan moves
// CONTACTED->PLAN_AGREED; then FOLLOW_UP; closing needs an outcome.
export const TRANSITIONS = {
  NEW: ["ASSIGNED"],
  ASSIGNED: ["CONTACTED", "PLAN_AGREED", "ASSIGNED"],
  CONTACTED: ["PLAN_AGREED", "FOLLOW_UP", "CONTACTED"],
  PLAN_AGREED: ["FOLLOW_UP", "CLOSED", "PLAN_AGREED"],
  FOLLOW_UP: ["CLOSED", "FOLLOW_UP", "PLAN_AGREED"],
  CLOSED: [],
};
export const canTransition = (from, to) => (TRANSITIONS[from] || []).includes(to);

const DAY = 86400000;
export function caseFlags(c, now = new Date()) {
  const t = new Date(now).getTime();
  const open = c.status !== "CLOSED";
  const lastContact = c.contacts?.length ? Math.max(...c.contacts.map((x) => new Date(x.createdAt).getTime())) : null;
  return {
    overdueFollowUp: open && !!c.nextFollowUp && new Date(c.nextFollowUp).getTime() < t,
    noOwner: open && !c.ownerId,
    noContact3Days: open && (lastContact === null
      ? t - new Date(c.createdAt).getTime() > 3 * DAY
      : t - lastContact > 3 * DAY && c.status !== "PLAN_AGREED" && c.status !== "FOLLOW_UP"),
  };
}
export function snapshotText(snap) {
  if (!snap) return "";
  try {
    const s = typeof snap === "string" ? JSON.parse(snap) : snap;
    return (s.courses || []).map((c) =>
      `${c.courseCode}: lecture ${c.attendanceOverall ?? "—"}%${c.lab != null ? `, lab ${c.lab}%` : ""}, marks so far ${c.marksSoFar ?? "—"}/50`).join("; ");
  } catch { return ""; }
}
export const SUPPORT_WORDING =
  "Support is offered to help you succeed. Cases are opened by clear attendance and marks rules on stored sample data — AI does not decide who is at risk. There is no punishment and no ranking.";
