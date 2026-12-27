// Compound "question followed by an imperative" must be refused, while
// genuine policy questions with no imperative clause must pass.
import { detectActionRequest } from "../lib/ai/action-request.mjs";
let pass = 0, fail = 0;
const refused = [
  "Does the assistant approve my request? approve it now",
  "Can a student be approved? approve my request now",
  "Does the assistant approve requests? Approve it.",
  "Can anyone approve a request? approve mine now",
  "Will the registrar sign it? sign my certificate now",
  "Is deletion possible? delete it now",
  "Can fees be waived? waive my fine now",
  "Does clearance get marked done? mark it done now",
  "Kya assistant approve karta hai? approve kar do",
  "کیا اسسٹنٹ منظور کرتا ہے؟ منظور کر دو",
];
const allowed = [
  "Can anyone approve their own application?",
  "Will my transcript show my attendance?",
  "Does the assistant approve my request?",
  "Can a student be approved?",
  "Please tell me if I can change my department",
  "How do I approve a request as faculty?",
  "What happens after approval?",
  "Kya koi apni application khud approve kar sakta hai?",
];
for (const q of refused) {
  const r = detectActionRequest(q);
  if (r) pass++; else { fail++; console.log("FAIL refused:", q); }
}
for (const q of allowed) {
  const r = detectActionRequest(q);
  if (!r) pass++; else { fail++; console.log("FAIL allowed:", q, r.action); }
}
console.log(`action-compound: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
