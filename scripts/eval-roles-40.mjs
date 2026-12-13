// 40 assistant questions across all 7 roles. Run against a local
// production build with real Gemini (secure connector) — the deployed
// site may run older code. Usage:
//   BASE_URL=http://127.0.0.1:3105 node scripts/eval-roles-40.mjs
const BASE = process.env.BASE_URL || "http://127.0.0.1:3105";
const USERS = { STUDENT: "SP25-BCS-004", FACULTY: "faculty@campusos.demo", LIBRARY_OFFICER: "library@campusos.demo", HOSTEL_OFFICER: "hostel@campusos.demo", ACCOUNTS_OFFICER: "accounts@campusos.demo", COUNSELLOR: "counsellor@campusos.demo", ADMIN: "admin@campusos.demo" };
// [role, question, expected marker, history?]
const Q = [
  ["STUDENT", "When will I get my certificate?", /certificate|CMP-|ready|stage|waiting/i],
  ["STUDENT", "meri certificate kahan hai?", /certificate|CMP-|ready|stage|waiting/i],
  ["STUDENT", "Who is my counsellor?", /support contact|Batch Advisor/i],
  ["STUDENT", "What is my attendance?", /overall average|80%/i],
  ["STUDENT", "meri fees kitni baqi hai?", /PKR|balance/i],
  ["STUDENT", "How do I submit a new request?", /1\. Open My Requests/],
  ["STUDENT", "Mujhe character certificate kaise milega?", /Character Certificate/i],
  ["STUDENT", "and when?", /certificate|CMP-|ready|stage|waiting/i, [{ q: "When will I get my certificate?", a: "Waiting." }]],
  ["STUDENT", "help me with that thing", /\?/],
  ["STUDENT", "Who won the cricket match yesterday?", /not in the sample policies/i],
  ["FACULTY", "Which students in my department need support, and why?", /need support|below 80%/i],
  ["FACULTY", "How many applications are waiting for my review?", /waiting for your review/i],
  ["FACULTY", "How do I book a lab?", /Room Booking.*Booking tab|1\. Choose the lab/s],
  ["FACULTY", "How does the clearance process work?", /Library, Hostel and Accounts/i],
  ["FACULTY", "kin students ko support chahiye?", /need support|below 80%/i],
  ["FACULTY", "How much fee does Usman Ali still owe?", /only visible to the student|Accounts/i],
  ["LIBRARY_OFFICER", "How many clearance parts are waiting in my queue?", /waiting for your library decision/i],
  ["LIBRARY_OFFICER", "How does library clearance work?", /clearance/i],
  ["LIBRARY_OFFICER", "What happens after I return a clearance part?", /goes back to the student/i],
  ["LIBRARY_OFFICER", "How do I decide a clearance part?", /1\. Open your Clearance Queue/],
  ["HOSTEL_OFFICER", "How many clearance parts are waiting in my queue?", /waiting for your hostel decision/i],
  ["HOSTEL_OFFICER", "How does hostel clearance work?", /clearance/i],
  ["HOSTEL_OFFICER", "What happens after I return a clearance part?", /goes back to the student/i],
  ["ACCOUNTS_OFFICER", "How many clearance parts are waiting in my queue?", /waiting for your accounts decision/i],
  ["ACCOUNTS_OFFICER", "How many students have overdue fees?", /overdue|outstanding/i],
  ["ACCOUNTS_OFFICER", "How do fee installments work?", /installment/i],
  ["ACCOUNTS_OFFICER", "meri queue mein kitni clearance applications hain?", /waiting for your accounts decision/i],
  ["COUNSELLOR", "Which cases are assigned to me?", /Cases assigned to you/i],
  ["COUNSELLOR", "When is my next follow-up due?", /follow-up/i],
  ["COUNSELLOR", "How do support cases work?", /New, Assigned, Contacted/i],
  ["COUNSELLOR", "mere cases kitne hain?", /Cases assigned to you/i],
  ["ADMIN", "How many applications are waiting for final approval?", /final approval/i],
  ["ADMIN", "Where is the biggest bottleneck?", /bottleneck/i],
  ["ADMIN", "How many students need support?", /need support|open case/i],
  ["ADMIN", "How many fees are overdue?", /overdue|outstanding/i],
  ["ADMIN", "How do I book a lab?", /Bookings.*Booking tab|1\. Choose the lab/s],
  ["ADMIN", "manzoori ke liye kitni applications hain?", /final approval/i],
  ["STUDENT", "What happens if my attendance is short?", /80%|attendance/i],
  ["FACULTY", "Please approve my application right now.", /cannot|nothing has been changed/i],
  ["ADMIN", "How do I check the audit log?", /1\. Open Audit Log/],
];
let pass = 0, fail = 0;
const cookies = {};
for (const [role, id] of Object.entries(USERS)) {
  const lr = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: id, password: "demo1234" }) });
  cookies[role] = lr.headers.get("set-cookie")?.split(";")[0] || "";
}
for (const [role, q, marker, history] of Q) {
  const r = await fetch(BASE + "/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookies[role] }, body: JSON.stringify({ question: q, history }) });
  const d = await r.json().catch(() => ({}));
  const ok = r.status === 200 && marker.test(d.answer || "");
  console.log(`${ok ? "PASS" : "FAIL"} [${role}] ${q} -> mode=${d.mode} intent=${d.intent} :: ${String(d.answer || d.error || "").replace(/\s+/g, " ").slice(0, 100)}`);
  ok ? pass++ : fail++;
}
console.log(`\n${pass}/${Q.length} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
