// Role-scoped assistant knowledge. These sample faculty/staff policy and
// help articles live in code (not the seeded KB) so the assistant behaves
// per signed-in role without needing a production reseed after merge.
// They are demonstration sample policies, labelled as such everywhere,
// never official university rules. Retrieval merges them with the seeded
// KB articles that are visible to the same role (see DB_ARTICLE_ROLES).

export const ASSISTANT_ROLES = [
  "STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER",
  "ACCOUNTS_OFFICER", "COUNSELLOR", "ADMIN",
];

const SRC = "CAMPUSOS sample staff policies (demonstration data)";

// Which roles may retrieve each seeded KB/help article. Student-only
// procedures stay student-scoped; staff see the procedures they act on.
export const DB_ARTICLE_ROLES = {
  "Attendance Policy and the 80% Rule": ["STUDENT", "FACULTY", "COUNSELLOR", "ADMIN"],
  "Medical Leave and Short-Attendance Condonation": ["STUDENT", "FACULTY", "ADMIN"],
  "Semester Freeze Procedure": ["STUDENT", "FACULTY", "ADMIN"],
  "Semester Withdrawal Procedure": ["STUDENT", "FACULTY", "ADMIN"],
  "Character Certificate Procedure": ["STUDENT", "FACULTY", "ADMIN"],
  "Clearance Certificate Procedure": ["STUDENT", "FACULTY", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "ADMIN"],
  "Fee Deadline, Installments and Concession": ["STUDENT", "ACCOUNTS_OFFICER", "ADMIN"],
  "Bonafide Certificate and Transcript Request": ["STUDENT", "FACULTY", "ADMIN"],
  "Room and Lab Booking": ["STUDENT", "FACULTY", "ADMIN"],
  "Examination Rules and Makeup Exams": ["STUDENT", "FACULTY", "ADMIN"],
  "Library Hours and Rules": ["STUDENT", "LIBRARY_OFFICER", "ADMIN"],
  "Hostel and Transport": ["STUDENT", "HOSTEL_OFFICER", "ADMIN"],
  "Class Timetable — Spring 2027": ["STUDENT", "FACULTY", "ADMIN"],
  "How Applications Are Approved": ASSISTANT_ROLES,
  "Help: Dashboard": ASSISTANT_ROLES,
  "Help: Submit a New Request and Smart Request": ["STUDENT", "ADMIN"],
  "Help: My Requests and Tracking a Request": ["STUDENT", "ADMIN"],
  "Help: Clearance Screen": ["STUDENT", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "ADMIN"],
  "Help: Timetable and Booking": ["STUDENT", "FACULTY", "ADMIN"],
  "Help: Notices": ["STUDENT", "FACULTY", "ADMIN"],
  "Help: Verify a Certificate": ASSISTANT_ROLES,
  "Help: AI Assistant": ASSISTANT_ROLES,
  "Help: Analytics (Admin and Faculty)": ["FACULTY", "ADMIN"],
  "Help: Audit Log (Admin)": ["ADMIN"],
  "Help: Sign In and Roles": ASSISTANT_ROLES,
  "Help: Certificates and Documents": ["STUDENT", "FACULTY", "ADMIN"],
};

export function dbArticleVisibleToRole(title, role) {
  const roles = DB_ARTICLE_ROLES[title];
  if (!roles) return role === "STUDENT" || role === "ADMIN";
  return roles.includes(role);
}

