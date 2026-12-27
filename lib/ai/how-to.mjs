// Deterministic "How do I...?" answers: numbered steps for the signed-in
// role plus a link to the screen. Checked before Gemini classification so
// staff and students always get the steps for their own menu, whatever
// Gemini would classify the question as.

const S = (title, steps, link, linkLabel, source = "CAMPUSOS help (sample policies)") => ({
  text: `${title}\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}\n\nOpen: ${linkLabel} (${link})`,
  source,
});

export function howToAnswer(role, question, demoMode = true) {
  const q = String(question || "").toLowerCase();
  const how = /\b(how|where|kaise|kesay|kaisay|kese|kahan|steps?|tareeqa|tariqa|kya hota hai|kahan click|kis page)\b/.test(q) || /(کیسے|کہاں|طریقہ)/.test(question) ||
    (/\b(kya|sakta hoon|sakti hoon)\b/.test(q) && /\b(assistant|dashboard|audit log|username|login|smart request|notices?|timetable)\b/.test(q));
  if (!how) return null;
  if (/\b(how many|how much|kitni|kitne)\b/.test(q)) return null;
  if (/\bhow (does|do)\b[^?]*\bwork\b/.test(q)) return null; // process question, not steps // count = work data, not steps
  if (/\bwhere is\b/.test(q) && !/\b(page|screen|menu|find|see|check)\b/.test(q)) return null;
  const student = role === "STUDENT";
  const staff = !student;

  if (/\b(submit|new request|nayi request|smart request|apply|darkhwast)\b/.test(q) && student && !/\b(delete|galti)\b/.test(q))
    return S("To submit a new request:", [
      "Open My Requests, then the New request tab.",
      "Choose the request type (character certificate, medical leave, semester freeze, withdrawal, fee installment, clearance, or bonafide/transcript), or describe it in one sentence with Smart Request and review what is filled in.",
      "Fill every field and tick the declarations yourself.",
      "Submit, then follow each stage under My Requests → My progress.",
    ], "/applications", "My Requests", "Help: Submit a New Request and Smart Request");
  if (/\b(track|progress|status|stage)\b/.test(q) && student && !/\bclearance\b/.test(q))
    return S("To track your request:", [
      "Open My Requests, then the My progress tab.",
      "Each request shows its current stage, who it is waiting with, completed steps with dates, and your next step.",
      "The page refreshes automatically every 15 seconds.",
    ], "/track", "My progress", "Help: My Requests and Tracking a Request");
  if (/\bclearance\b/.test(q) && student)
    return S("To apply for clearance:", [
      "Open My Requests → New request and choose Clearance certificate.",
      "Submit it; Library, Hostel and Accounts each decide their own part from their records.",
      "Watch each office part under My Requests → My progress. If a part is returned, fix what the comment says and resubmit that part.",
      "The certificate is issued after all three offices approve and the Registrar gives final approval.",
    ], "/applications", "My Requests");
  if (/\bclearance\b/.test(q) && /_OFFICER$/.test(role))
    return S("To decide a clearance part:", [
      "Open your Clearance Queue.",
      "Open a waiting part and check it against your office record.",
      "Approve it, or return it with a clear comment and a deadline so the student knows what to fix.",
      "Accounts only: record a fee payment from the same screen when a student pays.",
    ], "/clearance", "Clearance Queue");
  if (/\b(verify|verification|valid|check.*code|qr)\b/.test(q))
    return S("To verify a certificate or letter:", [
      "Open the public Verify page (no sign-in needed).",
      "Enter the verification code printed on the document (format CMP-XXXXXX), or scan its QR code.",
      "The page shows VALID, TAMPERED, REVOKED or NOT FOUND, with the document as issued.",
    ], "/verify", "Verify a document", "Help: Verify a Certificate");
  if (/\b(review|approve|decide)\b/.test(q) && role === "FACULTY")
    return S("To review applications:", [
      "Open Review Queue; applications from your department waiting for first review are listed oldest first.",
      "Open an application to see its details, checklist and timeline.",
      "Approve it to send it to the Registrar, or return/reject it with a comment the student can act on.",
    ], "/applications", "Review Queue");
  if (/\b(approve|final approval|decide)\b/.test(q) && role === "ADMIN")
    return S("To give final approval:", [
      "Open Applications; requests that passed faculty review (and, for clearance, all three offices) wait there.",
      "Open an application to check its timeline and checklist.",
      "Approve it and the verifiable document is generated automatically, or reject it with a reason.",
    ], "/applications", "Applications");
  if (/\b(case|support|contact|follow[- ]?up)\b/.test(q) && (role === "COUNSELLOR" || role === "FACULTY"))
    return S("To work on a support case:", [
      role === "COUNSELLOR" ? "Open My Cases; only cases assigned to you are listed." : "Open Student Support; your department queue is listed there.",
      "Open the case to see the exact reasons and its current step.",
      "Record each contact (in person, phone or message), whether the student was reached, the agreed plan and the next follow-up date. The app records calls; it does not make them.",
      "Move the case through Contacted, Plan agreed and Follow-up, then close it with an outcome.",
    ], "/support", role === "COUNSELLOR" ? "My Cases" : "Student Support");
  if (/\b(assign|owner)\b/.test(q) && role === "ADMIN")
    return S("To assign a support case owner:", [
      "Open Home & Analytics and find the support case queue, or open Applications for request queues.",
      "For an unowned case, choose a teacher from the student's department or the counsellor.",
      "The owner then records contacts and the plan; you see status and dates only, never private notes.",
    ], "/analytics", "Home & Analytics", "Help: Analytics (Admin and Faculty)");
  if (/\b(notices?|announcements?)\b/.test(q) && role === "ADMIN")
    return S("To publish a notice:", [
      "Open Home & Analytics, then the notices section, or use Notices & Timetable if shown in your menu.",
      "Write the title and full text, then generate the summary preview.",
      "Check the summary, then publish. Only admin can delete a notice.",
    ], "/notices", "Notices");
  if (/\b(notices?|announcements?|timetable|classes|schedule)\b/.test(q))
    return S(student ? "To see notices and your timetable:" : "To see notices and the timetable:", [
      "Open Notices & Timetable.",
      "Use the Notices tab for announcements and the Timetable tab for classes by day, with course, room and teacher.",
    ], "/notices", "Notices & Timetable", "Help: Timetable and Booking");
  if (/\b(audit|who did|history)\b/.test(q) && role === "ADMIN")
    return S("To check the audit log:", [
      "Open Audit Log.",
      "Each row shows the actor, action and time for submissions, approvals, returns, payments and document issue/cancellation.",
    ], "/audit", "Audit Log", "Help: Audit Log (Admin)");
  if (/\b(analytics|forecast|bottleneck|report)\b/.test(q) && role === "ADMIN")
    return S("To read campus analytics:", [
      "Open Home & Analytics.",
      "Action cards and the simulated Workload forecast card are at the top; forecast accuracy (MAE, RMSE, R²) is under Details.",
      "Use Applications, Bookings and Audit Log for the records behind the numbers.",
    ], "/analytics", "Home & Analytics");
  if (/\b(delete|cancel.*request|mistake)\b/.test(q) && student)
    return S("To delete a request submitted by mistake:", [
      "Open My Requests and find the request; it can be deleted only before a final decision.",
      "Open it and choose Delete request, then confirm.",
      "It is removed from the faculty and admin queues. Finally approved or rejected requests cannot be deleted.",
    ], "/applications", "My Requests");
  if (/\bdownload\b/.test(q) && student)
    return S("To download your issued document:", [
      "Open My Requests → My progress.",
      "Approved requests show a download link with the document code.",
      "Open it to print or save it; anyone can check the code on the Verify page.",
    ], "/track", "My progress", "Help: Certificates and Documents");
  if (/\b(sign in|login|log in|password)\b/.test(q))
    return S("To sign in:", [
      student ? "On the sign-in page, keep the Student tab selected." : "On the sign-in page, select the tab for your role.",
      student ? "Enter your registration number and password." : "Enter your campus email and password.",
      demoMode ? "Choose Sign in. Demo accounts are listed on the same page for the demonstration." : "Choose Sign in.",
    ], "/", "Sign in");
  if (/\b(assistant|sawal kar sakta|roman urdu mein sawal)\b/.test(q))
    return S("To ask the AI Assistant:", [
      "Open Assistant from the menu.",
      "Ask in English, Roman Urdu or Urdu script — for example about your fees, attendance, application status, timetable or a sample policy.",
      "It answers with sources; it cannot approve, change, delete or pay anything.",
    ], "/assistant", "Assistant", "Help: AI Assistant");
  if (/\b(dashboard|nazar aata|nazar ayega)\b/.test(q))
    return S("What the Dashboard shows:", [
      "Students see course-wise attendance, fee status, recent notices, request alerts and latest requests.",
      "Faculty see their review queue and students needing support; officers see their clearance queue; admin sees final approvals and campus counts.",
      "Use the left menu (or the menu button on mobile) to move between screens.",
    ], "/dashboard", "Dashboard", "Help: Dashboard");
  if (/\b(audit log|audit)\b/.test(q) && role === "ADMIN")
    return S("To check the audit log:", [
      "Open Audit Log.",
      "Each row shows the actor, action and time for submissions, approvals, returns, payments and document issue/cancellation.",
    ], "/audit", "Audit Log", "Help: Audit Log (Admin)");
  if (/\b(print|download)\b/.test(q) && student)
    return S("To download or print your issued document:", [
      "Open My Requests → My progress.",
      "Approved requests show a download link with the document code.",
      "Open it and print it from the browser; anyone can check the code on the Verify page.",
    ], "/track", "My progress", "Help: Certificates and Documents");
  if (/\b(username|login|sign in|password)\b/.test(q))
    return S("To sign in:", [
      student ? "On the sign-in page, keep the Student tab selected." : "On the sign-in page, select the tab for your role.",
      student ? "Enter your registration number as the username, with your password." : "Enter your campus email and password.",
      demoMode ? "Choose Sign in. Demo accounts are listed on the same page for the demonstration." : "Choose Sign in.",
    ], "/", "Sign in", "Help: Sign In and Roles");
  if (/(نوٹس)/.test(question))
    return S("To see notices and your timetable:", [
      "Open Notices & Timetable.",
      "Use the Notices tab for announcements and the Timetable tab for classes by day, with course, room and teacher.",
    ], "/notices", "Notices & Timetable", "Help: Notices");
  if (staff && /\b(book|booking)\b/.test(q)) return null; // bookLabSteps handles it
  return null;
}
