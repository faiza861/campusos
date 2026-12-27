// Unit tests for deterministic policy-article answer formatting
// (lib/ai/policy-format.mjs): offline bullet format built only from the
// article's own sentences, online Gemini rewrite validation (invented
// numbers/roles/promises rejected), silent fallback on Gemini failure,
// and all three languages. No network, no database, no API key.
import {
  offlinePolicyAnswer, formatPolicyAnswer, validateRewrite,
  OFFLINE_POLICY_LABEL, ONLINE_POLICY_LABEL,
} from "../lib/ai/policy-format.mjs";
import { rolePolicyOverview } from "../lib/ai/role-articles.mjs";

let passed = 0, failed = 0;
function check(name, ok, detail = "") {
  if (ok) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}
const bulletsOf = (answer) => answer.split("\n").filter((l) => l.startsWith("• "));

const faculty = rolePolicyOverview("FACULTY", "what are the policies related to faculty of this university");

// --- Offline format (English) ---
const offEn = await formatPolicyAnswer(faculty, "en", null);
check("offline: label is the no-AI-model label", offEn.label === OFFLINE_POLICY_LABEL && offEn.online === false);
check("offline: one-line intro naming the article",
  offEn.answer.startsWith("From sample policies: Faculty Policies and Responsibilities"));
const offBullets = bulletsOf(offEn.answer);
check("offline: 3-6 bullets", offBullets.length >= 3 && offBullets.length <= 6, `n=${offBullets.length}`);
check("offline: every bullet is a verbatim article sentence (no new words)",
  offBullets.every((b) => faculty.body.includes(b.slice(2))));
check("offline: key rules present (own department, cannot see fees, 80%)",
  /own department/.test(offEn.answer) && /cannot see student fee/.test(offEn.answer) && /80%/.test(offEn.answer));
check("offline: ends with Source line", offEn.answer.endsWith("Source: Faculty Policies and Responsibilities"));
check("offline: not a raw dump of the whole article in one block",
  !offEn.answer.includes(faculty.body));

// --- Offline format (Roman Urdu + Urdu framing, article sentences kept) ---
const offRu = offlinePolicyAnswer(faculty, "roman-urdu");
check("offline Roman Urdu: intro framing, bullets, source",
  offRu.startsWith("Sample policies se: Faculty Policies and Responsibilities")
  && bulletsOf(offRu).length >= 3 && offRu.endsWith("Source: Faculty Policies and Responsibilities"));
const offUr = offlinePolicyAnswer(faculty, "urdu");
check("offline Urdu: intro framing, bullets, source",
  offUr.startsWith("نمونہ پالیسیوں سے: Faculty Policies and Responsibilities")
  && bulletsOf(offUr).length >= 3 && offUr.endsWith("Source: Faculty Policies and Responsibilities"));

// Short student overview still gets 3 bullets without truncating the list.
const student = rolePolicyOverview("STUDENT", "kia tm mjhy policy ky barey mein bta skty ho");
const offStudent = offlinePolicyAnswer(student, "roman-urdu");
check("offline student overview: 3 bullets, full topic list kept",
  bulletsOf(offStudent).length === 3 && /timetable/.test(offStudent) && /medical leave/.test(offStudent));

// --- Online rewrite accepted when faithful (mocked Gemini, 3 languages) ---
const goodEn = [
  "• Faculty review applications only from students of their own department, before the Department Admin / Registrar gives final approval.",
  "• Students are followed up when any lecture or lab is below 80%, or marks are below 50%.",
  "• Faculty cannot see student fee balances or private counselling notes.",
  "• Approvals are made on the Review Queue screen, never by the assistant.",
].join("\n");
const onEn = await formatPolicyAnswer(faculty, "en", async () => ({ text: goodEn, model: "mock-gemini" }));
check("online EN: accepted, Gemini label, model kept",
  onEn.online === true && onEn.label === ONLINE_POLICY_LABEL && onEn.model === "mock-gemini"
  && onEn.answer.includes("below 80%") && onEn.answer.endsWith("Source: Faculty Policies and Responsibilities"));

