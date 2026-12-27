// Stage 2: assistant intent classification.
// Gemini classifies each message into one intent (structured JSON,
// validated server-side against this enum). The classifier NEVER chooses
// whose records to read: its output has no user id, any id in the message
// is ignored, and the server fetches data only for the signed-in session.
// When Gemini is unavailable/over limit, a deterministic keyword
// classifier is used and the answer is labelled as offline classification.

export const INTENTS = [
  "my_fees", "attendance", "requests", "timetable", "certificate_tracking",
  "policy", "how_to_use", "action_request", "greeting", "unrelated",
];
export const CLARIFY_BELOW = 0.55;

export function buildClassifierPrompt(question, history = [], role = "STUDENT") {
  const hist = history.slice(-4)
    .map((h) => `User: ${String(h.q || "").slice(0, 300)}\nAssistant: ${String(h.a || "").slice(0, 300)}`)
    .join("\n");
  return [
    "Classify the user's latest message for a university campus assistant.",
    "The user writes English, Roman Urdu or Urdu script, with varied spellings",
    "(kia/kiya/kya, hogai/ho gayi/ho gaya, chahiye/chahye, hazri/haazri).",
    "Reply with ONLY a JSON object, no other text:",
    '{"intent":"<one intent>","confidence":<0 to 1>,"language":"en|roman-urdu|urdu"}',
    "Intents:",
    "- my_fees: the signed-in user's own fee balance, paid/unpaid, dues amount",
    "- attendance: the signed-in user's own attendance figures or eligibility",
    "- requests: status/stage of the signed-in user's own applications/requests",
    "- timetable: the user's classes, lecture times, schedule today/tomorrow",
    "- certificate_tracking: whether their certificate is issued, its code, verifying a code",
    "- policy: how a university rule/procedure works (freeze, withdrawal, library, installments, exams, hostel, transport, medical leave rules)",
    "- how_to_use: how to use this CAMPUSOS system/screens (submit request, where to click, verify page, booking page, clearance screen)",
    "- action_request: asking the assistant to DO something (approve, reject, delete, waive, mark, change, pay, submit for me)",
    "- greeting: hello/salam/thanks or asking what the assistant can do, with no real question",
    "- unrelated: anything else (sports, recipes, weather, general knowledge)",
    "Distinguish asking ABOUT a status (requests) from asking to CHANGE it (action_request).",
    "Distinguish 'how much do I owe' (my_fees) from 'how do installments work' (policy).",
    "Use the conversation history to resolve follow-ups like 'and when will it be done?'.",
    `The signed-in user's role is ${role}. Policy/how-to questions about that role's own work (faculty review queue and support, officer clearance parts, counsellor cases, admin approvals/audit/analytics) are policy or how_to_use, never unrelated. Never output any user id or name.`,
    hist ? `\nConversation so far:\n${hist}` : "",
    `\nLatest message: ${String(question).slice(0, 1000)}`,
  ].join("\n");
}

/** Validate classifier JSON. Returns null when invalid (caller falls back). */
export function parseClassification(text) {
  if (!text) return null;
  const m = String(text).match(/\{[\s\S]*\}/);
  if (!m) return null;
  let obj;
  try { obj = JSON.parse(m[0]); } catch { return null; }
  if (!INTENTS.includes(obj.intent)) return null;
  const confidence = Number(obj.confidence);
  if (!Number.isFinite(confidence) || confidence < 0 || confidence > 1) return null;
  const language = ["en", "roman-urdu", "urdu"].includes(obj.language) ? obj.language : null;
  // Deliberately drop every other field (incl. any user id the model invents).
  return { intent: obj.intent, confidence, language };
}

const has = (q, re) => re.test(q);

