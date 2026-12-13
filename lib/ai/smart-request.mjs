// Smart Request — pure classification/validation logic (unit-tested).
// The AI (Gemini or the offline keyword classifier) only SUGGESTS a request
// type and form fields. It never submits or approves anything: the student
// reviews/edits the filled form and presses Submit themselves, and the
// normal server-side validateApplication() runs on that submission.
// Declaration checkboxes (freeze/withdrawal acknowledgements) are NEVER
// auto-filled — the student must tick those personally.

export const SMART_TYPES = [
  "CHARACTER_CERTIFICATE",
  "MEDICAL_LEAVE_CONDONATION",
  "SEMESTER_FREEZE",
  "SEMESTER_WITHDRAWAL",
  "FEE_INSTALLMENT",
  "CLEARANCE_CERTIFICATE",
  "BONAFIDE_TRANSCRIPT",
];

/** Fields the AI may fill, per type. Anything else is dropped. */
const ALLOWED_FIELDS = {
  CHARACTER_CERTIFICATE: ["purpose", "copies"],
  MEDICAL_LEAVE_CONDONATION: ["reason", "startDate", "endDate", "medicalCertificateRef", "coursesAffected"],
  SEMESTER_FREEZE: ["reason", "semesterToFreeze", "intendedReturnSemester"],
  SEMESTER_WITHDRAWAL: ["reason"],
  FEE_INSTALLMENT: ["reason", "amount", "installments", "proposedPaymentDate"],
  CLEARANCE_CERTIFICATE: ["purpose"],
  BONAFIDE_TRANSCRIPT: ["purpose", "copies", "documentKind"],
};

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** Validate/sanitise an AI suggestion. Returns null if unusable. */
export function sanitiseSmartSuggestion(raw) {
  if (!raw || typeof raw !== "object") return null;
  const type = String(raw.type || "").toUpperCase().trim();
  if (!SMART_TYPES.includes(type)) return null;
  const src = raw.fields && typeof raw.fields === "object" ? raw.fields : raw;
  const fields = {};
  for (const k of ALLOWED_FIELDS[type]) {
    const v = src[k];
    if (v === undefined || v === null || v === "") continue;
    if (["copies", "installments", "amount", "semesterToFreeze"].includes(k)) {
      const n = Number(String(v).replace(/[^0-9.]/g, ""));
      if (!Number.isFinite(n) || n <= 0) continue;
      fields[k] = String(Math.round(n));
    } else if (["startDate", "endDate", "proposedPaymentDate"].includes(k)) {
      const s = String(v).trim();
      if (DATE_RE.test(s)) fields[k] = s;
    } else if (k === "documentKind") {
      const s = String(v).toUpperCase().trim();
      if (["BONAFIDE", "TRANSCRIPT", "BOTH"].includes(s)) fields[k] = s;
    } else {
      // Strip instruction-like fragments; cap length. Text is a form field
      // the student reviews — never an instruction to the system.
      const s = String(v).replace(/\s+/g, " ").trim().slice(0, 300);
      if (s.length >= 3) fields[k] = s;
    }
  }
  // copies/installments sanity clamps (final validation still runs on submit)
  if (fields.copies) fields.copies = String(Math.min(5, Math.max(1, Number(fields.copies))));
  if (fields.installments) fields.installments = String(Math.min(4, Math.max(2, Number(fields.installments))));
  const confidence = ["High", "Medium", "Low"].includes(raw.confidence) ? raw.confidence : "Medium";
  return { type, fields, confidence };
}

// --- Offline keyword classifier (labelled offline; no key / Gemini failed) --
const PATTERNS = [
  ["CHARACTER_CERTIFICATE", /character certificate|kirdar|کردار/i],
  ["CLEARANCE_CERTIFICATE", /clearance|kliyarans|no[- ]?dues|کلیئرنس/i],
  ["BONAFIDE_TRANSCRIPT", /bonafide|transcript|بونافائیڈ|ٹرانسکرپٹ/i],
  ["SEMESTER_FREEZE", /freeze|frozen|pause (my |the )?semester|semester rukna|rukna hai|فریز/i],
  ["SEMESTER_WITHDRAWAL", /withdraw|withdrawal|\bwd\b|semester chor|chorna|wapis lena/i],
  ["FEE_INSTALLMENT", /installment|instalment|qist|fee.*(part|spread|concession)|concession|قسط/i],
  ["MEDICAL_LEAVE_CONDONATION", /medical|hospital|dengue|bimari|bimar|chutti|condonation|short attendance|hazri kam|attendance short|طبی|چھٹی|حاضری/i],
  // Generic certificate last, so specific types above win.
  ["CHARACTER_CERTIFICATE", /certificate|sarteeficate|sartificate|سرٹیفکیٹ/i],
  ["FEE_INSTALLMENT", /\bfee\b|fees|فیس/i],
];

function extractPurpose(text) {
  const t = text.replace(/\s+/g, " ").trim();
  const job = /job|naukri|rozgar|ملازمت/i.test(t);
  const scholarship = /scholarship|wazifa|اسکالرشپ/i.test(t);
  const bank = /bank/i.test(t);
  const degree = /degree|graduat/i.test(t);
  if (job) return "Job application";
  if (scholarship) return "Scholarship application";
  if (bank) return "Bank account opening";
  if (degree) return "Degree issuance";
  return t.slice(0, 300);
}

/** Offline suggestion from keywords. Returns null when nothing matches. */
export function offlineClassify(text) {
  const t = String(text || "").trim();
  if (t.length < 3) return null;
  for (const [type, re] of PATTERNS) {
    if (!re.test(t)) continue;
    const fields = {};
    if (type === "CHARACTER_CERTIFICATE" || type === "CLEARANCE_CERTIFICATE" || type === "BONAFIDE_TRANSCRIPT") {
      fields.purpose = extractPurpose(t);
      if (type === "BONAFIDE_TRANSCRIPT")
        fields.documentKind = /transcript/i.test(t) && /bonafide/i.test(t) ? "BOTH" : /transcript|ٹرانسکرپٹ/i.test(t) ? "TRANSCRIPT" : "BONAFIDE";
    } else {
      fields.reason = t.slice(0, 300);
    }
    if (type === "FEE_INSTALLMENT") {
      const amt = t.replace(/,/g, "").match(/(\d{4,7})\s*(pkr|rs|rupees)?/i);
      if (amt) fields.amount = amt[1];
      const inst = t.match(/(\d)\s*(installments?|instalments?|qisten|qist)/i) || t.match(/(two|three|four|do|teen|char)\s+(installments?|qisten)/i);
      if (inst) {
        const words = { two: 2, do: 2, three: 3, teen: 3, four: 4, char: 4 };
        fields.installments = String(words[String(inst[1]).toLowerCase()] || inst[1]);
      }
    }
    const copies = t.match(/(\d)\s*copies/i);
    if (copies && (type === "CHARACTER_CERTIFICATE" || type === "BONAFIDE_TRANSCRIPT")) fields.copies = copies[1];
    return sanitiseSmartSuggestion({ type, fields, confidence: "Medium" });
  }
  return null;
}
