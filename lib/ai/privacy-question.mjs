// Deterministic route for questions about the assistant's own data
// handling, privacy and storage. Facts verified against the code:
// - app/assistant/AssistantClient.tsx keeps messages in React state
//   (useState) only; no localStorage/sessionStorage. The last 4 turns
//   are sent with each question so follow-ups can be resolved.
// - app/api/ai/ask/route.ts logs each call in AiCallLog with model,
//   prompt version, latency, fallback flag and sha256(question) only
//   (prisma/schema.prisma AiCallLog has no text/answer field).
// - Personal-record answers are computed for the session user only
//   (lib/ai/personal.ts queries by session user.id).
// - When GEMINI_API_KEY is set, the question (and cited passages) is
//   sent to Google Gemini to classify/answer; offline it is not.

const CHAT_CONTEXT =
  /\b(chat|conversation|history|question|questions|assistant|messages?)\b|چیٹ|گفتگو|سوالات|سوال|اسسٹنٹ|پیغامات/;
const DATA_CONTEXT = /\b(my|meri|mera|mere)\s+(data|information|info)\b|میرا ڈیٹا|میری معلومات/;
const HANDLING =
  /\b(stored?|storage|save[ds]?|saving|kept|keep|recorded?|logged?|see|seen|read|access|safe|privacy|private|share[ds]?|shared|track(ed|ing)?|delete[ds]?|remember(ed|s)?|hot[ai] hai|hota hai|kahan|kaun|kon|dekh|mahfooz|mehfooz)\b|محفوظ|ذخیرہ|دیکھ|پرائیویسی|سیو|ریکارڈ|کہاں|کون|حذف|شیئر/;
// Roman Urdu phrasings where the handling word is part of the phrase.
const ROMAN_PHRASES = [
  /\b(chat|history|sawal|question).{0,30}\b(save|store|record|delete)\b/,
  /\b(save|store)\s+hot[ai]\b/,
  /\bmeri\s+(chat|history)\b/,
  /\b(chat|history)\s+(kaun|kon|kis)\b/,
  /\bdata\s+(safe|mahfooz|mehfooz|private)\b/,
  /\byaad\s+(rakhta|rakhti|rehta)\b/,
];

export function isPrivacyQuestion(q) {
  const t = String(q || "").toLowerCase();
  if (!t.trim()) return false;
  // Audit/application/request history is a records screen, not chat
  // history — unless the question is actually about the chat itself.
  if (/\b(audit|application|request|certificate|booking)\b[^?]*\b(history|log)\b/.test(t) && !/\b(chat|conversation)\b|چیٹ|گفتگو/.test(t)) return false;
  if (ROMAN_PHRASES.some((re) => re.test(t))) return true;
  const context = CHAT_CONTEXT.test(t) || DATA_CONTEXT.test(t);
  return context && HANDLING.test(t);
}

const ANSWERS = {
  english:
    "Your chat on this page is kept only in your browser tab for this visit; it is not saved on the server, and it disappears when you leave or reload the page. " +
    "With each question, the last few turns are sent to the server only so follow-up questions can be understood. " +
    "For each question the server stores only a one-way hash of the question, together with the model name, response time and whether a fallback was used — never the question text and never the answer. " +
    "When the Gemini AI service is enabled, your question (and the policy passages used) is sent to Google Gemini to produce the answer; when it is not enabled, answers are produced on this server only. " +
    "Answers about your own record are computed from the database for your signed-in account only; another student's record is never shown. " +
    "Source: CampusOS privacy note",
  "roman-urdu":
    "Is page par aap ki chat sirf aap ke browser tab mein is visit ke liye rehti hai; server par save nahi hoti, aur page chhorne ya reload karne par khatam ho jati hai. " +
    "Har sawal ke saath pichle kuch sawal-jawab server ko sirf is liye bheje jate hain taake follow-up sawal samjha ja sake. " +
    "Har sawal par server sirf sawal ka one-way hash store karta hai, model ka naam, response time aur fallback use hua ya nahi — sawal ka text aur jawab kabhi store nahi hota. " +
    "Jab Gemini AI service on ho to aap ka sawal (aur istemal shuda policy passages) jawab banane ke liye Google Gemini ko bheja jata hai; jab on na ho to jawab sirf isi server par banta hai. " +
    "Aap ke apne record ke jawab database se sirf aap ke signed-in account ke liye bante hain; kisi doosre student ka record kabhi nahi dikhaya jata. " +
    "Source: CampusOS privacy note",
  urdu:
    "اس صفحے پر آپ کی چیٹ صرف آپ کے براؤزر ٹیب میں اس وزٹ کے لیے رہتی ہے؛ سرور پر محفوظ نہیں ہوتی، اور صفحہ چھوڑنے یا دوبارہ لوڈ کرنے پر ختم ہو جاتی ہے۔ " +
    "ہر سوال کے ساتھ پچھلے چند سوال و جواب سرور کو صرف اس لیے بھیجے جاتے ہیں تاکہ فالو اپ سوال سمجھا جا سکے۔ " +
    "ہر سوال پر سرور صرف سوال کا ون وے ہیش محفوظ کرتا ہے، ماڈل کا نام، جواب کا وقت اور فال بیک استعمال ہوا یا نہیں — سوال کا متن اور جواب کبھی محفوظ نہیں ہوتا۔ " +
    "جب Gemini AI سروس آن ہو تو آپ کا سوال (اور استعمال شدہ پالیسی اقتباسات) جواب بنانے کے لیے Google Gemini کو بھیجا جاتا ہے؛ جب آن نہ ہو تو جواب صرف اسی سرور پر بنتا ہے۔ " +
    "آپ کے اپنے ریکارڈ کے جوابات ڈیٹا بیس سے صرف آپ کے سائن ان اکاؤنٹ کے لیے بنتے ہیں؛ کسی دوسرے طالب علم کا ریکارڈ کبھی نہیں دکھایا جاتا۔ " +
    "Source: CampusOS privacy note",
};

export function privacyAnswer(language) {
  return ANSWERS[language] || ANSWERS.english;
}
export const PRIVACY_SOURCE = "CampusOS privacy note";
export const PRIVACY_LABEL = "Deterministic system answer";