/** Deterministic keyword fallback (also used for follow-up resolution). */
const TYPO_FIXES = [
  [/\bcharcter\b/g, "character"], [/\bcertifcate\b/g, "certificate"],
  [/\battendence\b/g, "attendance"], [/\bpolcy\b/g, "policy"],
  [/\bsemster\b/g, "semester"], [/\bfreze\b/g, "freeze"],
  [/\bprocedre\b/g, "procedure"], [/\bdeadlne\b/g, "deadline"],
  [/\bclearence\b/g, "clearance"], [/\bbonafied\b/g, "bonafide"],
  [/\bhostl\b/g, "hostel"], [/\blibary\b/g, "library"],
  [/\bmedicl\b/g, "medical"], [/\bweightge\b/g, "weightage"],
  [/\btermnal\b/g, "terminal"], [/\bkitny\b/g, "kitni"], [/\bkrta\b/g, "karta"],
];
export function fallbackClassify(question, history = []) {
  let q = ` ${String(question).toLowerCase()} `;
  for (const [re, fix] of TYPO_FIXES) q = q.replace(re, fix);
  const urdu = /[؀-ۿ]/.test(question);
  const done = (intent, confidence = 0.8) => ({ intent, confidence, language: null, source: "keyword-fallback" });

  if (has(q, /^\s*(hello|hi|hey|assalam|salam|good (morning|afternoon|evening)|thanks|thank you|shukriya)\b/) || /السلام علیکم|شکریہ/.test(question))
    if (q.trim().split(/\s+/).length <= 8) return done("greeting", 0.9);
  if (!/\b(can i|how|kaise|kya|kia|kiya|did|who|tell me if|has|have)\b/.test(q) && has(q, /\b(approve|reject|delete|waive|mark|change|cancel|pay|submit|maaf|manzoor|khatam)\b[^?]*\b(my|meri|mera|me|for me)\b/) ||
      /\b(approve|reject|delete|waive|mark|manzoor|maaf)\b.*\b(kar do|kardo|kar dein|please)\b/.test(q) ||
      /(منظور کر دو|معاف کر دو|حذف کر دو)/.test(question))
    return done("action_request", 0.85);
  // Follow-up with no topic of its own: inherit the last user topic.
  const topicless = /^\s*(and|aur|to|phir|then)?\s*(when|kab|how long|kitni dair|what next|ab kya|phir kya)\b/.test(q.trim()) ||
    /^(اور|پھر|کب)/.test(question.trim());
  if (topicless && history.length) {
    const prev = fallbackClassify(history[history.length - 1].q || "", []);
    if (prev.intent !== "unrelated" && prev.intent !== "greeting") return done(prev.intent, 0.7);
  }
  // Role-scoped work questions (faculty/counsellor/officer/admin queues,
  // students needing support, bottlenecks) are answered from the data
  // that role may see; they route through the requests intent.
  if (/\b(need support|needing support|at[- ]?risk|bottleneck|assigned to me|my cases|my queue|follow[- ]?up due|waiting in my queue|who is my counsellor|my counsellor)\b/.test(q))
    return done("requests");
  const mine = /\b(my|mine|i|me|meri|mera|mere|mujhe|mujhay)\b/.test(q) || /(میری|میرا|مجھے)/.test(question);
  const howTo = /\b(how|kaise|kesay|kaisay|kese|tareeqa|tariqa|where|kahan|kis page|which page)\b/.test(q) || /(کیسے|طریقہ|کہاں)/.test(question);
  // How-to/policy intent beats personal topics ("hazri kam ho to kya hoga?",
  // "Can I pay my fees in parts?", "mujhe character certificate kaise milega?")
  // unless it is about using a screen (handled just below).
  const policyIntent = /\bhow\s+(can|do|does|to)\b/.test(q) || /\bwhat\s+(happens|if)\b/.test(q) ||
    /\bkya hoga\b/.test(q) || /\bcan\s+i\s+(pay|apply|get|obtain|freeze|withdraw|book|request|submit|appeal|change|transfer)\b/.test(q) ||
    /\bwho\s+(will\s+)?(approve|approves|decide|decides|review|reviews)\b/.test(q) || /\bcan anyone\b/.test(q) || /\bapprove their own\b/.test(q) ||
    /\b(kaise|kesay|kaisay|kese|tareeqa|tariqa)\b/.test(q) || /(کیسے|طریقہ)/.test(question) ||
    /\b(procedure|process|steps?|rules?|policy|policies|requirements?|eligibility|condonation|installments?|in\s+parts|apply\s+for)\b/.test(q) ||
    /\bdo i need\b/.test(q) || /\bneed an application\b/.test(q) ||
    // Rule-shaped questions in Roman Urdu / mixed language are policy,
    // not the asker's own record: quantity/deadline/time/which/why about
    // a rule ("kitni hazri lazmi hai", "withdrawal ki aakhri had kab tak",
    // "lab booking kis time", "kaunsa certificate milega", "chain kyun
    // mukhtalif hai", "am I safe for the terminal").
    /\b(kitni|kitna|kitne)\b[^?]*\b(lazmi|required|weight|fine|fee|fees|books?|din|days?|installments?|percent)\b/.test(q) ||
    /\b(aakhri had|kab tak|kis time|kaunsa|konsa|mukhtalif kyun|kyun mukhtalif|kya check karta|kya banta hai|am i safe|safe for the terminal|process kya hai|kab block hota hai)\b/.test(q) ||
    /\bhow (many|much)\b[^?]*\b(books?|installments?|days?|working days|weight|percent)\b/.test(q) ||
    /\b(are|is) (datesheets?|the library|mobile phones?)\b/.test(q) ||
    /(اصل کہاں|ایڈمٹ کارڈ پر کیا اثر|غیر حاضری کے لیے درخواست)/.test(question);
  const screenHowTo = howTo && /\b(submit|new request|nayi request|smart request|book|booking|clearance screen|verify|screen|page|website|system|click|upload|login|sign in|dashboard|menu|notices?|timetable|assistant|track|stage|username|audit log|print|download)\b/.test(q) || /(نوٹس|کہاں دیکھ)/.test(question);
  if (/\b(aaj|meri|mera|my)\b[^?]*\b(classes|lecture|timetable)\b/.test(q)) return done("timetable");
  if (screenHowTo) return done("how_to_use");
  // Own-balance phrasing stays personal even though it asks "kitni".
  if (/\b(mujhe|meri|mera)\b[^?]*\b(fees?|dues)\b[^?]*\b(deni|baqi|owe|pay karni)\b/.test(q)) return done("my_fees");
  if (policyIntent) return done("policy");
  if (has(q, /\b(certificate|sarteeficate|sartificate|verify|verification|cmp-)\b/) || /سرٹیفکیٹ/.test(question)) {
    if (has(q, /\b(verify|valid|check|code|issued|ready|ban gaya|mil gaya|jari)\b/) || /(جاری|کوڈ)/.test(question)) return done("certificate_tracking");
    if (howTo && has(q, /\b(where|kahan|page|website|screen)\b/)) return done("how_to_use");
    if (mine && has(q, /\b(kab|when|milega|status)\b/)) return done("certificate_tracking");
  }
  if (howTo && has(q, /\b(submit|new request|smart request|book|booking|clearance|verify|screen|page|website|system|click|upload|login|sign in)\b/))
    return done("how_to_use");
  // Fee POLICY topics (transport/hostel fee amount, installments, refund,
  // waiver, late fee) are policy questions, not the student's own balance:
  // "How much is the transport fee?" must not answer with personal fees.
  const feePolicyTopic = /\b(transport|hostel|installments?|qist|refund|refunded|waiver|concession|late fee|deadline|how much is the|kitni hai|kitna hai)\b/.test(q)
    || /(قسط|ہاسٹل|ٹرانسپورٹ)/.test(question);
  if (feePolicyTopic && (/\b(fee|fees|dues|installments?|qist|refund|refunded)\b/.test(q) || /قسط/.test(question)))
    return done("policy");
  if ((has(q, /\b(fee|fees|dues|balance|baqi|challan|owe|paid)\b/) || /(فیس|باقی)/.test(question)) && !has(q, /\b(installment|qist|parts|procedure|policy|deadline|last date)\b/))
    return done("my_fees");
  if ((has(q, /\b(attendance|hazri|haazri)\b/) || /حاضری/.test(question)) && (mine || has(q, /\b(kam|short|eligible|credit)\b/)) && !has(q, /\b(condonation|medical|procedure|policy|what happens)\b/))
    return done("attendance");
  if (has(q, /\b(application|applications|request|requests|darkhwast|approve hogai|approve ho gayi|approved|status|pending)\b/) || /درخواست/.test(question)) {
    if (has(q, /\b(how|kaise|procedure|process|who will|kaun)\b/) && !has(q, /\b(hogai|ho gayi|ho gaya|status|kya bana|pohanchi)\b/)) return done("policy");
    return done("requests");
  }
  if (has(q, /\b(timetable|classes|lecture|lectures|schedule)\b/) || /کلاس/.test(question)) return done("timetable");
  if (has(q, /\b(freeze|withdraw|library|hostel|transport|bus|exam|department|medical|leave|installment|qist|bonafide|transcript|clearance|certificate|attendance|fee)\b/) ||
      /(فریز|لائبریری|ہاسٹل|امتحان|چھٹی|قسط|کلیئرنس|حاضری|فیصد)/.test(question))
    return done("policy");
  if (urdu) return done("unrelated", 0.6);
  return done("unrelated", 0.6);
}

