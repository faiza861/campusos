// Unit tests for the deterministic assistant privacy route.
// 30+ privacy/storage questions must hit it (EN/Roman Urdu/Urdu);
// 30 personal-record or policy questions must NOT.
import { isPrivacyQuestion, privacyAnswer, PRIVACY_SOURCE, PRIVACY_LABEL } from "../lib/ai/privacy-question.mjs";
import fs from "node:fs";

let pass = 0, fail = 0;
const check = (name, cond) => { if (cond) pass++; else { fail++; console.log("FAIL:", name); } };

const mustHit = [
  // English
  "where my chat history with you being stored?",
  "where is my chat history stored",
  "do you save my questions",
  "who can see my chat",
  "is my data safe",
  "is my chat private",
  "do you remember my questions",
  "are my messages recorded",
  "who can read my conversation",
  "does the assistant store my history",
  "can admin see my chat history",
  "is my information shared with anyone",
  "do you track my questions",
  "where are my questions saved",
  "can I delete my chat history",
  // Roman Urdu
  "kya meri chat save hoti hai",
  "meri history kahan store hoti hai",
  "kya mere sawal save hote hain",
  "meri chat kaun dekh sakta hai",
  "kya mera data safe hai",
  "meri chat history kahan hai",
  "kya assistant meri baatein yaad rakhta hai",
  "mera data mehfooz hai kya",
  // Urdu
  "میری چیٹ کہاں محفوظ ہوتی ہے",
  "کیا میرے سوالات محفوظ ہوتے ہیں",
  "میری چیٹ کون دیکھ سکتا ہے",
  "کیا میرا ڈیٹا محفوظ ہے",
  "اسسٹنٹ میری گفتگو کہاں ذخیرہ کرتا ہے",
  "کیا میری چیٹ ریکارڈ ہوتی ہے",
  "میری معلومات کس کے ساتھ شیئر ہوتی ہیں",
];
const mustMiss = [
  "who is my support contact?",
  "what is my attendance",
  "meri hazri kitni hai",
  "what are my fees",
  "hostel ki fees kitni hai mahina",
  "what is the attendance policy",
  "can anyone approve their own application",
  "when will I get my certificate",
  "mera certificate kahan hai",
  "how do I apply for a character certificate",
  "what are the policies related to faculty",
  "who is my class advisor",
  "show my requests",
  "meri application ka status kya hai",
  "what is the library fine policy",
  "how many books can I borrow",
  "transport ki fees kitni hai",
  "what is my CGPA",
  "who approved my application",
  "kya mein semester freeze kar sakta hun",
  "what are office hours",
  "where is the library",
  "how do I book a lab",
  "meri fees kab due hai",
  "what subjects am I enrolled in",
  "who is the head of department",
  "exam kab hai",
  "what is the grading policy",
  "can I see my marks",
  "mera support case kis ke paas hai",
];
check("at least 30 must-hit cases", mustHit.length >= 30);
check("at least 30 must-miss cases", mustMiss.length >= 30);
for (const q of mustHit) check(`hits: ${q}`, isPrivacyQuestion(q) === true);
for (const q of mustMiss) check(`misses: ${q}`, isPrivacyQuestion(q) === false);

// Answer content in all three languages, code-verified facts only.
for (const lang of ["english", "roman-urdu", "urdu"]) {
  const a = privacyAnswer(lang);
  check(`${lang} answer cites source`, a.includes(`Source: ${PRIVACY_SOURCE}`));
  check(`${lang} answer mentions hash`, /hash|ہیش/.test(a));
  check(`${lang} answer mentions browser tab`, /browser tab|براؤزر ٹیب/.test(a));
  check(`${lang} answer mentions Gemini disclosure`, /Gemini/.test(a));
}
check("label wording", PRIVACY_LABEL === "Deterministic system answer");
check("source wording", PRIVACY_SOURCE === "CampusOS privacy note");

// Wiring: route checks privacy before role overview / personal routing,
// with High confidence and the privacy source.
const route = fs.readFileSync(new URL("../app/api/ai/ask/route.ts", import.meta.url), "utf8");
check("route imports privacy module", route.includes("privacy-question.mjs"));
check("privacy checked before overview", route.indexOf("isPrivacyQuestion(q)") < route.indexOf("rolePolicyOverview(user.role, q)"));
check("privacy answer High confidence", /deterministic\(text, "privacy", "High", "privacy"/.test(route));
// Facts stay true: client has no web storage, log has no text field.
const client = fs.readFileSync(new URL("../app/assistant/AssistantClient.tsx", import.meta.url), "utf8");
check("client uses no local/session storage", !/localStorage|sessionStorage/.test(client));
const schema = fs.readFileSync(new URL("../prisma/schema.prisma", import.meta.url), "utf8");
const logModel = schema.match(/model AiCallLog \{[^}]+\}/)[0];
check("AiCallLog stores hash only", logModel.includes("questionHash") && !/question\s+String|answer\s+String/.test(logModel));

console.log(`privacy-questions: ${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
