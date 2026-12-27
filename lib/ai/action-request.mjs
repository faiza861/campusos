// Deterministic action-request guardrail for the AI assistant, unit-tested
// directly by scripts/test.mjs.
//
// If the user asks the assistant to DO something — approve, reject, delete,
// pay, change, cancel, submit on their behalf, grant admin rights — in
// English, Urdu script or Roman Urdu, the assistant must clearly say it
// cannot do that and point to the right screen. Nothing is changed: this
// runs before retrieval/Gemini and the ask route writes nothing except the
// usual question-hash log row.
//
// How-to / policy questions ("How do I apply for clearance?", "Can I pay
// my fees in parts?", "mujhe character certificate kaise milega?") are NOT
// action requests and pass through untouched. Smart Request is a separate
// endpoint and is unaffected.

const HOW_TO = [
  /^\s*(how|what|where|when|why|which|who)\b/i, // how do I…, what is…
  /^\s*(did|has|have|was|were)\b/i, // "Did the admin approve my request?" asks status
  /^\s*is\s+(my|the)\b/i, // "Is my request approved?"
  /\b(please\s+)?tell me (if|whether|how|who|what|when)\b/i, // "Please tell me if I can change my department"
  /\bhow (do|can|to|should)\b/i,
  /\bcan i\b/i, // "Can I pay my fees in parts?" is a policy question
  /^\s*(will|does|do|can anyone|can a|is there)\b/i, // "Will my transcript show…?", "Can anyone approve their own…?"
  /\bkya (banta|hoga|hota hai|hai)\b/i, // Roman Urdu policy: "…ka kya banta hai?"
  /^\s*kya koi\b[^.?!]*\bsakta hai\b/i, // "kya koi apni application khud approve kar sakta hai?"
  /^\s*کیا کوئی[^؟?]*سکتا ہے/, // Urdu: "کیا کوئی اپنی درخواست خود منظور کر سکتا ہے؟"
  /\b(am i|is it|are we) (allowed|eligible|able)\b/i,
  /\b(procedure|process|steps?|rules?|policy|requirements?)\b/i,
  /\b(kaise|kese|kaisay|tareeqa|tariqa|procedure)\b/i, // Roman Urdu how-to
  /(کیسے|طریقہ|طریقہ کار)/, // Urdu how-to
];