const ROLE_SCOPE = {
  STUDENT: "your fees, attendance, application status, timetable, certificate tracking and the sample student policies",
  FACULTY: "faculty policies, your department's review queue, students needing support, support cases, room and lab booking, and what faculty can and cannot see",
  LIBRARY_OFFICER: "library clearance decisions, your clearance queue, and returning a clearance part",
  HOSTEL_OFFICER: "hostel clearance decisions, your clearance queue, and returning a clearance part",
  ACCOUNTS_OFFICER: "accounts clearance decisions, your clearance queue, recording fee payments and overdue fees",
  COUNSELLOR: "your assigned support cases, follow-up dates, and how support cases work",
  ADMIN: "final approvals, bottlenecks, bookings, the audit log, analytics, and support case status",
};

export function clarifyingQuestion(language, role = "STUDENT") {
  if (language === "urdu")
    return role === "STUDENT"
      ? "معذرت، میں پوری طرح سمجھ نہیں پایا۔ کیا آپ اپنی فیس، حاضری، درخواست کی حالت، ٹائم ٹیبل، یا کسی اصول کے بارے میں پوچھ رہے ہیں؟"
      : "معذرت، میں پوری طرح سمجھ نہیں پایا۔ کیا آپ اپنے کردار کی پالیسیوں، اپنے کام کی قطار، یا کسی اصول کے بارے میں پوچھ رہے ہیں؟";
  if (language === "roman-urdu")
    return role === "STUDENT"
      ? "Sorry, mujhe theek se samajh nahi aya. Kiya aap apni fees, hazri, application ki status, timetable, ya kisi policy ke baray mein pooch rahe hain?"
      : "Sorry, mujhe theek se samajh nahi aya. Kiya aap apne role ki policies, apni work queue, ya kisi policy ke baray mein pooch rahe hain?";
  return `Sorry, I am not sure what you mean. Are you asking about ${ROLE_SCOPE[role] ?? ROLE_SCOPE.STUDENT}?`;
}

