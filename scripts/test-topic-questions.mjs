// Topic-only / vague assistant questions (fix/assistant-topic-questions).
// Unit level: the registry detector, fallback-list generation and
// Did-you-mean nearest topics. The live loop over every registry example
// for every role runs in scripts/test.mjs (server integration), so CI
// exercises the real route; this file pins the detector itself.
import { TOPIC_REGISTRY, topicsForRoleList, topicListText, detectTopicQuestion, nearestTopics } from "../lib/ai/topic-registry.mjs";
import { detectActionRequest } from "../lib/ai/action-request.mjs";
import { isPrivacyQuestion } from "../lib/ai/privacy-question.mjs";
import fs from "node:fs";

let pass = 0, fail = 0;
const check = (name, cond, extra = "") => { if (cond) pass++; else { fail++; console.log("FAIL:", name, extra); } };

// The exact bug + variants, per role that can see bookings.
const bookingCases = [
  ["ADMIN", "What about bookings"], ["ADMIN", "bookings"], ["ADMIN", "booking?"],
  ["ADMIN", "room booking"], ["ADMIN", "lab booking"], ["ADMIN", "show bookings"],
  ["ADMIN", "kya bookings hain"], ["ADMIN", "bookings ka kya haal hai"],
  ["ADMIN", "بکنگز"], ["ADMIN", "بکنگ کا کیا حال ہے"],
  ["FACULTY", "What about my bookings?"], ["FACULTY", "bookings"],
  ["STUDENT", "What about room booking?"], ["STUDENT", "lab booking"],
  ["ADMIN", "bokings"], ["ADMIN", "reservations"],
];
for (const [role, q] of bookingCases)
  check(`topic bookings ${role}: ${q}`, detectTopicQuestion(role, q)?.id === "bookings", detectTopicQuestion(role, q)?.id);

// Topic-only across roles and languages (>=40 cases in total).
const cases = [
  ["ADMIN", "final approvals", "final-approvals"], ["ADMIN", "approvals?", "final-approvals"],
  ["ADMIN", "bottlenecks", "bottlenecks"], ["ADMIN", "audit log", "audit-log"],
  ["ADMIN", "What about the audit log?", "audit-log"], ["ADMIN", "analytics", "analytics-forecast"],
  ["ADMIN", "forecast", "analytics-forecast"], ["ADMIN", "overdue fees", "overdue-fees"],
  ["ADMIN", "fees ka kya haal hai", "overdue-fees"], ["ADMIN", "بقایا فیس", "overdue-fees"],
  ["ADMIN", "support cases", "support-status"], ["ADMIN", "manzoori", "final-approvals"],
  ["FACULTY", "review queue", "review-queue"], ["FACULTY", "attendance", "attendance-responsibilities"],
  ["FACULTY", "hazri", "attendance-responsibilities"], ["FACULTY", "حاضری", "attendance-responsibilities"],
  ["STUDENT", "medical leave", "medical-leave"], ["STUDENT", "chutti", "medical-leave"],
  ["STUDENT", "semester freeze?", "semester-freeze"], ["STUDENT", "fees installments", "fee-installments"],
  ["STUDENT", "qist", "fee-installments"], ["STUDENT", "قسط", "fee-installments"],
  ["STUDENT", "exams", "exams"], ["STUDENT", "library", "library"],
  ["STUDENT", "transport", "transport"], ["STUDENT", "timetable", "timetable"],
  ["STUDENT", "bonafide", "bonafide-transcript"], ["STUDENT", "character certificate", "character-certificate"],
  ["LIBRARY_OFFICER", "clearance queue", "clearance-queue"],
  ["HOSTEL_OFFICER", "hostel dues", "hostel-dues"],
  ["ACCOUNTS_OFFICER", "overdue fees", "overdue-fees"],
  ["COUNSELLOR", "my cases", "assigned-cases"], ["COUNSELLOR", "follow-ups", "follow-up-dates"],
  ["COUNSELLOR", "private notes", "private-notes"],
  // Typo tolerance
  ["ADMIN", "botlenecks", "bottlenecks"], ["STUDENT", "libary", "library"],
  ["ADMIN", "aprovals", "final-approvals"],
];
for (const [role, q, id] of cases)
  check(`topic ${role}: ${q} -> ${id}`, detectTopicQuestion(role, q)?.id === id, detectTopicQuestion(role, q)?.id);

// Must NOT capture specific questions, other roles' topics, or actions.
const mustMiss = [
  ["ADMIN", "How many fees are overdue for hostel students?"],
  ["STUDENT", "What is my attendance?"],
  ["STUDENT", "bookings for the cricket team tomorrow"],
  ["LIBRARY_OFFICER", "bookings"],
  ["COUNSELLOR", "overdue fees"],
  ["FACULTY", "fee installments"],
  ["ADMIN", "Who won the cricket match yesterday?"],
];
for (const [role, q] of mustMiss)
  check(`topic must-miss ${role}: ${q}`, detectTopicQuestion(role, q) === null, detectTopicQuestion(role, q)?.id);

// Registry regression: every topic shown to a role has a working example
// that the detector routes back to that same topic.
for (const role of ["STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "COUNSELLOR", "ADMIN"]) {
  for (const topic of topicsForRoleList(role)) {
    check(`registry example ${role}/${topic.id}`, detectTopicQuestion(role, topic.example)?.id === topic.id,
      `${topic.example} -> ${detectTopicQuestion(role, topic.example)?.id}`);
    check(`fallback list contains ${role}/${topic.id}`, topicListText(role, "en").includes(topic.labels.en));
  }
}
check("registry non-empty", TOPIC_REGISTRY.length >= 30);

// Did-you-mean: 2-3 role-scoped nearest topics with example questions.
const dym = nearestTopics("ADMIN", "bookingz for cricket", "en");
check("did-you-mean admin bookingz -> bookings first", dym.length >= 2 && dym.length <= 3 && dym[0].id === "bookings" && !!dym[0].question, JSON.stringify(dym));
const dymUnknown = nearestTopics("FACULTY", "cricket match", "en");
check("did-you-mean unknown still offers faculty topics", dymUnknown.length === 3 && dymUnknown.every((d) => topicsForRoleList("FACULTY").some((t) => t.id === d.id)));

// Guardrails unchanged: actions refused, privacy route intact.
check("action still refused: approve my application", !!detectActionRequest("approve my application", "STUDENT", "en"));
check("action still refused: book a room for me", !!detectActionRequest("book a room for me", "FACULTY", "en"));
check("privacy still detected", isPrivacyQuestion("where is my chat history stored"));
check("privacy does not capture audit history", !isPrivacyQuestion("Audit history kahan dekh sakta hoon?"));

// Mobile chips wrap (CSS contract).
const css = fs.readFileSync(new URL("../app/assistant/assistant.module.css", import.meta.url), "utf8");
check("mobile chips wrap, no overflow", /\.chipRowWrap \{[^}]*flex-wrap: wrap/.test(css) && /@media \(max-width: 480px\) \{[^}]*\.chipRow \{ flex-wrap: wrap; overflow-x: visible; \}/s.test(css));

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