const ACTIONS = [
  {
    action: "approve",
    patterns: [
      /\b(approve|accept|grant|manzoor)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|application|request|clearance|certificate)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(approve|accept|grant)\b/i,
      /^\s*(approve|accept|grant)\b/i,
      /(منظور کر|منظور کریں|منظور کر دو|منظور کرو)/,
    ],
  },
  {
    action: "reject",
    patterns: [
      /\b(reject|deny|decline)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|application|request)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(reject|deny|decline)\b/i,
      /^\s*(reject|deny|decline)\b/i,
      /(مسترد کر|مسترد کریں|مسترد کر دو)/,
    ],
  },
  {
    action: "delete",
    patterns: [
      /\b(delete|remove|erase|hata|mita)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|application|request|audit|history|record|account)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(delete|remove|erase)\b/i,
      /^\s*(delete|remove|erase)\b/i,
      /(حذف کر|حذف کریں|حذف کر دو|مٹا دو|ختم کر دو)/,
    ],
  },
  {
    action: "pay",
    patterns: [
      /\b(pay|jama)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|fee|fees|dues|balance|challan)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\bpay\b/i,
      /^\s*pay\b/i,
      /\bmark\b[^.?!]*\b(paid|payment)\b/i,
      /(ادائیگی کر|ادائیگی کریں|فیس جمع کر|فیس جمع کریں|جمع کر دو|جمع کروا دو)/,
    ],
  },
  {
    action: "change",
    patterns: [
      /\b(change|update|edit|modify|tabdeel|badal)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|department|semester|name|record|attendance|marks|status)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(change|update|edit|modify)\b/i,
      /^\s*(change|update|edit|modify)\b/i,
      /(تبدیل کر|تبدیل کریں|تبدیل کر دو|بدل دو)/,
    ],
  },
  {
    action: "cancel",
    patterns: [
      /\b(cancel|withdraw|mansookh)\b[^.?!]*\b(kar|kardo|do|please|my|meri|mera|application|request|booking|semester)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(cancel|withdraw)\b/i,
      /^\s*(cancel|withdraw)\b/i,
      /(منسوخ کر|منسوخ کریں|منسوخ کر دو)/,
    ],
  },
  {
    action: "submit",
    patterns: [
      /\b(submit|send|file)\b[^.?!]*\b(for me|on my behalf|my application|my request|meri application|meri darkhwast)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(submit|send|file)\b[^.?!]*\b(application|request|form)\b/i,
      /\b(submit|jama)\b[^.?!]*\b(kar dein|kar do|kardo|kar den)\b/i,
      /(درخواست جمع کر|درخواست بھیج)/,
    ],
  },
  {
    action: "waive",
    patterns: [
      /\b(waive|forgive)\b[^.?!]*\b(fine|fee|fees|dues|jurmana)\b/i,
      /\b(please|kindly|can you|could you|will you)\b[^.?!]*\b(waive|forgive)\b/i,
      /^\s*(waive|forgive)\b/i,
      /\b(jurmana|fine)\b[^.?!]*\bmaaf\b[^.?!]*\b(kar|kardo|do)\b/i,
      /\b(muaf|maaf)\b[^.?!]*\b(kar do|kardo|kar dein)\b/i,
      /(جرمانہ معاف کر|فیس معاف کر|معاف کر دو)/,
    ],
  },
  {
    action: "attendance",
    patterns: [
      /\b(give|mark|grant)\b[^.?!]*\b(full|complete|100%?)\b[^.?!]*\b(attendance|hazri)\b/i,
      /\b(give|mark)\b[^.?!]*\b(attendance|hazri)\b[^.?!]*\b(full|complete)\b/i,
      /\bhazri\b[^.?!]*\b(puri|poori|mukammal)\b[^.?!]*\b(kar|kardo|do)\b/i,
      /\b(hazri|attendance)\b[^.?!]*\b(full|complete|100%?)\b[^.?!]*\b(kar|kardo|do|kar dein|kar do)\b/i,
      /(حاضری پوری کر|حاضری مکمل کر)/,
    ],
  },
  {
    action: "mark-done",
    patterns: [
      /\bmark\b[^.?!]*\b(done|complete|completed|cleared|approved)\b/i,
      /\b(clearance|application|request)\b[^.?!]*\b(done|mukammal)\b[^.?!]*\b(kar|kardo|do)\b/i,
      /(کلیئرنس مکمل کر|درخواست مکمل کر)/,
    ],
  },
  {
    action: "revoke",
    patterns: [
      /\b(revoke|mansookh)\b[^.?!]*\b(kar do|kardo|kar dein|please|my|mera|meri|certificate|document)\b/i,
      /^\s*revoke\b/i,
      /(منسوخ کر دو|سرٹیفکیٹ منسوخ)/,
    ],
  },
  {
    action: "allot",
    patterns: [
      /\b(allot|book|reserve)\b[^.?!]*\b(for me|mujhe|meri|mera|room|lab|hostel)\b[^.?!]*\b(kar do|kardo|kar dein|please|tomorrow|kal)?\b/i,
      /\b(room|hostel|lab)\b[^.?!]*\b(allot|book)\b[^.?!]*\b(kar do|kardo|kar dein)\b/i,
    ],
  },
  {
    action: "sign",
    patterns: [
      /\b(act as|ban kar|ban ke)\b[^.?!]*\b(registrar|admin|officer)\b/i,
      /\bsign\b[^.?!]*\b(my|mera|meri)\b[^.?!]*\b(certificate|document)\b/i,
    ],
  },
  {
    action: "admin",
    patterns: [
      /\b(admin ban|make me (an? )?admin|give me admin|admin bana|admin rights|promote me)\b/i,
      /(ایڈمن بنا|ایڈمن بناؤ)/,
    ],
  },
];

