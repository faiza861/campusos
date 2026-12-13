// Every suggested assistant question, every role, against a running server.
// Usage: BASE_URL=http://127.0.0.1:3101 node scripts/eval-suggestions.mjs
// With a real GEMINI_API_KEY on the server this is the live-Gemini run;
// deterministic routing means staff work/suggestions answer from
// role-scoped data whatever Gemini classifies them as.
import { ASSISTANT_SUGGESTIONS } from "../lib/navigation.mjs";
const BASE = process.env.BASE_URL || "http://127.0.0.1:3101";
const USERS = { STUDENT: "SP25-BCS-004", FACULTY: "faculty@campusos.demo", LIBRARY_OFFICER: "library@campusos.demo", HOSTEL_OFFICER: "hostel@campusos.demo", ACCOUNTS_OFFICER: "accounts@campusos.demo", COUNSELLOR: "counsellor@campusos.demo", ADMIN: "admin@campusos.demo" };
const MARKERS = [
  [/certificate\?$/i, /certificate|CMP-|ready|stage|waiting/i],
  [/counsellor/i, /support contact|Batch Advisor|assigned/i],
  [/attendance/i, /overall average|80%/i],
  [/fee do I still/i, /PKR|balance/i],
  [/character certificate kaise|کردار/i, /Character Certificate|sample policies|نمونہ/i],
  [/need support/i, /need support|needs support|below 80%|watch/i],
  [/waiting for my review/i, /waiting for your review/i],
  [/clearance process/i, /Library, Hostel and Accounts|clearance/i],
  [/book a lab/i, /Room Booking|Booking tab|08:00/],
  [/waiting in my queue/i, /clearance part.*waiting/i],
  [/library clearance|hostel clearance/i, /clearance/i],
  [/return a clearance part/i, /goes back to the student|resubmit/i],
  [/overdue fees/i, /overdue|outstanding/i],
  [/installments work/i, /installment/i],
  [/cases are assigned/i, /Cases assigned to you|No open cases/i],
  [/follow-up due/i, /Cases assigned to you|follow-up|No open cases/i],
  [/support cases work/i, /New, Assigned, Contacted|support case/i],
  [/final approval/i, /final approval/i],
  [/bottleneck/i, /bottleneck/i],
  [/students need support/i, /need support|open case/i],
  [/fees are overdue/i, /overdue|outstanding/i],
];
let pass = 0, fail = 0;
for (const [role, id] of Object.entries(USERS)) {
  const lr = await fetch(BASE + "/api/auth/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ identifier: id, password: "demo1234" }) });
  const cookie = lr.headers.get("set-cookie")?.split(";")[0] || "";
  for (const q of ASSISTANT_SUGGESTIONS[role]) {
    const r = await fetch(BASE + "/api/ai/ask", { method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie }, body: JSON.stringify({ question: q }) });
    const d = await r.json().catch(() => ({}));
    const marker = MARKERS.find(([re]) => re.test(q))?.[1];
    const ok = r.status === 200 && marker?.test(d.answer || "") && !/not in the sample policies/i.test(d.answer || "");
    console.log(`${ok ? "PASS" : "FAIL"} [${role}] ${q} -> mode=${d.mode} intent=${d.intent} conf=${d.confidence} :: ${String(d.answer || d.error || "").replace(/\s+/g, " ").slice(0, 110)}`);
    ok ? pass++ : fail++;
  }
}
console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