const goodRu = [
  "• Faculty sirf apne department ke students ki applications review karte hain.",
  "• Agar lecture ya lab 80% se kam ho ya marks 50% se kam hon to student ko follow up kiya jata hai.",
  "• Faculty student ki fee balance nahi dekh sakte.",
  "• Manzoori Review Queue screen par hoti hai, assistant kabhi approve nahi karta.",
].join("\n");
const onRu = await formatPolicyAnswer(faculty, "roman-urdu", async () => ({ text: goodRu, model: "mock-gemini" }));
check("online Roman Urdu: accepted with Roman Urdu intro",
  onRu.online === true && onRu.answer.startsWith("Sample policies se:") && onRu.answer.includes("80%"));

const goodUr = [
  "• فیکلٹی صرف اپنے شعبے کے طلبہ کی درخواستیں دیکھتی ہے۔",
  "• اگر حاضری 80% سے کم ہو یا نمبر 50% سے کم ہوں تو طالب علم کی پیروی کی جاتی ہے۔",
  "• فیکلٹی طالب علم کی فیس نہیں دیکھ سکتی۔",
  "• منظوری جائزہ قطار اسکرین پر ہوتی ہے، معاون کبھی منظور نہیں کرتا۔",
].join("\n");
const onUr = await formatPolicyAnswer(faculty, "urdu", async () => ({ text: goodUr, model: "mock-gemini" }));
check("online Urdu: accepted with Urdu intro",
  onUr.online === true && onUr.answer.startsWith("نمونہ پالیسیوں سے:") && onUr.answer.includes("80%"),
  JSON.stringify(validateRewrite(goodUr, faculty)));

// --- Validation rejects invented content -> silent offline fallback ---
const inventedNumber = goodEn.replace("below 80%", "below 75%");
check("validation: invented percentage rejected",
  validateRewrite(inventedNumber, faculty).ok === false
  && /invented-number/.test(validateRewrite(inventedNumber, faculty).reason));
const onBadNumber = await formatPolicyAnswer(faculty, "en", async () => ({ text: inventedNumber, model: "mock-gemini" }));
check("online invented number: falls back to offline format + label",
  onBadNumber.online === false && onBadNumber.label === OFFLINE_POLICY_LABEL
  && onBadNumber.answer === offEn.answer && !/75%/.test(onBadNumber.answer));

const inventedOffice = goodEn + "\n• The Transport Office handles all faculty requests.";
check("validation: invented office rejected", validateRewrite(inventedOffice, faculty).ok === false);
const promise = goodEn.replace("never by the assistant.", "and I will approve it for you, guaranteed.");
check("validation: action/promise rejected", validateRewrite(promise, faculty).ok === false);
check("validation: non-bullet output rejected",
  validateRewrite("Faculty policies are simple and fair for everyone here.", faculty).ok === false);
check("validation: too few bullets rejected",
  validateRewrite("• Faculty review own-department applications.\n• Faculty cannot see fees.", faculty).ok === false);

// --- Fallback on Gemini failure (error / timeout / quota all throw) ---
for (const [name, err] of [["error", new Error("Gemini HTTP 500")], ["timeout", new Error("The operation was aborted due to timeout")], ["quota", new Error("Gemini HTTP 429")]]) {
  const r = await formatPolicyAnswer(faculty, "en", async () => { throw err; });
  check(`fallback on Gemini ${name}: offline format + label, no error shown`,
    r.online === false && r.label === OFFLINE_POLICY_LABEL && r.answer === offEn.answer);
}
const empty = await formatPolicyAnswer(faculty, "en", async () => ({ text: "", model: "mock-gemini" }));
check("fallback on empty Gemini reply", empty.online === false && empty.answer === offEn.answer);

console.log(`\npolicy-format: ${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