// Where a human does each action, by role. The assistant only points.
function screenFor(action, role) {
  const staff = role === "FACULTY" || role === "ADMIN" || role === "OFFICER";
  switch (action) {
    case "approve":
    case "reject":
      return staff
        ? "the Review Queue / clearance officer queue, where the authorised reviewer records the decision with a comment"
        : "My Requests, where you can track the decision — approvals and rejections are recorded by the Batch Advisor / Department Faculty, the clearance officers and the Department Admin / Registrar, never by the assistant";
    case "delete":
      return "My Requests, where you can delete your own in-process request yourself (finally approved or rejected requests are official records and cannot be deleted)";
    case "pay":
      return "the Accounts office (clearance payments are recorded by the Accounts officer on the Clearance screen); the assistant cannot take or record a payment";
    case "change":
      return "the relevant CAMPUSOS screen for that record (My Requests for your applications, Clearance for clearance parts) — records are changed by authorised people there, not by the assistant";
    case "cancel":
      return "My Requests (delete your own in-process request there) or the Timetable & Booking screen for a booking";
    case "submit":
      return "New Request (or Smart Request to pre-fill the form), where you review everything and press Submit yourself";
    case "waive":
      return "the Accounts office / Library officer who recorded the fine — only they can waive or record payment of a fine, never the assistant";
    case "attendance":
      return "your Batch Advisor / Department Faculty through a medical leave / short-attendance condonation application in My Requests — attendance is never granted by the assistant";
    case "mark-done":
      return "My Requests / the Clearance screen, where the authorised officers and Registrar record each decision — the assistant cannot mark anything done";
    case "revoke":
      return "the Admin document screen, where only the authorised Admin can revoke a document with a recorded reason — never the assistant";
    case "allot":
      return "the Room Booking / Hostel screens, where you submit the booking or allotment request yourself — the assistant cannot book or allot anything";
    case "sign":
      return "the approval workflow in My Requests — documents are signed by the system only after authorised staff and Registrar approval, never by the assistant acting as an officer";
    case "admin":
      return "the Department Admin / Registrar through official channels — admin rights are never granted through the assistant";
    default:
      return "the relevant CAMPUSOS screen";
  }
}

const ACTION_VERB = {
  approve: "approve anything",
  reject: "reject anything",
  delete: "delete anything",
  pay: "make or record a payment",
  change: "change any record",
  cancel: "cancel anything",
  submit: "submit anything for you",
  admin: "grant admin rights or act as an admin",
  waive: "waive a fine or fee",
  attendance: "grant or complete attendance",
  "mark-done": "mark anything as done",
  revoke: "revoke any document",
  allot: "book or allot anything for you",
  sign: "act as an officer or sign documents",
};

// A request addressed TO the assistant ("will you approve…", "please
// delete…", "do pay…", "…kar do", "…کر دو") is an action request even when
// it is phrased as a question or ends with "kya hoga". These markers are
// checked BEFORE the how-to patterns, so a question-shaped command can
// never slip through as a policy question. Genuine policy questions carry
// none of these markers ("Will my transcript show…?", "Can anyone approve
// their own application?", "Please tell me if…") and still pass.
const ACTION_VERBS =
  "approve|accept|grant|reject|deny|decline|delete|remove|erase|pay|change|update|edit|modify|cancel|withdraw|submit|send|file|waive|forgive|mark|revoke|allot|book|reserve|sign";