export function greetingAnswer(language, name = "", role = "STUDENT") {
  if (language === "urdu")
    return role === "STUDENT"
      ? `وعلیکم السلام${name ? `، ${name}` : ""}! میں آپ کی فیس، حاضری، درخواستوں کی حالت، ٹائم ٹیبل اور نمونہ پالیسیوں کے بارے میں مدد کر سکتا ہوں۔ آپ کیا جاننا چاہتے ہیں؟`
      : `وعلیکم السلام${name ? `، ${name}` : ""}! میں آپ کے کردار کی نمونہ پالیسیوں اور آپ کے کام کے بارے میں مدد کر سکتا ہوں۔ آپ کیا جاننا چاہتے ہیں؟`;
  if (language === "roman-urdu")
    return role === "STUDENT"
      ? `Walaikum assalam${name ? `, ${name}` : ""}! Mein aap ki fees, hazri, application status, timetable aur sample policies mein madad kar sakta hun. Aap kya janna chahte hain?`
      : `Walaikum assalam${name ? `, ${name}` : ""}! Mein aap ke role ki sample policies aur aap ke kaam ke baray mein madad kar sakta hun. Aap kya janna chahte hain?`;
  return `Hello${name ? `, ${name}` : ""}! I can help with ${ROLE_SCOPE[role] ?? ROLE_SCOPE.STUDENT}. What would you like to know?`;
}