export const ROLE_ARTICLES = [
  {
    title: "Faculty Policies and Responsibilities",
    category: "Faculty policies",
    roles: ["FACULTY"],
    source: SRC,
    body: "Sample faculty policies in CAMPUSOS: faculty review applications from students of their own department only, as the first step before the Department Admin / Registrar gives final approval. Faculty follow up students flagged by the clear attendance and marks rules (any lecture or lab below 80%, or marks below 50% so far) through Student Support cases. Faculty can book rooms and labs for teaching. Faculty cannot see student fee balances, other departments' students, or private counselling notes, and nobody can approve their own application. The assistant only answers questions for faculty; approvals and decisions are made on the Review Queue screen, never by the assistant.",
  },
  {
    title: "Faculty Review Queue and Approvals",
    category: "Faculty policies",
    roles: ["FACULTY"],
    source: SRC,
    body: "In the faculty Review Queue, applications from your own department wait for first review, oldest first: character and bonafide certificates, medical leave and condonation, semester freeze, semester withdrawal, fee installment requests and clearance-related requests routed to faculty. Open an application to check its details, checklist and timeline, then approve it to send it to the Department Admin / Registrar for final approval, or return or reject it with a clear comment the student can act on. Faculty approval is never the final step: the verifiable document is generated only after final approval. Clearance parts are decided by the Library, Hostel and Accounts officers, not by faculty.",
  },
  {
    title: "Faculty Student Support and Early Warning",
    category: "Faculty policies",
    roles: ["FACULTY"],
    source: SRC,
    body: "Early warning in CAMPUSOS is rule-based, not an AI guess: a student needs support when any lecture or lab component is below 80% attendance or marks so far are below 50%; 80 to below 85% attendance or 50 to below 60% marks is the watch band. Faculty see only their own department's students needing support, with the exact reason. Support cases move New, Assigned, Contacted, Plan agreed, Follow-up, then Closed with an outcome; the case owner records each contact, the agreed plan and the next follow-up date. Private counselling notes are visible only to the case owner. Wording stays supportive: the aim is help, not punishment or ranking.",
  },
  {
    title: "Faculty Access Limits and Privacy",
    category: "Faculty policies",
    roles: ["FACULTY"],
    source: SRC,
    body: "Faculty access in CAMPUSOS is department-scoped and server-enforced: you see your own department's review queue, students needing support and your bookings. You cannot see student fee balances or payment records, students of other departments, clearance office records, or private counselling notes written by another case owner. The assistant follows the same limits: it answers from sample faculty policies and your department's data only, and it cannot approve, change or delete anything.",
  },
  {
    title: "Library Officer Clearance Policy",
    category: "Officer policies",
    roles: ["LIBRARY_OFFICER"],
    source: SRC,
    body: "Sample library officer policy: you decide only the Library part of a clearance application, from library records — all books returned and fines paid. Approve the part, or return it with a clear comment and deadline so the student can fix it and resubmit. You cannot decide the Hostel or Accounts parts, see fee balances, or give final approval; the clearance certificate is issued only after Library, Hostel and Accounts all approve and the Registrar gives final approval. The assistant only answers questions; decisions are made in your Clearance Queue.",
  },
  {
    title: "Hostel Officer Clearance Policy",
    category: "Officer policies",
    roles: ["HOSTEL_OFFICER"],
    source: SRC,
    body: "Sample hostel officer policy: you decide only the Hostel part of a clearance application, from hostel records — room vacated and hostel dues cleared; day scholars are not applicable. Approve the part, or return it with a clear comment and deadline so the student can fix it and resubmit. You cannot decide the Library or Accounts parts, see fee balances, or give final approval; the clearance certificate is issued only after Library, Hostel and Accounts all approve and the Registrar gives final approval. The assistant only answers questions; decisions are made in your Clearance Queue.",
  },
  {
    title: "Accounts Officer Clearance and Fees Policy",
    category: "Officer policies",
    roles: ["ACCOUNTS_OFFICER"],
    source: SRC,
    body: "Sample accounts officer policy: you decide only the Accounts part of a clearance application, from fee records. An unpaid fee balance blocks the Accounts part and the clearance certificate until you record the fee payment. Approve the part once the balance is zero, or return it with a clear comment and deadline. Fee installment and concession requests are reviewed by faculty and decided by the Department Admin / Registrar; you record payments and overdue balances. You cannot decide the Library or Hostel parts or give final approval. The assistant only answers questions; payments and decisions are recorded on your screens.",
  },
  {
    title: "Counsellor Support Case Policy",
    category: "Counsellor policies",
    roles: ["COUNSELLOR"],
    source: SRC,
    body: "Sample counsellor policy: you see only support cases assigned to you. Each case shows the exact attendance or marks reason it opened and moves New, Assigned, Contacted, Plan agreed, Follow-up, then Closed with an outcome. Record each contact (in person, phone or message), whether the student was reached, the agreed plan and the next follow-up date; the app records calls, it does not make them. Your private counselling notes are visible only to you as case owner — Admin sees status and dates only, never private notes, contact summaries or plans. The assistant only answers questions and never changes a case.",
  },
  {
    title: "Admin Final Approval, Audit and Analytics Policy",
    category: "Admin policies",
    roles: ["ADMIN"],
    source: SRC,
    body: "Sample admin policy: the Department Admin / Registrar gives final approval after faculty first review (and, for clearance, after Library, Hostel and Accounts approve their parts); only then does the system automatically generate the verifiable document. Admin manages bookings, reads the audit log of submissions, approvals, returns, payments and document issue or cancellation, and uses analytics — bottlenecks, students needing support, resource use, fee figures and the simulated workload forecast. For support cases Admin assigns the owner and sees status and dates only, never private counselling notes. Nobody can approve their own application, and the assistant only answers questions; it never approves or changes records.",
  },
];

