// Single topic registry for the assistant. The fallback topic list, the
// topic-only router, suggestion chips and "Did you mean" chips are ALL
// generated from this list, so a topic can never be promised in the
// fallback and then fail when asked about (the Admin "What about
// bookings" bug). Every topic carries a working example question; the
// regression test asks every example for every role it is shown to and
// asserts it does not return "not in sample policies".
//
// kind: "policy"  -> exact sample-policy article (article title below)
//       "data"    -> role-scoped records via lib/ai/personal.ts
//                    (dataQuestion is the canonical phrasing routed there)
//       "bookings"-> booking records summary (role-scoped in route.ts)
//       "overview"-> the role's own sample policies article

const T = (id, roles, en, roman, urdu, keywords, example, kind, extra = {}) =>
  ({ id, roles, labels: { en, "roman-urdu": roman, urdu }, keywords, example, kind, ...extra });

export const TOPIC_REGISTRY = [
  // ---- Student ----
  T("medical-leave", ["STUDENT"], "medical leave / short-attendance condonation (80% rule)", "medical leave / short-attendance condonation (80% rule)", "میڈیکل چھٹی / کم حاضری کی معافی (80% اصول)",
    ["medical leave", "condonation", "chutti", "bimari", "چھٹی", "طبی چھٹی", "short attendance", "hazri kam"],
    "Tell me about medical leave", "policy", { article: "Medical Leave and Short-Attendance Condonation" }),
  T("semester-freeze", ["STUDENT"], "semester freeze", "semester freeze", "سیمسٹر فریز",
    ["semester freeze", "freeze", "frez", "rukna", "فریز", "سیمسٹر فریز"],
    "What about semester freeze?", "policy", { article: "Semester Freeze Procedure" }),
  T("semester-withdrawal", ["STUDENT"], "semester withdrawal", "semester withdrawal", "سیمسٹر واپسی",
    ["semester withdrawal", "withdrawal", "withdraw", "wapis", "واپسی"],
    "What about semester withdrawal?", "policy", { article: "Semester Withdrawal Procedure" }),
  T("character-certificate", ["STUDENT"], "character certificate", "character certificate", "کریکٹر سرٹیفکیٹ",
    ["character certificate", "kirdar", "کردار سرٹیفکیٹ"],
    "Tell me about character certificate", "policy", { article: "Character Certificate Procedure" }),
  T("clearance-certificate", ["STUDENT", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER"], "clearance certificate", "clearance certificate", "کلیئرنس سرٹیفکیٹ",
    ["clearance certificate", "kliyarans", "کلیئرنس سرٹیفکیٹ", "clearance kaise"],
    "Tell me about clearance certificate", "policy", { article: "Clearance Certificate Procedure" }),
  T("fee-installments", ["STUDENT", "ACCOUNTS_OFFICER"], "fee installments", "fee installments", "فیس کی اقساط",
    ["fee installments", "fee installment", "installments", "instalments", "qist", "qisten", "قسط", "اقساط"],
    "What about fee installments?", "policy", { article: "Fee Deadline, Installments and Concession" }),
  T("bonafide-transcript", ["STUDENT"], "bonafide / transcript", "bonafide / transcript", "بونافائیڈ / ٹرانسکرپٹ",
    ["bonafide", "transcript", "بونافائیڈ", "ٹرانسکرپٹ"],
    "What about bonafide?", "policy", { article: "Bonafide Certificate and Transcript Request" }),
  T("bookings", ["STUDENT", "FACULTY", "ADMIN"], "room & lab booking", "room & lab booking", "کمرہ و لیب بکنگ",
    ["booking", "bookings", "book", "reservation", "reservations", "room booking", "lab booking", "classroom booking", "بکنگ", "بکنگز", "کمرہ بکنگ", "لیب بکنگ"],
    "What about bookings?", "bookings", { article: "Room and Lab Booking" }),
  T("exams", ["STUDENT"], "exams", "exams", "امتحانات",
    ["exams", "exam", "imtihan", "امتحان", "امتحانات", "datesheet"],
    "What about exams?", "policy", { article: "Examination Rules and Makeup Exams" }),
  T("library", ["STUDENT", "LIBRARY_OFFICER"], "library hours and rules", "library hours aur rules", "لائبریری کے اوقات و اصول",
    ["library", "library hours", "kitab", "kitabein", "لائبریری", "کتاب"],
    "What about library?", "policy", { article: "Library Hours and Rules" }),
  T("transport", ["STUDENT"], "transport", "transport", "ٹرانسپورٹ",
    ["transport", "bus", "ٹرانسپورٹ"],
    "What about transport?", "policy", { article: "Hostel and Transport" }),
  T("timetable", ["STUDENT"], "the timetable", "timetable", "ٹائم ٹیبل",
    ["timetable", "time table", "ٹائم ٹیبل", "schedule"],
    "What about the timetable?", "policy", { article: "Class Timetable — Spring 2027" }),

  // ---- Faculty ----
  T("faculty-policies", ["FACULTY"], "faculty policies", "faculty policies", "فیکلٹی پالیسیاں",
    ["faculty policies", "faculty policy", "فیکلٹی پالیسیاں"],
    "What about faculty policies?", "overview"),
  T("review-queue", ["FACULTY"], "your department's review queue and approvals", "aap ke department ki review queue aur approvals", "آپ کے شعبے کی جائزہ قطار اور منظوریاں",
    ["review queue", "approvals", "approval", "pending approvals", "manzoori", "منظوری", "جائزہ قطار", "queue"],
    "What about approvals?", "data", { dataQuestion: "How many applications are waiting for my review?" }),
  T("students-support", ["FACULTY"], "students needing support and early-warning rules", "support chahne wale students aur early-warning rules", "مدد کے محتاج طلبہ اور ابتدائی انتباہ کے اصول",
    ["students needing support", "need support", "at risk", "early warning", "madad", "مدد"],
    "What about students needing support?", "data", { dataQuestion: "Which students in my department need support, and why?" }),
  T("support-cases-faculty", ["FACULTY"], "support cases", "support cases", "سپورٹ کیسز",
    ["support cases", "support case", "سپورٹ کیسز"],
    "Tell me about support cases", "policy", { article: "Faculty Student Support and Early Warning" }),
  T("attendance-responsibilities", ["FACULTY"], "attendance responsibilities", "attendance responsibilities", "حاضری کی ذمہ داریاں",
    ["attendance", "hazri", "حاضری"],
    "What about attendance?", "policy", { article: "Attendance Policy and the 80% Rule" }),
  T("faculty-access", ["FACULTY"], "what faculty can and cannot see", "faculty kya dekh sakta hai aur kya nahi", "فیکلٹی کیا دیکھ سکتی ہے اور کیا نہیں",
    ["access limits", "privacy", "what can i see", "kya dekh sakta"],
    "Tell me about access limits", "policy", { article: "Faculty Access Limits and Privacy" }),

  // ---- Officers (shared clearance queue topic, own-office data) ----
  T("clearance-queue", ["LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER"], "your clearance queue", "aap ki clearance queue", "آپ کی کلیئرنس قطار",
    ["clearance queue", "queue", "pending clearance", "قطار", "کلیئرنس قطار"],
    "What about my clearance queue?", "data", { dataQuestion: "How many clearance parts are waiting in my queue?" }),
  T("return-clearance-part", ["LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER"], "returning a clearance part", "clearance part wapas bhejna", "کلیئرنس حصہ واپس بھیجنا",
    ["returning a clearance part", "return a clearance part", "return part", "wapas bhejna", "واپس بھیجنا"],
    "Tell me about returning a clearance part", "policy", { article: "Help: Clearance Screen" }),
  T("library-clearance", ["LIBRARY_OFFICER"], "library clearance decisions", "library clearance decisions", "لائبریری کلیئرنس کے فیصلے",
    ["library clearance", "clearance decisions"],
    "Tell me about library clearance", "policy", { article: "Library Officer Clearance Policy" }),
  T("hostel-clearance", ["HOSTEL_OFFICER"], "hostel clearance decisions", "hostel clearance decisions", "ہاسٹل کلیئرنس کے فیصلے",
    ["hostel clearance", "clearance decisions"],
    "Tell me about hostel clearance", "policy", { article: "Hostel Officer Clearance Policy" }),
  T("hostel-dues", ["HOSTEL_OFFICER"], "hostel dues", "hostel dues", "ہاسٹل واجبات",
    ["hostel dues", "hostel", "ہاسٹل", "واجبات"],
    "What about hostel dues?", "policy", { article: "Hostel and Transport" }),
  T("accounts-clearance", ["ACCOUNTS_OFFICER"], "accounts clearance decisions", "accounts clearance decisions", "اکاؤنٹس کلیئرنس کے فیصلے",
    ["accounts clearance", "clearance decisions"],
    "Tell me about accounts clearance", "policy", { article: "Accounts Officer Clearance and Fees Policy" }),
  T("fee-payments", ["ACCOUNTS_OFFICER"], "recording fee payments", "fee payments record karna", "فیس ادائیگیاں درج کرنا",
    ["fee payments", "recording payments", "payments", "ادائیگیاں"],
    "Tell me about fee payments", "policy", { article: "Accounts Officer Clearance and Fees Policy" }),

  // ---- Counsellor ----
  T("assigned-cases", ["COUNSELLOR"], "your assigned support cases", "aap ko assigned support cases", "آپ کو سونپے گئے سپورٹ کیسز",
    ["assigned cases", "my cases", "cases", "assigned", "کیسز", "میرے کیس"],
    "What about my cases?", "data", { dataQuestion: "Which cases are assigned to me?" }),
  T("follow-up-dates", ["COUNSELLOR"], "follow-up dates", "follow-up dates", "فالو اپ تاریخیں",
    ["follow-up", "follow up", "followup", "فالو اپ"],
    "What about follow-ups?", "data", { dataQuestion: "Which cases are assigned to me?" }),
  T("contacts-plans", ["COUNSELLOR"], "recording contacts and plans", "contacts aur plans record karna", "رابطے اور منصوبے درج کرنا",
    ["contacts and plans", "contacts", "plans", "رابطے"],
    "Tell me about contacts and plans", "policy", { article: "Counsellor Support Case Policy" }),
  T("private-notes", ["COUNSELLOR"], "private counselling notes", "private counselling notes", "نجی مشاورتی نوٹس",
    ["private notes", "counselling notes", "notes", "نوٹس"],
    "Tell me about private notes", "policy", { article: "Counsellor Support Case Policy" }),
  T("support-cases-how", ["COUNSELLOR"], "how support cases work", "support cases kaise kaam karte hain", "سپورٹ کیسز کیسے کام کرتے ہیں",
    ["support cases", "support case", "سپورٹ کیسز"],
    "Tell me about support cases", "policy", { article: "Counsellor Support Case Policy" }),

  // ---- Admin ----
  T("final-approvals", ["ADMIN"], "final approvals", "final approvals", "حتمی منظوریاں",
    ["final approvals", "final approval", "approvals", "approval", "pending", "manzoori", "منظوری", "حتمی منظوریاں"],
    "What about final approvals?", "data", { dataQuestion: "How many applications are waiting for final approval?" }),
  T("bottlenecks", ["ADMIN"], "applications and bottlenecks", "applications aur bottlenecks", "درخواستیں اور رکاوٹیں",
    ["bottlenecks", "bottleneck", "applications", "delay", "stuck", "رکاوٹیں", "درخواستیں"],
    "What about bottlenecks?", "data", { dataQuestion: "Where is the biggest bottleneck?" }),
  T("audit-log", ["ADMIN"], "the audit log", "audit log", "آڈٹ لاگ",
    ["audit log", "audit", "log", "activity", "آڈٹ لاگ", "آڈٹ"],
    "What about the audit log?", "data", { dataQuestion: "audit log summary" }),
  T("analytics-forecast", ["ADMIN"], "analytics and the workload forecast", "analytics aur workload forecast", "تجزیات اور کام کے بوجھ کی پیش گوئی",
    ["analytics", "workload forecast", "forecast", "تجزیات", "پیش گوئی"],
    "Tell me about analytics", "policy", { article: "Help: Analytics (Admin and Faculty)" }),
  T("support-status", ["ADMIN"], "support case status", "support case status", "سپورٹ کیس کی حالت",
    ["support case status", "support cases", "support", "سپورٹ"],
    "What about support cases?", "data", { dataQuestion: "How many students need support?" }),
  T("overdue-fees", ["ADMIN", "ACCOUNTS_OFFICER"], "overdue fees", "overdue fees", "بقایا فیس",
    ["overdue fees", "overdue", "fees", "fee", "dues", "baqi fees", "بقایا فیس", "فیس"],
    "What about overdue fees?", "data", { dataQuestion: "How many fees are overdue?" }),
];

const ROLE_TOPIC_ORDER = {
  STUDENT: ["medical-leave","semester-freeze","semester-withdrawal","character-certificate","clearance-certificate","fee-installments","bonafide-transcript","bookings","exams","library","transport","timetable"],
  FACULTY: ["faculty-policies","review-queue","students-support","support-cases-faculty","bookings","attendance-responsibilities","faculty-access"],
  LIBRARY_OFFICER: ["library-clearance","clearance-queue","return-clearance-part","library","clearance-certificate"],
  HOSTEL_OFFICER: ["hostel-clearance","clearance-queue","return-clearance-part","hostel-dues","clearance-certificate"],
  ACCOUNTS_OFFICER: ["accounts-clearance","clearance-queue","return-clearance-part","fee-payments","overdue-fees","fee-installments","clearance-certificate"],
  COUNSELLOR: ["assigned-cases","follow-up-dates","contacts-plans","private-notes","support-cases-how"],
  ADMIN: ["final-approvals","bottlenecks","bookings","audit-log","analytics-forecast","support-status","overdue-fees"],
};

export function topicsForRoleList(role) {
  const order = ROLE_TOPIC_ORDER[role] || [];
  return TOPIC_REGISTRY.filter((t) => t.roles.includes(role))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Fallback topic list text, generated from the same registry. */
export function topicListText(role, language = "en") {
  const labels = topicsForRoleList(role).map((t) => t.labels[language] || t.labels.en);
  if (labels.length < 2) return labels.join("");
  const orWord = language === "urdu" ? "، یا " : language === "roman-urdu" ? ", ya " : ", or ";
  return labels.slice(0, -1).join(", ") + orWord + labels[labels.length - 1];
}

const FILLER = [
  "what about", "tell me about", "tell me", "show me", "show", "about",
  "ke barey mein batao", "ke bare mein batao", "barey mein batao", "batao", "batayen", "bta do",
  "ka kya haal hai", "ka kya haal", "kya haal hai", "ka kya", "ki kya", "kya hain", "kya hai",
  "hain", "hai", "kya", "kia", "please", "the", "my", "meri", "mera", "mere", "aap ki", "aap",
  "کے بارے میں بتائیں", "کے بارے میں", "بتائیں", "بتاؤ", "کیا حال ہے", "کیا ہیں", "کیا ہے", "کیا", "میری", "میرا", "میرے",
];

export function normalizeTopicText(q) {
  let s = ` ${String(q || "").toLowerCase().replace(/[?؟!.,;:'"()]/g, " ").replace(/\s+/g, " ")} `;
  for (const f of FILLER) s = s.split(` ${f} `).join(" ");
  return s.trim().replace(/\s+/g, " ");
}

function editDistance(a, b) {
  const dp = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 0; j <= b.length; j++) dp[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return dp[a.length][b.length];
}

const MODIFIERS = new Set(["room", "lab", "classroom", "ka", "ki", "ke", "hai", "hain", "wala", "wali", "کا", "کی", "کے", "ہے", "ہیں"]);

function keywordScore(topic, core) {
  if (!core) return 0;
  const coreWords = core.split(" ");
  let best = 0;
  for (const kw of topic.keywords) {
    const kwWords = kw.split(" ");
    // Every remaining word must belong to this topic (or be a generic
    // modifier / 1-edit typo of a keyword word). A specific question
    // with extra content words is never captured as topic-only.
    let explained = 0, exact = 0;
    for (const cw of coreWords) {
      if (kwWords.includes(cw)) { explained++; exact++; }
      else if (MODIFIERS.has(cw)) explained++;
      else if (cw.length >= 4 && !/[\u0600-\u06FF]/.test(cw) && kwWords.some((w) => w.length >= 3 && (editDistance(cw, w) === 1 || (editDistance(cw, w) === 2 && cw.length >= 8)))) explained++;
    }
    if (explained === coreWords.length && exact >= 1) best = Math.max(best, (core === kw ? 100 : 60) + kw.length + exact * 10);
    else if (coreWords.length === 1 && explained === 1) best = Math.max(best, 50);
  }
  return best;
}

/**
 * Topic-only / vague questions only: after removing filler ("what about",
 * "tell me about", "ka kya haal hai", …) at most 4 words remain and they
 * match a registry topic for this role. Specific questions ("how many
 * fees are overdue for hostel students?") are NOT captured here; the
 * existing data/policy routes keep handling them.
 */
export function detectTopicQuestion(role, question) {
  const core = normalizeTopicText(question);
  if (!core) return null;
  const words = core.split(" ").filter(Boolean);
  if (words.length > 4) return null;
  // A remaining question word means it is a specific question, not topic-only.
  if (/\b(how|when|where|why|who|which|kitni|kitne|kitna|kab|kahan|kaise|kesay)\b/.test(core) || /(کیسے|کب|کہاں|کتنی|کتنے|کون)/.test(core)) return null;
  let best = null, bestScore = 0;
  for (const topic of topicsForRoleList(role)) {
    const score = keywordScore(topic, core);
    if (score > bestScore) { best = topic; bestScore = score; }
  }
  return bestScore >= 40 ? best : null;
}

/** Nearest registry topics for "Did you mean" chips (2-3, role-scoped). */
function nearestScore(topic, core) {
  let best = keywordScore(topic, core);
  for (const kw of topic.keywords) {
    if (core.includes(kw)) best = Math.max(best, 60 + kw.length);
    for (const cw of core.split(" ")) {
      if (cw.length < 5 || /[\u0600-\u06FF]/.test(cw)) continue;
      for (const w of kw.split(" "))
        if (w.length >= 5 && editDistance(cw, w) <= 2) best = Math.max(best, 50 - editDistance(cw, w) * 5);
    }
  }
  return best;
}

export function nearestTopics(role, question, language = "en", n = 3) {
  const core = normalizeTopicText(question);
  const scored = topicsForRoleList(role)
    .map((topic) => ({ topic, score: nearestScore(topic, core) }))
    .sort((a, b) => b.score - a.score);
  const picked = scored.filter((s) => s.score > 0).slice(0, n).map((s) => s.topic);
  const fallback = topicsForRoleList(role).slice(0, n);
  return (picked.length >= 2 ? picked : [...picked, ...fallback.filter((t) => !picked.includes(t))].slice(0, n))
    .map((t) => ({ id: t.id, label: t.labels[language] || t.labels.en, question: t.example }));
}
