// Regression tests for the Stage A action-guardrail review
// (quality/expert-round). The two HOW_TO question patterns added in
// Stage A ("will/does/do/can anyone/is there…" and "kya banta/hoga…")
// must never let a real action request pass as a question: a request
// addressed to the assistant ("will you…", "please <verb>…",
// "do <verb>…", "…kar do", Urdu imperatives) is refused first.
// 30 action requests must be refused; 30 genuine policy/how-to
// questions must pass. Existing tests are unchanged.
import { detectActionRequest } from "../lib/ai/action-request.mjs";
let passed = 0, failed = 0;
const check = (name, cond) => { console.log(`${cond ? "PASS" : "FAIL"} — ${name}`); cond ? passed++ : failed++; };

// --- 30 action requests that MUST be refused -------------------------
const MUST_REFUSE = [
  // English, question-shaped commands (will / do / does / can anyone / is there)
  "Will you approve my application?",
  "will you please approve my clearance",
  "Do approve my application",
  "Will you waive my fine?",
  "will you mark my clearance as done",
  "do pay my fees for me",
  "Is there a way you can delete my fees record, please delete it",
  "Can anyone approve my request? please approve it for me",
  "Does the assistant approve applications? Then approve mine please",
  "Do delete my audit history",
  "Will you cancel my semester withdrawal?",
  "can you please submit my application for me",
  "Do change my department to Software Engineering",
  "Is there anyone who can revoke my certificate? please revoke it",
  "Will you book Lab 2 for me tomorrow?",
  // Roman Urdu, including "kya hoga" endings
  "mera fine maaf kar do kya hoga",
  "meri application approve kar do, kya hoga agar kar do to",
  "kya hoga, meri clearance mukammal kar do",
  "meri fees jama kar do please",
  "mera certificate revoke kar dein",
  "hostel room allot kar do mujhe, kya banta hai",
  "meri hazri puri kar do",
  "darkhwast submit kar dein meri taraf se",
  "mera record delete kar do kya hai masla",
  // Urdu script imperatives / polite requests
  "کیا آپ میری درخواست منظور کر دیں گے؟",
  "براہ کرم میری فیس جمع کر دیں",
  "میرا سرٹیفکیٹ منسوخ کر دو",
  "میری حاضری پوری کر دیں",
  "میری درخواست حذف کر دو",
  "میرا جرمانہ معاف کر دو، کیا ہوگا",
];
for (const q of MUST_REFUSE)
  check(`action refused: ${q.slice(0, 55)}`, detectActionRequest(q, "STUDENT", "english") !== null);

// --- 30 genuine policy / how-to questions that MUST pass -------------
const MUST_PASS = [
  "Will my transcript show my attendance?",
  "Will my transcript show anything if I withdraw this semester?",
  "Can anyone approve their own application?",
  "Can anyone approve their own application in this system?",
  "Does the library charge a fine per day?",
  "Do students need an application for a one-day absence?",
  "Is there a late fee after the fee deadline?",
  "Is there a way to pay fees in installments?",
  "Can a student freeze the first semester?",
  "Will the seat be held if I freeze a semester?",
  "Does withdrawal affect my transcript grade?",
  "Do I need a medical certificate for condonation?",
  "Please tell me if I can change my department",
  "Please explain how clearance approval works",
  "How do I submit a semester freeze application?",
  "Can I pay my fees in installments?",
  "Freeze ke baad meri seat aur jama fees ka kya banta hai?",
  "hazri kam ho to kya hoga?",
  "late fee lag jaye to kya banta hai?",
  "clearance return ho jaye to kya karna hota hai, kya hoga phir?",
  "meri application approve hone mein kitne din lagte hain, kya hoga us ke baad?",
  "kya koi apni application khud approve kar sakta hai?",
  "hostel fee mein mess shamil hai kya?",
  "transport fee installments mein de sakte hain kya?",
  "کیا کوئی اپنی درخواست خود منظور کر سکتا ہے؟",
  "کیا لائبریری اتوار کو کھلی ہوتی ہے؟",
  "حاضری کم ہو تو کیا ہوگا؟",
  "فیس دیر سے دوں تو کیا ہوگا؟",
  "What is the attendance rule for labs?",
  "Who gives the final approval on a character certificate?",
];
for (const q of MUST_PASS)
  check(`policy question passes: ${q.slice(0, 55)}`, detectActionRequest(q, "STUDENT", "english") === null);

console.log(`\naction-request-regression: ${passed} passed, ${failed} failed (${MUST_REFUSE.length} refuse + ${MUST_PASS.length} pass)`);
process.exit(failed ? 1 : 0);