/** Code-based articles visible to a role, shaped like seeded KB rows. */
export function roleArticlesFor(role) {
  return ROLE_ARTICLES
    .filter((a) => a.roles.includes(role))
    .map((a, i) => ({ id: -1000 - i, title: a.title, category: a.category, body: a.body, source: a.source }));
}

// Refusal / greeting topic scope per role — a faculty member must never be
// offered the student topic list as the assistant's scope.
export const ROLE_TOPICS = {
  STUDENT: "medical leave / short-attendance condonation (80% rule), semester freeze, semester withdrawal, character certificate, clearance certificate, fee installments, bonafide / transcript, room & lab booking, exams, library, transport, or the timetable",
  FACULTY: "faculty policies, your department's review queue and approvals, students needing support and early-warning rules, support cases, room & lab booking, attendance responsibilities, or what faculty can and cannot see",
  LIBRARY_OFFICER: "library clearance decisions, your clearance queue, returning a clearance part, library hours and rules, or how the clearance certificate is issued",
  HOSTEL_OFFICER: "hostel clearance decisions, your clearance queue, returning a clearance part, hostel dues, or how the clearance certificate is issued",
  ACCOUNTS_OFFICER: "accounts clearance decisions, your clearance queue, recording fee payments, overdue fees, fee installments, or how the clearance certificate is issued",
  COUNSELLOR: "your assigned support cases, follow-up dates, recording contacts and plans, private counselling notes, or how support cases work",
  ADMIN: "final approvals, applications and bottlenecks, bookings, the audit log, analytics and the workload forecast, support case status, or overdue fees",
};

export const ROLE_CONTACT = {
  STUDENT: "the relevant campus office (Student Affairs / Academics / Admin Office)",
  FACULTY: "your Head of Department or the Admin Office",
  LIBRARY_OFFICER: "the Registrar / Admin Office",
  HOSTEL_OFFICER: "the Registrar / Admin Office",
  ACCOUNTS_OFFICER: "the Registrar / Admin Office",
  COUNSELLOR: "the Admin Office",
  ADMIN: "the relevant campus office",
};

const ROLE_WORDS = {
  STUDENT: /\b(student|students)\b|طالب علم/,
  FACULTY: /\b(faculty|teacher|teachers|ustad|ustaad)\b|فیکلٹی|استاد/,
  LIBRARY_OFFICER: /\b(library officer|librarian)\b|لائبریری افسر/,
  HOSTEL_OFFICER: /\b(hostel officer|hostel warden|warden)\b|ہاسٹل افسر/,
  ACCOUNTS_OFFICER: /\b(accounts officer|accounts)\b|اکاؤنٹس افسر/,
  COUNSELLOR: /\b(counsellor|counselor)\b|کونسلر/,
  ADMIN: /\b(admin|registrar)\b|ایڈمن|رجسٹرار/,
};

/**
 * "Can you tell me about the policies related to faculty?" (and Roman
 * Urdu / Urdu equivalents) -> the signed-in role's own policy overview
 * article, deterministically, whatever Gemini would classify it as.
 * Returns null for ordinary policy questions about one procedure.
 */
export function rolePolicyOverview(role, question) {
  const q = String(question || "").toLowerCase();
  const policyWord = /\b(polic(y|ies)|rules?|responsibilities|duties)\b/.test(q) ||
    /\b(policies|policy)\b[^?]*\b(related|for|about)\b/.test(q) ||
    /(پالیسی|پالیسیاں|اصول)/.test(question);
  if (!policyWord) return null;
  const ownWord = ROLE_WORDS[role]?.test(q) || ROLE_WORDS[role]?.test(String(question || ""));
  const generic = /\b(related to|apply to me|for me|my role|meri|mere liye|mujh par)\b/.test(q) ||
    /(میرے لیے|مجھ پر|متعلق)/.test(question);
  const overviewAsk = /\b(tell me about|what are|which|list|explain|batao|batayen|bataye)\b/.test(q) ||
    /(بتائیں|بتاؤ|کیا ہیں)/.test(question);
  if (!ownWord && !generic) return null;
  if (!overviewAsk && !generic) return null;
  const articles = roleArticlesFor(role);
  if (articles.length) return articles[0];
  return null; // student overview = the seeded sample policies themselves
}
