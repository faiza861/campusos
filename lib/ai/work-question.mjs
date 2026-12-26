// Deterministic staff-work detection, checked BEFORE Gemini intent
// classification. The classifier has no staff-work intent, so live Gemini
// could label "Which students need support?" as policy/unrelated and the
// role-scoped data was never reached. These patterns (English, Roman
// Urdu, Urdu script) route staff work questions straight to the
// server-side, role-scoped data answers in lib/ai/personal.ts, which
// enforces every access rule (department, own queue/cases, fees,
// private notes). Detection only chooses the route; it never widens data.

export const STAFF_ROLES = ["FACULTY", "COUNSELLOR", "LIBRARY_OFFICER", "HOSTEL_OFFICER", "ACCOUNTS_OFFICER", "ADMIN"];

const WORK_PATTERNS = [
  // queue / pending / waiting / approvals (EN + Roman Urdu + Urdu)
  /\b(queue|pending|waiting|awaiting|backlog)\b/,
  /\b(how many|kitni|kitne|kitnay)\b[^?]*\b(applications?|requests?|cases?|clearance|approvals?|students?|fees?|darkhwast)/,
  /\b(applications?|requests?|darkhwast\w*)\b[^?]*\b(waiting|pending|review|approval|manzoori|intezar)\b/,
  /\b(final approval|my review|review queue|clearance queue|my queue)\b/,
  /(قطار|زیر التوا|منظوری کے لیے|درخواستیں)/,
  // students needing support / at risk
  /\b(need support|needing support|needs support|at[- ]?risk|support chahiye|madad chahiye)\b/,
  /\b(students?|talib ilm)\b[^?]*\b(support|madad)\b/,
  /(مدد چاہیے|سپورٹ)/,
  // cases / follow-ups
  /\b(my cases|assigned to me|assigned cases|follow[- ]?up)\b/,
  /\b(cases?)\b[^?]*\b(assigned|mere|meray|my)\b/, /\b(mere|meray|my) cases\b/,
  /(میرے کیس|فالو اپ)/,
  // bottleneck / overdue / fees for accounts+admin (access checked later)
  /\b(bottleneck|overdue|outstanding)\b/,
  /\b(fees?|dues)\b[^?]*\b(overdue|outstanding|baqi|reh gayi)\b/,
  /(بقایا|واجب الادا)/,
  // clearance parts in my queue
  /\bclearance parts?\b/,
];

/** True when a staff member is asking about their own work/data. */
export function isStaffWorkQuestion(role, question) {
  if (!STAFF_ROLES.includes(role)) return false;
  const q = String(question || "").toLowerCase();
  // Pure how-to/process questions are not work-data questions, unless they
  // also ask for counts/queue ("how many … waiting" stays work).
  const howTo = /\bhow (do|does|can|to)\b/.test(q) || /\b(kaise|kesay|tareeqa)\b/.test(q) || /کیسے/.test(question);
  const countAsk = /\b(how many|kitni|kitne)\b/.test(q) || /کتنی|کتنے/.test(question);
  if (howTo && !countAsk) return false;
  return WORK_PATTERNS.some((re) => re.test(q) || re.test(question));
}

/** "How do I book a lab/room?" — actual steps per role, never a lecture
 *  to staff about what students cannot do. */
export function isBookLabQuestion(question) {
  const q = String(question || "").toLowerCase();
  return /\b(book|booking|reserve)\b/.test(q) && /\b(lab|room|classroom|projector|equipment)\b/.test(q) &&
    (/\b(how|kaise|kesay|where|kahan|steps?)\b/.test(q) || /کیسے|کہاں/.test(question));
}

export function bookLabSteps(role) {
  const menu = role === "ADMIN" ? "Bookings" : role === "FACULTY" ? "Room Booking" : null;
  if (!menu)
    return "Room and lab booking is done by faculty and admin staff. You can view your classes under Notices & Timetable; if your class needs a lab or room change, ask your course teacher or Batch Advisor to book it.\n\nSource: Help: Timetable and Booking (sample policies)";
  return [
    `To book a lab, open ${menu} in the left menu, then the Booking tab.`,
    "1. Choose the lab (for example Lab 1 or Lab 2) from the resource list.",
    "2. Pick the date and the start and end time — bookings run 08:00 to 16:00 Pakistan time and cannot be in the past.",
    "3. Write the purpose (for example the course and class), then submit.",
    "If that lab is already booked at that time, the booking is refused and you are offered the nearest free slot or another lab of the same kind. Your confirmed bookings are listed on the same Booking tab, and the Usage tab shows how busy each resource is.",
    "",
    "Source: Help: Timetable and Booking (sample policies)",
  ].join("\n");
}

// Staff how-to/process suggestions mapped to the exact sample-policy
// article that answers them, so they answer correctly whatever Gemini
// classifies them as. Retrieval is forced to that article.
export const STAFF_HOWTO_ARTICLES = [
  { re: /clearance process|clearance certificate procedure/i, title: "Clearance Certificate Procedure" },
  { re: /library clearance/i, title: "Clearance Certificate Procedure", roles: ["LIBRARY_OFFICER", "ADMIN", "FACULTY"] },
  { re: /hostel clearance/i, title: "Clearance Certificate Procedure", roles: ["HOSTEL_OFFICER", "ADMIN", "FACULTY"] },
  { re: /return a clearance part|after i return/i, text: "When you return a clearance part, it goes back to the student with your comment and deadline. The student fixes what your comment says (for example returning a book, clearing hostel dues, or paying the fee balance) and resubmits that part; it then appears in your Clearance Queue again for a fresh decision. The clearance certificate is issued only after Library, Hostel and Accounts all approve and the Registrar gives final approval.\n\nSource: Help: Clearance Screen (sample policies)" },
  { re: /fee installments?|installments? work/i, title: "Fee Deadline, Installments and Concession", roles: ["ACCOUNTS_OFFICER", "ADMIN"] },
  { re: /support cases work|how do support cases/i, text: "A support case opens when the clear attendance/marks rules flag a student as needing support. The department admin assigns an owner (a teacher from that department or the counsellor). The case moves New, Assigned, Contacted, Plan agreed, Follow-up, then Closed with an outcome. The owner records each contact (in person, phone or message), whether the student was reached, the agreed plan and the next follow-up date. The student sees the invitation, plan and dates and can confirm or reply. Private counselling notes are visible only to the case owner.\n\nSource: Student Support (sample policies)" },
];
