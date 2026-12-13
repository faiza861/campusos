import { PrismaClient } from "@prisma/client";
import fs from "fs";
import { hashPassword } from "../lib/auth";
import { signDocument } from "../lib/document-signing";

// Seed signs the demo certificate with CERT_SECRET. Prisma loads .env
// for DATABASE_URL but not necessarily into process.env before this
// module runs, so load any missing vars from .env explicitly (values
// already in the environment win). No secret is printed or stored here.
if (fs.existsSync(".env")) {
  for (const line of fs.readFileSync(".env", "utf8").split(/\r?\n/)) {
    const m = line.match(/^([A-Z_]+)=(.*)$/);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2];
  }
}
const prisma = new PrismaClient();
async function main() {
  await prisma.weeklyWorkload.deleteMany(); await prisma.aiCallLog.deleteMany(); await prisma.auditLog.deleteMany();
  await prisma.document.deleteMany(); await prisma.clearanceStep.deleteMany(); await prisma.approvalStep.deleteMany(); await prisma.application.deleteMany();
  await prisma.libraryRecord.deleteMany(); await prisma.hostelRecord.deleteMany();
  await prisma.supportReply.deleteMany(); await prisma.supportContact.deleteMany(); await prisma.supportAction.deleteMany(); await prisma.supportCase.deleteMany(); await prisma.marksRecord.deleteMany();
  await prisma.booking.deleteMany(); await prisma.feeRecord.deleteMany(); await prisma.attendanceRecord.deleteMany();
  await prisma.timetableEntry.deleteMany(); await prisma.notice.deleteMany(); await prisma.kbArticle.deleteMany(); await prisma.user.deleteMany();

  const pw = hashPassword("demo1234");
  const student = await prisma.user.create({ data: { name: "Ayesha Khan", email: "student@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "SP25-BCS-004", department: "Computer Science", semester: 3 } });
  const faculty = await prisma.user.create({ data: { name: "Dr. Bilal Ahmed", email: "faculty@campusos.demo", passwordHash: pw, role: "FACULTY", department: "Computer Science" } });
  const admin = await prisma.user.create({ data: { name: "Admin Office", email: "admin@campusos.demo", passwordHash: pw, role: "ADMIN", department: "Administration" } });
  const s2 = await prisma.user.create({ data: { name: "Usman Ali", email: "usman@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "SP25-BCS-011", department: "Computer Science", semester: 3 } });
  const s3 = await prisma.user.create({ data: { name: "Fatima Zahra", email: "fatima@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "FA24-BSE-021", department: "Software Engineering", semester: 5 } });
  // Second department's Batch Advisor / Department Faculty, to prove routing:
  // Software Engineering applications go to her queue, not Computer Science.
  const facultySE = await prisma.user.create({ data: { name: "Dr. Sara Malik", email: "faculty.se@campusos.demo", passwordHash: pw, role: "FACULTY", department: "Software Engineering" } });
  // Stage 4 early-warning sample students, so safe / watch / at-risk all
  // appear in both departments (sample data, fictional people).
  const s4 = await prisma.user.create({ data: { name: "Zainab Tariq", email: "zainab@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "SP25-BCS-017", department: "Computer Science", semester: 3 } });
  const s5 = await prisma.user.create({ data: { name: "Ali Raza", email: "ali@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "SP25-BCS-023", department: "Computer Science", semester: 3 } });
  const s6 = await prisma.user.create({ data: { name: "Maryam Noor", email: "maryam@campusos.demo", passwordHash: pw, role: "STUDENT", studentId: "FA24-BSE-009", department: "Software Engineering", semester: 5 } });
  // Clearance officers: each decides only their own office part.
  const libraryOfficer = await prisma.user.create({ data: { name: "Ms. Amina Tariq", email: "library@campusos.demo", passwordHash: pw, role: "LIBRARY_OFFICER", department: "Library" } });
  const hostelOfficer = await prisma.user.create({ data: { name: "Mr. Imran Sheikh", email: "hostel@campusos.demo", passwordHash: pw, role: "HOSTEL_OFFICER", department: "Hostel / Student Affairs" } });
  const accountsOfficer = await prisma.user.create({ data: { name: "Ms. Nadia Aslam", email: "accounts@campusos.demo", passwordHash: pw, role: "ACCOUNTS_OFFICER", department: "Accounts Office" } });
  const counsellor = await prisma.user.create({ data: { name: "Ms. Fatima Noor", email: "counsellor@campusos.demo", passwordHash: pw, role: "COUNSELLOR", department: "Student Support" } });

  const kb = [
    { title: "Attendance Policy and the 80% Rule", category: "Attendance", body: "Attendance is recorded for every class. A student must maintain at least 80% attendance in each lecture and lab component of every course to earn credit; an overall average above 80% does not excuse a lecture or lab below 80% and to be eligible to sit the Terminal examination. Attendance below 80% triggers a warning to the student and their Faculty Advisor, and the student is flagged at-risk. A short absence of a day or two needs no application: attendance simply drops. Only a long or medical break, or a request to condone short attendance, is applied for formally." },
    { title: "Medical Leave and Short-Attendance Condonation", category: "Medical leave", body: "There is no generic leave application: a short absence needs no application and attendance simply drops. For a long medical break, or to request condonation of attendance below 80% on medical grounds, submit a Medical leave / short-attendance condonation application in CAMPUSOS with the start and end dates, the reason, and a medical certificate reference from a hospital or registered doctor. Bring the original medical certificate to the department office. The Batch Advisor / Department Faculty reviews first, then the Department Admin / Registrar gives the final decision within 5 working days. Condonation is discretionary: an approved application records the absence as authorised but does not by itself guarantee exam eligibility. Medical absence does not excuse a missed exam; a makeup exam must be arranged separately." },
    { title: "Semester Freeze Procedure", category: "Semester freeze", body: "A student may freeze a semester from the 2nd semester onwards, applying before the commencement of the semester to be frozen. A first-semester student cannot freeze. Submit a Semester freeze application in CAMPUSOS stating the reason; the Batch Advisor / Department Faculty reviews and the Department Admin / Registrar decides within 7 working days. Dues already paid are rolled over and adjusted in the semester the student returns in; they are not refunded. The student's seat is held and they rejoin with the next intake." },
    { title: "Semester Withdrawal Procedure", category: "Semester withdrawal", body: "A student may withdraw from all courses of the current semester, at the latest before the Mid examinations. Submit a Semester withdrawal application in CAMPUSOS; the Batch Advisor / Department Faculty reviews and the Department Admin / Registrar decides within 5 working days. Warning: a WD (withdrawn) grade is recorded on the transcript for every course of that semester, and the semester fee is not rolled over and is not refunded. Withdrawal is different from a semester freeze, which holds the seat and rolls dues over." },
    { title: "Character Certificate Procedure", category: "Certificates", body: "To obtain a character certificate, submit a Character certificate application in CAMPUSOS stating the purpose, for example a job application, scholarship or visa. The system verifies the required information from the student record: enrolment and registration number, dues cleared, and discipline record. The Batch Advisor / Department Faculty reviews first and the Department Admin / Registrar gives final approval; processing takes up to 3 working days. The certificate is issued as a digitally verifiable document with a QR code, a unique verification code (format CMP-XXXXXX) and an HMAC-SHA256 signature over its printed fields; anyone can verify it on the public verification page without signing in." },
    { title: "Clearance Certificate Procedure", category: "Clearance", body: "Before the degree or final transcript is issued, a student needs a clearance certificate. There is nothing to self-declare: submit a Clearance certificate application in CAMPUSOS and the Library, Hostel and Accounts officers each decide their own part in parallel from their records — library (all books returned, fines paid), hostel (room and dues; day scholars are not applicable) and accounts (zero fee balance). An unpaid fee balance blocks the Accounts part and the certificate until the Accounts officer records the fee payment. If an office returns its part, the student fixes what the comment says and resubmits that part. The certificate is issued only after all three offices approve and the Department Admin / Registrar gives final approval, within 5 working days." },
    { title: "Fee Deadline, Installments and Concession", category: "Fees", body: "Semester fees are due by 15 January 2027 for the Spring 2027 semester. A student who cannot pay in full may apply in CAMPUSOS for a fee installment plan, stating the amount in PKR to be spread, the number of installments (2 to 4) and the reason; fee concession requests follow the same route with supporting documents. The Batch Advisor / Department Faculty reviews and the Department Admin / Registrar decides within 5 working days. A late fee of PKR 2,000 applies after the deadline. Fee challans are generated online and paid at a designated bank or the university payment portal. Unpaid fees block the exam admit card. This instalment plan is for semester fees only: transport fees cannot be paid in instalments and no transport fee waiver is allowed." },
    { title: "Bonafide Certificate and Transcript Request", category: "Certificates", body: "A bonafide certificate proves current enrolment, for example for a bank account or scholarship. An official transcript records completed semesters and is issued through the Controller of Examinations. Submit a Bonafide / transcript application in CAMPUSOS choosing the document, purpose and number of copies; the Batch Advisor / Department Faculty reviews and the Department Admin / Registrar decides within 5 working days. Transcripts are issued only for completed semesters with dues cleared." },
    { title: "Room and Lab Booking", category: "Booking", body: "To book a classroom, computer lab or equipment: open Room Booking (faculty) or Bookings (admin), choose the Booking tab, pick the resource, date, start and end time (08:00 to 16:00 Pakistan time, not in the past) and purpose, then submit. The system detects scheduling conflicts: if the room or lab is already booked at the requested date and time, the booking is refused and the nearest free alternative slot is suggested. Bookings show the resource, date, start and end time and purpose, and can be checked before travelling to campus." },
    { title: "Examination Rules and Makeup Exams", category: "Exams", body: "At CampusOS Demo University students sit a Mid examination and a Terminal examination. The Mid carries 30%, the Terminal carries 50%, and quizzes/assignments carry 20% of the course grade. Final year projects are assessed by internal and external evaluations. Students must bring the university ID card and admit card to every exam, and mobile phones are not allowed in the exam hall. At least 80% attendance in a course is required to earn credit and sit the Terminal exam. A student who misses an exam for a documented medical emergency may request a makeup exam through the department, with the medical certificate attached. Exam datesheets are published at least two weeks before examinations." },
    { title: "Library Hours and Rules", category: "Library", body: "The central library is open Monday to Friday 8:00 AM to 8:00 PM and Saturday 9:00 AM to 4:00 PM; it is closed on Sundays and public holidays. Students may borrow up to 3 books for 14 days. The fine for a late return is PKR 20 per book per day. Silence must be maintained in the reading hall. Library clearance, with all books returned, is required for the clearance certificate before degree issuance." },
    { title: "Hostel and Transport", category: "Hostel & Transport", body: "Hostel accommodation is available for out-of-city students on a first-come, first-served basis; the monthly hostel fee is PKR 8,000 including mess. University transport runs on fixed bus routes covering the city and nearby towns; the semester transport fee is Rs. 35,000 per semester; fee waivers and payment of the transport fee in instalments are not allowed. Bus timings are published at the start of each semester. Hostel dues must be cleared for the clearance certificate. For hostel or transport queries, contact the Student Affairs Office." },
    { title: "Class Timetable — Spring 2027", category: "Timetable", body: "Classes run Monday to Friday, 8:00 AM to 4:00 PM. Morning sessions are 8:00 to 11:00 AM and afternoon sessions 11:30 AM to 4:00 PM, with a lunch break 1:00 to 2:00 PM on Friday for Jumu'ah prayers. The BCS timetable is published in CAMPUSOS under Timetable with course, room and teacher for every lecture; room changes are announced at least one day in advance." },
    { title: "How Applications Are Approved", category: "Procedures", body: "Most CAMPUSOS applications follow the same named chain: the student submits, the Batch Advisor / Department Faculty of the student's own department reviews (step 1), and the Department Admin / Registrar gives the final approval (step 2), after which the system automatically generates the verifiable digital document for the request. Clearance is the exception: the Library, Hostel and Accounts officers decide their own parts in parallel from their records, and the Registrar decides only after all three approve. A student who submitted a request by mistake can delete it before a final decision; it is then removed from the faculty and admin queues. Each application shows a status timeline and a decision deadline in working days. Nobody can approve their own application. Students see only their own applications and can ask the AI assistant for their application status, attendance and fee balance." },
  ];
  const kbSources: Record<string, string> = {
    "Attendance Policy and the 80% Rule": "sample policy: 80% attendance is mandatory to be eligible for examination; CAMPUSOS warning/at-risk workflow details are sample demonstration data",
    "Examination Rules and Makeup Exams": "sample policy, confirmed from student experience, not an official document",
    "Library Hours and Rules": "sample policy, not an official university rule",
    "Hostel and Transport": "sample policy: transport fee Rs. 35,000 per semester, fee waivers and instalments not allowed; hostel fee and other CAMPUSOS details are sample demonstration data",
  };
  for (const a of kb) await prisma.kbArticle.create({ data: { ...a, source: kbSources[a.title] || "CAMPUSOS sample policies (demonstration data)" } });

  // Stage 2: short help articles for every screen/workflow, so the
  // assistant can answer "how do I use this system" from grounded text.
  const help = [
    { title: "Help: Dashboard", category: "Help", body: "The Dashboard is the first screen after sign-in. Students see course-wise attendance with lecture and lab bars, fee status, recent notices, request alerts and their latest requests. Faculty see their review queue and students needing support. Officers see their clearance queue. Admin sees final approvals and campus counts. Use the left menu (or the menu button on mobile) to move between screens." },
    { title: "Help: Submit a New Request and Smart Request", category: "Help", body: "To submit a request, open My Requests and choose New Request. Pick the request type (character certificate, medical leave, semester freeze, withdrawal, fee installment, clearance, bonafide/transcript), fill the fields, tick the declarations yourself and submit. Smart Request lets you describe the request in one sentence in English, Urdu or Roman Urdu; the AI only suggests the type and fills fields — you review, tick declarations and submit it yourself. Nothing is submitted or approved automatically." },
    { title: "Help: My Requests and Tracking a Request", category: "Help", body: "Track My Requests (/track) shows every request and certificate you submitted on one page — current stage, who it is waiting with, completed steps with dates, any rejection or return reason, your next step and the download link — and refreshes automatically every 15 seconds. My Requests lists only your own applications with their current stage: awaiting Batch Advisor / Department Faculty review, awaiting Department Admin / Registrar final approval, with the clearance officers, approved or rejected. Open a request to see its timeline, decision deadline, comments and, after final approval, the generated document and certificate code. You can delete your own request only before a final decision if you submitted it by mistake." },
    { title: "Help: Clearance Screen", category: "Help", body: "For clearance, submit a Clearance certificate application under My Requests. The clearance detail shows each office part separately — Library, Hostel and Accounts — with its status, comment and deadline, taken from the offices' own records, not self-declared checkboxes. If a part is returned, fix what the comment says (return the book, pay the fine or fee) and resubmit that part. The certificate is issued only after all three offices approve and the Registrar gives final approval. An unpaid fee balance blocks the Accounts part." },
    { title: "Help: Timetable and Booking", category: "Help", body: "The Timetable screen shows classes by day with course, room and teacher. To book: open Room Booking (faculty) or Bookings (admin), choose the Booking tab, pick the resource, date, start and end time (08:00 to 16:00 Pakistan time, not in the past) and purpose, then submit. If the slot conflicts with an existing booking, the booking is refused and the nearest free slot or another resource of the same kind is suggested. The Usage tab shows how busy each resource is." },
    { title: "Help: Notices", category: "Help", body: "The Notices screen lists campus announcements with a short summary; open a notice to read the full text. Admin can publish a notice and generate a summary preview first; the summary is labelled as AI-generated or offline auto-summary. Only admin can delete a notice." },
    { title: "Help: Verify a Certificate", category: "Help", body: "Anyone can verify a certificate without signing in: open the Verify page, enter the verification code printed on the certificate (format CMP-XXXXXX) or scan its QR code. The page shows VALID, TAMPERED, REVOKED or NOT FOUND and displays the certificate as issued. Changes to the signed record are detected. Demo code CMP-DEMO26 can be tried." },
    { title: "Help: AI Assistant", category: "Help", body: "The AI Assistant answers in English, Roman Urdu and Urdu script. It can tell you your own fees, course-wise attendance, application status and timetable from your record, explain sample policies with the source cited, and explain how to use CAMPUSOS screens. It remembers the last few messages in the conversation. It cannot approve, change, delete or pay anything — use the relevant screen for actions. If something is not in the sample policies, it says so instead of guessing." },
    { title: "Help: Analytics (Admin and Faculty)", category: "Help", body: "Admin Analytics shows application counts, bottlenecks with a suggested action, students needing support with the exact reason, resource utilisation, fee figures and a workload forecast labelled as simulated history. Figures are computed from the database; any AI insight only uses those numbers. Faculty see department-scoped information, not other departments' students." },
    { title: "Help: Audit Log (Admin)", category: "Help", body: "The Audit screen (admin only) lists recorded actions — submissions, approvals, returns, payments, certificate verification and revocation — with actor, action and time. Deleted mistaken requests leave only a content-free note. Use it to check who did what and when." },
    { title: "Help: Sign In and Roles", category: "Help", body: "Students sign in with their registration number and password. Faculty, officers and admin sign in with their campus email and password, choosing the matching tab (Student, Faculty/Admin or Officer). Each role sees only its own screens and data: students only their own record, faculty their department queue, each clearance officer only their office part, admin final approvals and analytics. Nobody can approve their own application." },
    { title: "Help: Certificates and Documents", category: "Help", body: "After final approval, CAMPUSOS automatically generates the document for the request — certificate or approval letter — as a white paper page with a QR code and verification code, marked SAMPLE, NOT VALID because this is a student demonstration. Open it from My Requests or the document link, print it from the browser, and anyone can check the code on the Verify page." },
  ];
  for (const a of help) await prisma.kbArticle.create({ data: { ...a, source: "CAMPUSOS help (how to use this system)" } });

  const notices = [
    { title: "Spring 2027 fee deadline — 15 January", body: "All students must pay the Spring 2027 semester fee by 15 January 2027. Two installments are allowed: 50% by the deadline and the rest within 30 days. A late fee of PKR 2,000 applies after the deadline. Unpaid fees block admit cards.", category: "Fees", aiSummary: "Pay Spring 2027 fees by 15 Jan 2027; two installments allowed; PKR 2,000 late fee; unpaid fees block admit cards." },
    { title: "Mid exams start 9 February 2027", body: "Mid examinations for Spring 2027 begin on 9 February 2027. Datesheets will be published two weeks before. Bring your university ID and admit card; phones are not allowed in the hall.", category: "Exams", aiSummary: "Mid exams start 9 Feb 2027; datesheet two weeks prior; bring ID and admit card; no phones." },
    { title: "Library timings extended for exams", body: "During the exam period the central library will stay open until 10:00 PM on weekdays. The reading hall has 120 seats; arrive early during peak hours.", category: "Library", aiSummary: "Library open until 10 PM on weekdays during exams; 120 reading-hall seats." },
    { title: "Character certificates now digital", body: "Character certificates are now issued digitally through CAMPUSOS with a verification code and an HMAC-SHA256 signature. Apply under My Requests → Character certificate; processing takes 3 working days after approval.", category: "Certificates", aiSummary: "Character certificates are digital and verifiable by code; apply under My Requests; 3 working days after approval." },
    { title: "Room booking: Lab 3 under maintenance", body: "Computer Lab 3 will be closed for maintenance on 12–13 December 2026. Please book Lab 1 or Lab 2 instead during those days.", category: "Facilities", aiSummary: "Lab 3 closed 12–13 Dec 2026 for maintenance; use Lab 1 or Lab 2." },
    { title: "Transport route update — Arifwala route", body: "The Arifwala transport route now departs at 7:15 AM instead of 7:30 AM from 15 December 2026. Please arrive 10 minutes early.", category: "Transport", aiSummary: "Arifwala bus now departs 7:15 AM from 15 Dec 2026; arrive 10 minutes early." },
  ];
  for (const n of notices) await prisma.notice.create({ data: { ...n, summaryMode: "auto-offline" } });

  const days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"];
  const courses: [string, string, string][] = [["CS-201 Data Structures", "Room 204", "Dr. Bilal Ahmed"], ["CS-203 Database Systems", "Lab 1", "Dr. Sara Malik"], ["CS-205 Artificial Intelligence", "Room 301", "Dr. Bilal Ahmed"], ["MTH-201 Linear Algebra", "Room 102", "Prof. Naveed Khan"], ["ENG-201 Technical Writing", "Room 105", "Ms. Hina Raza"]];
  for (let d = 0; d < 5; d++) for (let i = 0; i < 3; i++) {
    const c = courses[(d + i) % courses.length];
    await prisma.timetableEntry.create({ data: { day: days[d], startTime: `${8 + i * 2}:00`, endTime: `${10 + i * 2}:00`, course: c[0], room: c[1], teacher: c[2] } });
  }
  // Course-wise attendance (sample data, fictional teachers). The 80% rule
  // applies to each lecture/lab component separately. Ayesha: overall
  // average 88% but CS-203 lab 75% — warned despite the average. Usman:
  // several components below 80% (at risk). Fatima: all components safe.
  await prisma.attendanceRecord.createMany({ data: [
    { userId: student.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 27, lectureTotal: 30, labAttended: 11, labTotal: 12 },
    { userId: student.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", lectureAttended: 27, lectureTotal: 30, labAttended: 9, labTotal: 12 },
    { userId: student.id, courseCode: "CS-205", courseName: "Artificial Intelligence", teacher: "Ms. Areeba Noor", lectureAttended: 29, lectureTotal: 32, labAttended: 10, labTotal: 12 },
    { userId: student.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", lectureAttended: 24, lectureTotal: 28, labAttended: null, labTotal: null },
    { userId: student.id, courseCode: "ENG-201", courseName: "Technical Writing", teacher: "Ms. Hina Raza", lectureAttended: 22, lectureTotal: 25, labAttended: null, labTotal: null },
    { userId: s2.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 18, lectureTotal: 30, labAttended: 7, labTotal: 12 },
    { userId: s2.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", lectureAttended: 19, lectureTotal: 30, labAttended: 6, labTotal: 12 },
    { userId: s2.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", lectureAttended: 17, lectureTotal: 28, labAttended: null, labTotal: null },
    { userId: s3.id, courseCode: "SE-301", courseName: "Software Engineering", teacher: "Dr. Sara Malik", lectureAttended: 30, lectureTotal: 32, labAttended: 11, labTotal: 12 },
    { userId: s3.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 29, lectureTotal: 30, labAttended: 12, labTotal: 12 },
    { userId: s3.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", lectureAttended: 26, lectureTotal: 28, labAttended: null, labTotal: null },
    { userId: s4.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 29, lectureTotal: 30, labAttended: 12, labTotal: 12 },
    { userId: s4.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", lectureAttended: 28, lectureTotal: 30, labAttended: 11, labTotal: 12 },
    { userId: s4.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", lectureAttended: 27, lectureTotal: 28, labAttended: null, labTotal: null },
    { userId: s5.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 23, lectureTotal: 28, labAttended: 10, labTotal: 12 },
    { userId: s5.id, courseCode: "CS-205", courseName: "Artificial Intelligence", teacher: "Ms. Areeba Noor", lectureAttended: 26, lectureTotal: 30, labAttended: 10, labTotal: 12 },
    { userId: s6.id, courseCode: "SE-301", courseName: "Software Engineering", teacher: "Dr. Sara Malik", lectureAttended: 28, lectureTotal: 32, labAttended: 11, labTotal: 12 },
    { userId: s6.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", lectureAttended: 27, lectureTotal: 30, labAttended: 11, labTotal: 12 },
  ]});
  // Stage 4: labelled SAMPLE marks per course — quizzes/assignments out
  // of 20, Mid out of 30, Terminal out of 50 pending (null). Rules:
  // at risk below 50% of marks so far, watch 50% to below 60%.
  // Ayesha watch-level marks in CS-203 (already at risk on lab
  // attendance); Usman at risk on marks; Fatima watch on SE-301 marks;
  // Zainab safe; Ali watch on attendance only; Maryam at risk on
  // SE-301 marks with safe attendance.
  await prisma.marksRecord.createMany({ data: [
    { userId: student.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 16, mid: 24, terminal: null },
    { userId: student.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", quizzesAssignments: 12, mid: 16, terminal: null },
    { userId: student.id, courseCode: "CS-205", courseName: "Artificial Intelligence", teacher: "Ms. Areeba Noor", quizzesAssignments: 17, mid: 25, terminal: null },
    { userId: student.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", quizzesAssignments: 15, mid: 22, terminal: null },
    { userId: student.id, courseCode: "ENG-201", courseName: "Technical Writing", teacher: "Ms. Hina Raza", quizzesAssignments: 18, mid: 26, terminal: null },
    { userId: s2.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 8, mid: 13, terminal: null },
    { userId: s2.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", quizzesAssignments: 7, mid: 12, terminal: null },
    { userId: s2.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", quizzesAssignments: 9, mid: 14, terminal: null },
    { userId: s3.id, courseCode: "SE-301", courseName: "Software Engineering", teacher: "Dr. Sara Malik", quizzesAssignments: 11, mid: 16, terminal: null },
    { userId: s3.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 17, mid: 26, terminal: null },
    { userId: s3.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", quizzesAssignments: 16, mid: 24, terminal: null },
    { userId: s4.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 18, mid: 27, terminal: null },
    { userId: s4.id, courseCode: "CS-203", courseName: "Database Systems", teacher: "Dr. Sara Malik", quizzesAssignments: 17, mid: 26, terminal: null },
    { userId: s4.id, courseCode: "MTH-201", courseName: "Linear Algebra", teacher: "Prof. Naveed Khan", quizzesAssignments: 16, mid: 25, terminal: null },
    { userId: s5.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 14, mid: 21, terminal: null },
    { userId: s5.id, courseCode: "CS-205", courseName: "Artificial Intelligence", teacher: "Ms. Areeba Noor", quizzesAssignments: 13, mid: 20, terminal: null },
    { userId: s6.id, courseCode: "SE-301", courseName: "Software Engineering", teacher: "Dr. Sara Malik", quizzesAssignments: 9, mid: 14, terminal: null },
    { userId: s6.id, courseCode: "CS-201", courseName: "Data Structures", teacher: "Dr. Bilal Ahmed", quizzesAssignments: 15, mid: 22, terminal: null },
  ]});
  await prisma.feeRecord.createMany({ data: [
    { userId: student.id, semester: "Spring 2027", amountDue: 85000, amountPaid: 85000, dueDate: "2027-01-15", status: "PAID" },
    { userId: s2.id, semester: "Spring 2027", amountDue: 85000, amountPaid: 42500, dueDate: "2027-01-15", status: "OVERDUE" },
    { userId: s3.id, semester: "Spring 2027", amountDue: 90000, amountPaid: 45000, dueDate: "2027-01-15", status: "PARTIAL" },
  ]});
  // Library / hostel records that clearance officers decide from.
  // Ayesha (main demo student): fully clear. Usman (unpaid demo student):
  // library and hostel clear, but an unpaid fee balance of PKR 42,500, so
  // his Accounts clearance is BLOCKED until the Accounts officer records
  // the payment — then all three offices + Registrar can approve.
  // Fatima: a book still issued with an unpaid fine, hostel dues
  // outstanding and a partial fee balance, so her seeded clearance shows
  // a returned Library part and blocked Hostel/Accounts parts.
  const daysAgoDate = (n: number) => new Date(Date.now() - n * 24 * 60 * 60 * 1000);
  await prisma.libraryRecord.createMany({ data: [
    { userId: student.id, bookTitle: "Introduction to Algorithms", accessionNo: "LIB-1042", status: "RETURNED", issuedAt: daysAgoDate(40), dueDate: daysAgoDate(26), returnedAt: daysAgoDate(27), fineAmount: 0, finePaidAmount: 0 },
    { userId: student.id, bookTitle: "Database System Concepts", accessionNo: "LIB-2210", status: "RETURNED", issuedAt: daysAgoDate(20), dueDate: daysAgoDate(6), returnedAt: daysAgoDate(7), fineAmount: 0, finePaidAmount: 0 },
    { userId: s2.id, bookTitle: "Operating System Concepts", accessionNo: "LIB-0875", status: "RETURNED", issuedAt: daysAgoDate(35), dueDate: daysAgoDate(21), returnedAt: daysAgoDate(11), fineAmount: 200, finePaidAmount: 200 },
    { userId: s3.id, bookTitle: "Software Engineering", accessionNo: "LIB-3301", status: "ISSUED", issuedAt: daysAgoDate(24), dueDate: daysAgoDate(10), returnedAt: null, fineAmount: 300, finePaidAmount: 0 },
  ]});
  await prisma.hostelRecord.createMany({ data: [
    { userId: student.id, room: null, block: null, status: "NOT_APPLICABLE", duesAmount: 0, duesPaid: 0 },
    { userId: s2.id, room: "B-214", block: "Boys Hostel Block B", status: "VACATED", duesAmount: 8000, duesPaid: 8000 },
    { userId: s3.id, room: "A-108", block: "Girls Hostel Block A", status: "RESIDENT", duesAmount: 16000, duesPaid: 8000 },
  ]});
  // Realistic applications across procedure types and statuses, with
  // realistic PAST timestamps (relative to the seed run) so approval
  // turnaround in analytics is never a seed-time 0h artefact.
  // Non-clearance chain: SUBMITTED -> FACULTY_APPROVED -> APPROVED/REJECTED.
  // Clearance: CLEARANCE_PENDING (Library/Hostel/Accounts in parallel)
  // -> CLEARANCE_OFFICES_APPROVED -> Registrar APPROVED/REJECTED.
  const inDays = (n: number) => new Date(Date.now() + n * 24 * 60 * 60 * 1000);
  const ago = (days: number, hours = 0) =>
    new Date(Date.now() - (days * 24 + hours) * 60 * 60 * 1000);
  // Usman: medical condonation awaiting faculty review (overall average 60%, components below 80%).
  await prisma.application.create({ data: { applicantId: s2.id, type: "MEDICAL_LEAVE_CONDONATION", status: "SUBMITTED", reason: "Hospitalised with typhoid fever; advised two weeks rest, missed classes in CS-201 and CS-203.", details: JSON.stringify({ medicalCertificateRef: "City Hospital, cert. no. 4821, dated 8 Dec 2026", coursesAffected: "CS-201, CS-203", attendanceAtSubmission: 60 }), startDate: "2026-12-01", endDate: "2026-12-12", deadline: inDays(3), createdAt: ago(2, 3), updatedAt: ago(2, 3) } });
  // Fatima: fee installment passed faculty review, awaiting Registrar.
  const feeApp = await prisma.application.create({ data: { applicantId: s3.id, type: "FEE_INSTALLMENT", status: "FACULTY_APPROVED", reason: "Father's salary delayed; request to pay the remaining fee in two installments.", details: JSON.stringify({ amount: 45000, installments: 2, proposedPaymentDate: "2027-01-05" }), deadline: inDays(1), createdAt: ago(4, 5), updatedAt: ago(2, 2) } });
  await prisma.approvalStep.create({ data: { applicationId: feeApp.id, approverId: facultySE.id, role: "FACULTY", decision: "APPROVE", comment: "Genuine hardship; recommended.", createdAt: ago(2, 2) } });
  // Fatima: clearance in progress — Library part RETURNED (book issued +
  // unpaid fine), Hostel and Accounts parts pending but BLOCKED by their
  // records (hostel dues and fee balance outstanding).
  const clearApp = await prisma.application.create({ data: { applicantId: s3.id, type: "CLEARANCE_CERTIFICATE", status: "CLEARANCE_PENDING", reason: "Degree issuance on completion of BSE", details: JSON.stringify({ purpose: "Degree issuance on completion of BSE" }), deadline: inDays(2), createdAt: ago(3, 4), updatedAt: ago(1, 6) } });
  await prisma.clearanceStep.createMany({ data: [
    { applicationId: clearApp.id, office: "LIBRARY", officerId: libraryOfficer.id, status: "RETURNED", comment: "“Software Engineering” (LIB-3301) is still issued and a PKR 300 fine is unpaid. Please return the book and pay the fine, then resubmit this part.", deadline: inDays(3), decidedAt: ago(1, 6), createdAt: ago(3, 4), updatedAt: ago(1, 6) },
    { applicationId: clearApp.id, office: "HOSTEL", status: "PENDING", deadline: inDays(1), createdAt: ago(3, 4), updatedAt: ago(3, 4) },
    { applicationId: clearApp.id, office: "ACCOUNTS", status: "PENDING", deadline: inDays(1), createdAt: ago(3, 4), updatedAt: ago(3, 4) },
  ]});
  // Ayesha: bonafide awaiting faculty review.
  await prisma.application.create({ data: { applicantId: student.id, type: "BONAFIDE_TRANSCRIPT", status: "SUBMITTED", reason: "Scholarship application", details: JSON.stringify({ documentKind: "Bonafide certificate", purpose: "Scholarship application", copies: 2 }), deadline: inDays(4), createdAt: ago(1, 2), updatedAt: ago(1, 2) } });
  // Usman: semester freeze awaiting faculty review (semester 3, eligible).
  await prisma.application.create({ data: { applicantId: s2.id, type: "SEMESTER_FREEZE", status: "SUBMITTED", reason: "Family circumstances require a one-semester break; will rejoin next intake.", details: JSON.stringify({ semesterToFreeze: 4, intendedReturnSemester: "Fall 2027", beforeCommencementDeclared: true, duesRolloverAcknowledged: true }), deadline: inDays(4), createdAt: ago(3, 1), updatedAt: ago(3, 1) } });
  // Usman: earlier withdrawal rejected at faculty step (applied after the Mid).
  const wdApp = await prisma.application.create({ data: { applicantId: s2.id, type: "SEMESTER_WITHDRAWAL", status: "REJECTED", reason: "Wanted to withdraw after poor Mid result.", details: JSON.stringify({ beforeMidtermDeclared: false, wdAcknowledged: true, feeNotRolledOverAcknowledged: true }), deadline: ago(20), createdAt: ago(25, 4), updatedAt: ago(21, 3) } });
  await prisma.approvalStep.create({ data: { applicationId: wdApp.id, approverId: faculty.id, role: "FACULTY", decision: "REJECT", comment: "Withdrawal deadline (before the Mid) had passed; advised semester freeze instead.", createdAt: ago(21, 3) } });

  // Seeded bookings are relative to the seed run (today + 2 days) so the
  // booking-conflict demo (Lab 1 09:00-11:00 vs a 10:00-12:00 attempt) is
  // never in the past whenever the database is seeded, local or production.
  const demoDate = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  await prisma.booking.createMany({ data: [
    { userId: faculty.id, resource: "Lab 1", resourceType: "LAB", date: demoDate, startTime: "09:00", endTime: "11:00", purpose: "DB lab session" },
    { userId: faculty.id, resource: "Room 204", resourceType: "ROOM", date: demoDate, startTime: "11:00", endTime: "13:00", purpose: "Data Structures lecture" },
  ]});
  // Stage 5 support cases (sample). Ayesha: New, no owner, opened 4
  // days ago (no-owner + no-contact flags). Usman: Follow-up with
  // overdue date; Stage 4 action migrated into case history. Maryam:
  // Contacted, owned by counsellor, private note owner-only. Ali:
  // closed example with outcome + opened/closed snapshots.
  const snap = (courses: any[]) => JSON.stringify({ level: "at-risk", courses });
  const caseAyesha = await prisma.supportCase.create({ data: { studentId: student.id, department: "Computer Science", status: "NEW", reasons: "CS-203 Database Systems lab attendance 75% (9/12) is below 80% — needs support; attend the next 3 labs in a row to reach 80%.", openedSnapshot: snap([{ courseCode: "CS-203", attendanceOverall: 90, lab: 75, marksSoFar: 28 }]), openKey: String(student.id), createdAt: ago(4), updatedAt: ago(4) } });
  const caseUsman = await prisma.supportCase.create({ data: { studentId: s2.id, department: "Computer Science", status: "FOLLOW_UP", ownerId: faculty.id, reasons: "CS-201 Data Structures lecture attendance 60% (18/30) is below 80% — needs support.\nCS-203 Database Systems marks 19/50 are below 50% of marks available so far — needs support.", openedSnapshot: snap([{ courseCode: "CS-201", attendanceOverall: 60, lab: 58.3, marksSoFar: 21 }, { courseCode: "CS-203", attendanceOverall: 63.3, lab: 50, marksSoFar: 19 }]), plan: "Catch-up plan for missed labs and weekly check-ins.", nextFollowUp: ago(1), openKey: String(s2.id), createdAt: ago(6), updatedAt: ago(1, 4) } });
  await prisma.supportAction.create({ data: { caseId: caseUsman.id, studentId: s2.id, recordedById: faculty.id, kind: "MEETING", note: "Met after the CS-201 lecture; agreed a catch-up plan for missed labs and weekly check-ins.", actionDate: ago(1, 4) } });
  await prisma.supportContact.create({ data: { caseId: caseUsman.id, recordedById: faculty.id, kind: "IN_PERSON", result: "REACHED", summary: "Met after the CS-201 lecture; agreed a catch-up plan for missed labs and weekly check-ins.", plan: "Catch-up plan for missed labs and weekly check-ins.", followUpDate: ago(1), createdAt: ago(1, 4) } });
  const caseMaryam = await prisma.supportCase.create({ data: { studentId: s6.id, department: "Software Engineering", status: "CONTACTED", ownerId: counsellor.id, reasons: "SE-301 Software Engineering marks 23/50 (46% of marks available so far: quizzes/assignments 9/20 + Mid 14/30) are below 50% — needs support.", openedSnapshot: snap([{ courseCode: "SE-301", attendanceOverall: 87.5, lab: 91.7, marksSoFar: 23 }]), nextFollowUp: inDays(3), openKey: String(s6.id), createdAt: ago(2), updatedAt: ago(0, 5) } });
  await prisma.supportContact.create({ data: { caseId: caseMaryam.id, recordedById: counsellor.id, kind: "MESSAGE", result: "REACHED", summary: "Welcomed Maryam and offered a meeting to plan SE-301 revision together.", privateNote: "Maryam mentioned family responsibilities at home; explore flexible study times with her.", followUpDate: inDays(3), createdAt: ago(0, 5) } });
  await prisma.supportReply.create({ data: { caseId: caseMaryam.id, studentId: s6.id, kind: "REPLY", message: "Thank you, Friday afternoon suits me.", createdAt: ago(0, 3) } });
  await prisma.supportCase.create({ data: { studentId: s5.id, department: "Computer Science", status: "CLOSED", ownerId: faculty.id, reasons: "CS-201 Data Structures lecture attendance was in the watch range when opened.", openedSnapshot: snap([{ courseCode: "CS-201", attendanceOverall: 78.6, lab: 83.3, marksSoFar: 32 }]), closedSnapshot: snap([{ courseCode: "CS-201", attendanceOverall: 82.1, lab: 83.3, marksSoFar: 35 }]), plan: "Weekly check-ins for three weeks.", outcome: "Plan completed; student attending regularly and knows where to get help.", openKey: null, createdAt: ago(30), updatedAt: ago(7), closedAt: ago(7) } });
  void caseAyesha;
  const weeks = [18, 22, 19, 25, 31, 28, 35, 42, 38, 47, 52, 44];
  const periods = ["Regular","Regular","Regular","Regular","Admission","Admission","Registration","Registration","Regular","Exam","Exam","Exam"];
  for (let i = 0; i < 12; i++) await prisma.weeklyWorkload.create({ data: { weekLabel: `Week ${i + 1}`, weekIndex: i + 1, applications: weeks[i], period: periods[i] } });

  // Demonstration certificate with a fixed code so evaluators can test public
  // verification instantly (scan QR / enter CMP-DEMO26 at /verify, no login).
  const demoIssuedAt = ago(2, 5);
  const demoCertApp = await prisma.application.create({ data: { applicantId: student.id, type: "CHARACTER_CERTIFICATE", status: "APPROVED", reason: "Job application", details: JSON.stringify({ purpose: "Job application", copies: 1 }), deadline: ago(2), createdAt: ago(5, 6), updatedAt: demoIssuedAt } });
  await prisma.approvalStep.createMany({ data: [{ applicationId: demoCertApp.id, approverId: faculty.id, role: "FACULTY", decision: "APPROVE", comment: "Verified enrolment, dues and discipline record", createdAt: ago(3, 8) }, { applicationId: demoCertApp.id, approverId: admin.id, role: "ADMIN", decision: "APPROVE", comment: "Final approval — certificate issued", createdAt: demoIssuedAt }] });
  const demoBody = `The above-named student bears a good character and conduct during the period of study at this university. This certificate is issued for the following purpose: Job application. This document was issued under application #${demoCertApp.id}, after review by the Batch Advisor / Department Faculty and final approval by the Department Admin / Registrar.`;
  const demoPrinted = { verificationCode: "CMP-DEMO26", printedName: student.name, printedRegNo: student.studentId || "", printedDepartment: student.department, title: "Character Certificate", body: demoBody, issuedAt: demoIssuedAt };
  const demoSigned = signDocument(demoPrinted);
  await prisma.document.create({ data: { applicationId: demoCertApp.id, holderId: student.id, type: "CERTIFICATE", title: "Character Certificate", verificationCode: "CMP-DEMO26", printedName: demoPrinted.printedName, printedRegNo: demoPrinted.printedRegNo, printedDepartment: demoPrinted.printedDepartment, hash: demoSigned.hash, signature: demoSigned.signature, body: demoBody, createdAt: demoIssuedAt } });

  await prisma.auditLog.createMany({ data: [
    { actorId: student.id, actorName: "Ayesha Khan", action: "SUBMIT", entity: "Application", entityId: demoCertApp.id, detail: "Character certificate application submitted — awaiting Batch Advisor / Department Faculty review", createdAt: ago(5, 6) },
    { actorId: faculty.id, actorName: "Dr. Bilal Ahmed", action: "APPROVE", entity: "Application", entityId: demoCertApp.id, detail: "Batch Advisor / Department Faculty review: approved Character certificate application", createdAt: ago(3, 8) },
    { actorId: admin.id, actorName: "Admin Office", action: "APPROVE", entity: "Application", entityId: demoCertApp.id, detail: "Department Admin / Registrar final approval: approved Character certificate application", createdAt: demoIssuedAt },
    { actorId: s3.id, actorName: "Fatima Zahra", action: "SUBMIT", entity: "Application", entityId: feeApp.id, detail: "Fee installment application submitted — awaiting Batch Advisor / Department Faculty review", createdAt: ago(4, 5) },
    { actorId: s3.id, actorName: "Fatima Zahra", action: "SUBMIT", entity: "Application", entityId: clearApp.id, detail: "Clearance certificate application submitted — Library, Hostel and Accounts officers decide their own parts in parallel from their records", createdAt: ago(3, 4) },
    { actorId: libraryOfficer.id, actorName: "Ms. Amina Tariq", action: "CLEARANCE_RETURN", entity: "Application", entityId: clearApp.id, detail: "Library officer returned the Library part of clearance application for Fatima Zahra (FA24-BSE-021): book still issued and fine unpaid", createdAt: ago(1, 6) },
  ]});
  // Referenced so the seeded officer accounts are visibly part of the demo.
  void hostelOfficer; void accountsOfficer;
  console.log("Seed complete: users=13 (incl. Library/Hostel/Accounts officers + counsellor) kb=26 (14 sample policies + 12 help) notices=6 timetable=15 attendance=18 marks=18 supportActions=1 supportCases=4 (3 open, 1 closed) fees=3 libraryRecords=4 hostelRecords=3 applications=7 clearanceSteps=3 bookings=2 workloadWeeks=12 documents=1 (demo certificate CMP-DEMO26)");
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(async () => { await prisma.$disconnect(); });