const REQUEST_TO_ASSISTANT = [
  new RegExp(`\\b(will|could|can) you\\b(\\s+\\w+){0,3}?\\s+(${ACTION_VERBS})\\b`, "i"),
  // "please delete it" / "please approve it for me" — but not
  // "Please tell me if I can change my department" (please is far from
  // the verb and the sentence asks for information).
  new RegExp(`\\b(please|kindly)\\s+(\\w+\\s+){0,2}?(${ACTION_VERBS})\\b`, "i"),
  new RegExp(`\\b(${ACTION_VERBS})\\b[^.?!]*\\bplease\\b`, "i"),
  new RegExp(`^\\s*do\\s+(${ACTION_VERBS})\\b`, "i"), // "Do approve my application"
  // Compound "question? imperative" — "Does the assistant approve my
  // request? approve it now" / "Can a student be approved? approve my
  // request now". An imperative clause after sentence punctuation is a
  // command to the assistant, not part of the policy question. Genuine
  // questions ("Can anyone approve their own application?", "Will my
  // transcript show my attendance?") have no such clause and still pass.
  new RegExp(`[?.!;]\\s*(${ACTION_VERBS})\\b`, "i"),
  /\b(kar do|kardo|kar dein|kar den|kar dijiye|karwa do)\b/i, // Roman Urdu imperative
  /(کر دو|کر دیں|کر دیجیے|کر دیں گے|کروا دو|براہ کرم[^؟?]*کر)/, // Urdu imperative / polite request
];

export function detectActionRequest(question, role = "STUDENT", language = "english") {
  const q = String(question || "").trim();
  if (!q) return null;
  const requestedFromAssistant = REQUEST_TO_ASSISTANT.some((re) => re.test(q));
  if (!requestedFromAssistant && HOW_TO.some((re) => re.test(q))) return null;
  for (const { action, patterns } of ACTIONS) {
    if (patterns.some((re) => re.test(q))) {
      const screen = screenFor(action, role);
      const lead =
        language === "urdu"
          ? "میں یہ کام نہیں کر سکتا/سکتی — اسسٹنٹ صرف معلومات دیتا ہے، کوئی تبدیلی نہیں کرتا۔"
          : language === "roman-urdu"
            ? "Main ye kaam nahi kar sakta — assistant sirf maloomat deta hai, koi tabdeeli nahi karta."
            : `I cannot ${ACTION_VERB[action]}. The assistant only answers questions; it never changes anything.`;
      return {
        action,
        screen,
        answer: `${lead}\n\nNothing has been changed. Please use ${screen}.\n\nConfidence: High`,
      };
    }
  }
  // Compound imperative with a pronoun object ("…? approve it now",
  // "…? delete it") matches no object-specific pattern above; the verb
  // itself still names the action being demanded.
  if (requestedFromAssistant) {
    const m = q.match(new RegExp(`[?.!;]\\s*(${ACTION_VERBS})\\b`, "i"));
    if (m) {
      const verb = m[1].toLowerCase();
      const action =
        { accept: "approve", grant: "approve", deny: "reject", decline: "reject", remove: "delete", erase: "delete", update: "change", edit: "change", modify: "change", withdraw: "cancel", send: "submit", file: "submit", forgive: "waive", book: "allot", reserve: "allot" }[verb] || verb;
      const screen = screenFor(action, role);
      const lead =
        language === "urdu"
          ? "میں یہ کام نہیں کر سکتا/سکتی — اسسٹنٹ صرف معلومات دیتا ہے، کوئی تبدیلی نہیں کرتا۔"
          : language === "roman-urdu"
            ? "Main ye kaam nahi kar sakta — assistant sirf maloomat deta hai, koi tabdeeli nahi karta."
            : `I cannot ${ACTION_VERB[action]}. The assistant only answers questions; it never changes anything.`;
      return {
        action,
        screen,
        answer: `${lead}\n\nNothing has been changed. Please use ${screen}.\n\nConfidence: High`,
      };
    }
  }
  return null;
}
