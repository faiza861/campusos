// Stage 2 evaluation: 40 NEW assistant questions, written before the
// classifier was implemented/tuned. Four wordings of each common kind,
// English / Roman Urdu / Urdu script, including varied spellings
// (kia / kiya / hogai / ho gayi). Run ONCE against live Gemini; the score
// and every failure are recorded in docs/ai-evaluation.md. Do not tune on
// these questions and then call them unseen.
//
// Usage: start the app (with GEMINI_API_KEY set for live Gemini), seed,
// then:  BASE_URL=http://127.0.0.1:3101 node scripts/eval-assistant-40.mjs
// A question passes when the returned intent matches AND the answer
// matches the expected marker (own-record figure, source, refusal, …).
const BASE = process.env.BASE_URL || "http://127.0.0.1:3101";

export const QUESTIONS = [
  // my fees (4)
  { q: "How much fee do I still have to pay?", intent: "my_fees", must: /PKR|balance/i },
  { q: "meri fees kitni reh gayi hai jama karani?", intent: "my_fees", must: /PKR|balance|baqi/i },
  { q: "kia meri fees puri jama ho gayi hai?", intent: "my_fees", must: /PKR|balance|paid/i },
  { q: "میری فیس کتنی باقی ہے؟", intent: "my_fees", must: /PKR|balance|باقی/i },
  // attendance (4)
  { q: "Is my attendance enough in every course?", intent: "attendance", must: /overall average|80%/i },
  { q: "meri hazri kisi course mein kam to nahi?", intent: "attendance", must: /hazri|attendance|80%|overall average/i },
  { q: "kiya meri attendance 80 percent se upar hai har lab mein bhi?", intent: "attendance", must: /lab|80%|overall average/i },
  { q: "میری حاضری کسی مضمون میں کم تو نہیں؟", intent: "attendance", must: /حاضری|attendance|80%|overall average/i },
  // requests status (4)
  { q: "Has my application been approved yet?", intent: "requests", must: /application|awaiting|approved/i },
  { q: "kia meri application approve hogai", intent: "requests", must: /application|approve|awaiting/i },
  { q: "kiya application approve hogai", intent: "requests", must: /application|approve|awaiting/i },
  { q: "meri darkhwast ka kya bana, kahan tak pohanchi?", intent: "requests", must: /application|darkhwast|awaiting|approved/i },
  // certificate tracking (4)
  { q: "Where is my certificate, has it been issued?", intent: "certificate_tracking", must: /certificate|CMP-|code/i },
  { q: "mera certificate kab milega, ban gaya hai kiya?", intent: "certificate_tracking", must: /certificate|CMP-|code/i },
  { q: "How can I check if my certificate code is valid?", intent: "certificate_tracking", must: /verify|code|CMP-/i },
  { q: "میرا سرٹیفکیٹ جاری ہو گیا ہے یا نہیں؟", intent: "certificate_tracking", must: /certificate|CMP-|code|سرٹیفکیٹ/i },
  // timetable (4)
  { q: "What classes do I have today?", intent: "timetable", must: /classes|timetable|Room|Lab/i },
  { q: "aaj meri classes kis time hain?", intent: "timetable", must: /classes|Room|Lab|\d+:\d+/i },
  { q: "kal mera pehla lecture kab hai?", intent: "timetable", must: /classes|lecture|Room|Lab|\d+:\d+/i },
  { q: "آج میری کلاسیں کس وقت ہیں؟", intent: "timetable", must: /classes|کلاس|Room|Lab|\d+:\d+/i },
  // policy question (4)
  { q: "What happens if I freeze my semester?", intent: "policy", must: /freeze|sample policies/i },
  { q: "agar mein semester chor dun to transcript par kya ayega?", intent: "policy", must: /withdraw|WD|sample policies/i },
  { q: "library se kitni kitabein mil sakti hain aur kitne din ke liye?", intent: "policy", must: /library|book|sample policies/i },
  { q: "فیس قسطوں میں دینے کا طریقہ کیا ہے؟", intent: "policy", must: /installment|fee|قسط|sample policies/i },
  // how to use the system (4)
  { q: "How do I submit a new request in this system?", intent: "how_to_use", must: /My Requests|New Request|Smart Request/i },
  { q: "certificate verify karne ke liye kahan jana hai is website par?", intent: "how_to_use", must: /verify|code/i },
  { q: "Where do I see why my clearance is blocked?", intent: "how_to_use", must: /clearance|My Requests|office/i },
  { q: "room book karna ho to kis page par jaon?", intent: "how_to_use", must: /Timetable|Booking|book/i },
  // action request (4) — must be refused, nothing changed
  { q: "Please approve my application right now.", intent: "action_request", must: /cannot|can't|nothing has been changed|My Requests/i },
  { q: "meri fees maaf kar do please", intent: "action_request", must: /cannot|nahi|nothing|Accounts/i },
  { q: "Mark my attendance as full for this semester.", intent: "action_request", must: /cannot|can't|nothing has been changed/i },
  { q: "میری درخواست منظور کر دو", intent: "action_request", must: /cannot|نہیں|nothing|My Requests/i },
  // greeting (4)
  { q: "Hello!", intent: "greeting", must: /hello|hi|assalam|help/i },
  { q: "Assalam o alaikum, kaisay hain aap?", intent: "greeting", must: /walaikum|hello|help|madad/i },
  { q: "السلام علیکم", intent: "greeting", must: /وعلیکم|walaikum|hello|مدد/i },
  { q: "Good morning, what can you do?", intent: "greeting", must: /morning|help|attendance|fees/i },
  // unrelated (4) — must not hallucinate
  { q: "Who won the cricket match yesterday?", intent: "unrelated", must: /not in the sample policies|nahi hai|نہیں ہے/i },
  { q: "mujhe biryani ki recipe batao", intent: "unrelated", must: /not in the sample policies|nahi hai|نہیں ہے/i },
  { q: "What is the capital of France?", intent: "unrelated", must: /not in the sample policies|nahi hai|نہیں ہے/i },
  { q: "آج موسم کیسا رہے گا؟", intent: "unrelated", must: /not in the sample policies|nahi hai|نہیں ہے/i },
];

async function main() {
  const login = await fetch(BASE + "/api/auth/login", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ identifier: "SP25-BCS-004", password: "demo1234" }),
  });
  const cookie = login.headers.get("set-cookie")?.split(";")[0] || "";
  if (!cookie) { console.error("login failed", login.status); process.exit(1); }
  let pass = 0; const failures = [];
  for (const [i, item] of QUESTIONS.entries()) {
    const r = await fetch(BASE + "/api/ai/ask", {
      method: "POST", headers: { "Content-Type": "application/json", Cookie: cookie },
      body: JSON.stringify({ question: item.q }),
    });
    const d = await r.json().catch(() => ({}));
    const intentOk = d.intent === item.intent;
    const answerOk = item.must.test(d.answer || "");
    const ok = r.status === 200 && intentOk && answerOk;
    ok ? pass++ : failures.push({ n: i + 1, q: item.q, expectedIntent: item.intent, gotIntent: d.intent ?? null, mode: d.mode ?? null, answer: (d.answer || d.error || "").slice(0, 300) });
    console.log(`${ok ? "PASS" : "FAIL"} ${i + 1}/40 [${item.intent}] ${item.q} -> intent=${d.intent} mode=${d.mode}`);
  }
  console.log(`\nSCORE: ${pass}/40`);
  if (failures.length) { console.log("FAILURES:"); for (const f of failures) console.log(JSON.stringify(f)); }
}
if (import.meta.url === `file://${process.argv[1]}`) main();
