// English / Urdu interface strings for the student-facing screens
// (login, student home, new request, request tracking, menu).
// Simple everyday Urdu; no i18n library. Official certificates and
// letters stay in English. tr(lang, "English") returns the Urdu
// string when lang is "ur" and a translation exists, else English —
// so untranslated screens keep working unchanged.
export const LANG_COOKIE = "campusos-lang";
export const LANGS = ["en", "ur"];
export const isUrdu = (lang) => lang === "ur";

const UR = {
  // Menu / shell
  Home: "ہوم",
  "My Requests": "میری درخواستیں",
  Assistant: "معاون",
  "AI Assistant": "اے آئی معاون",
  "Ask in English, Roman Urdu or Urdu. Answers come only from sample policies or data your role may see, with the source shown.":
    "انگریزی، رومن اردو یا اردو میں پوچھیں۔ جواب صرف نمونہ پالیسیوں یا اس ڈیٹا سے آتا ہے جو آپ کا کردار دیکھ سکتا ہے، اور ماخذ بھی دکھایا جاتا ہے۔",
  "Notices & Timetable": "نوٹس اور ٹائم ٹیبل",
  "Review Queue": "جائزے کی قطار",
  "Student Support": "طلبہ کی مدد",
  "Room Booking": "کمرے کی بکنگ",
  "Clearance Queue": "کلیئرنس کی قطار",
  "My Cases": "میرے کیس",
  "Home & Analytics": "ہوم اور تجزیہ",
  Applications: "درخواستیں",
  Bookings: "بکنگ",
  "Audit Log": "آڈٹ لاگ",
  "Log out": "لاگ آؤٹ",
  Dashboard: "ڈیش بورڈ",
  Student: "طالب علم",
  Faculty: "استاد",
  Officer: "افسر",
  Counsellor: "مشیر",
  Admin: "ایڈمن",
  "Library Officer": "لائبریری افسر",
  "Hostel Officer": "ہاسٹل افسر",
  "Accounts Officer": "اکاؤنٹس افسر",
  Library: "لائبریری",
  Hostel: "ہاسٹل",
  Accounts: "اکاؤنٹس",
  "Smart Campus Portal": "اسمارٹ کیمپس پورٹل",
  // Login
  "Your campus, without the queues": "آپ کا کیمپس، بغیر قطاروں کے",
  "Paperless requests": "بغیر کاغذ کے درخواستیں",
  "Apply for certificates and clearance online, and track every step.":
    "سرٹیفکیٹ اور کلیئرنس کے لیے آن لائن درخواست دیں اور ہر مرحلہ دیکھیں۔",
  "Verifiable documents": "تصدیق کے قابل دستاویزات",
  "Approved documents carry a code anyone can check, without signing in.":
    "منظور شدہ دستاویز پر کوڈ ہوتا ہے جسے کوئی بھی بغیر لاگ اِن کے جانچ سکتا ہے۔",
  "Answers in your language": "آپ کی زبان میں جواب",
  "The campus assistant answers from sample policies in English, Roman Urdu and Urdu.":
    "کیمپس معاون نمونہ پالیسیوں سے انگریزی، رومن اردو اور اردو میں جواب دیتا ہے۔",
  "Sign in to CampusOS": "کیمپس او ایس میں لاگ اِن کریں",
  "Students sign in with their unique registration number and password.":
    "طلبہ اپنے رجسٹریشن نمبر اور پاس ورڈ سے لاگ اِن کریں۔",
  "Use the campus email and password issued by the university.":
    "یونیورسٹی کی دی گئی کیمپس ای میل اور پاس ورڈ استعمال کریں۔",
  "Registration No.": "رجسٹریشن نمبر",
  Email: "ای میل",
  Password: "پاس ورڈ",
  "Enter your password": "اپنا پاس ورڈ لکھیں",
  Show: "دکھائیں",
  Hide: "چھپائیں",
  "Sign in": "لاگ اِن کریں",
  "Signing in…": "لاگ اِن ہو رہا ہے…",
  "Your registration number is printed on your university ID card.":
    "آپ کا رجسٹریشن نمبر آپ کے یونیورسٹی کارڈ پر لکھا ہے۔",
  "Enter your registration number.": "اپنا رجسٹریشن نمبر لکھیں۔",
  "Enter your campus email.": "اپنی کیمپس ای میل لکھیں۔",
  "Enter your password.": "اپنا پاس ورڈ لکھیں۔",
  "Invalid registration number or password. Please check your details and try again.":
    "رجسٹریشن نمبر یا پاس ورڈ غلط ہے۔ براہ کرم دوبارہ جانچ کر کوشش کریں۔",
  "Invalid email or password. Please check your details and try again.":
    "ای میل یا پاس ورڈ غلط ہے۔ براہ کرم دوبارہ جانچ کر کوشش کریں۔",
  "Could not reach the server. Please try again.": "سرور سے رابطہ نہیں ہو سکا۔ دوبارہ کوشش کریں۔",
  "Demonstration accounts": "نمونہ اکاؤنٹس",
  "Tap an account to fill it, then enter the password:": "اکاؤنٹ چنیں، پھر پاس ورڈ لکھیں:",
  Selected: "منتخب",
  "your own account": "آپ کا اپنا اکاؤنٹ",
  "Employers and third parties can": "آجر اور دیگر لوگ",
  "verify a certificate": "سرٹیفکیٹ کی تصدیق",
  "without signing in.": "بغیر لاگ اِن کے کر سکتے ہیں۔",
  "Student dashboard": "طالب علم کا ڈیش بورڈ",
  "What you should do, first": "سب سے پہلے آپ کو کیا کرنا ہے",
  "Attendance by course": "کورس کے حساب سے حاضری",
  "Marks so far": "اب تک کے نمبر",
  "Request progress": "درخواست کی پیش رفت",
  "New request": "نئی درخواست",
  "Track my requests": "میری درخواستیں دیکھیں",
  "Ask the assistant": "معاون سے پوچھیں",
  "A preview of the student dashboard.": "طالب علم کے ڈیش بورڈ کی جھلک۔",
  // Student home
  Welcome: "خوش آمدید",
  "Here is what needs your attention first.": "یہ وہ کام ہیں جن پر سب سے پہلے توجہ چاہیے۔",
  "My progress": "میری پیش رفت",
  "My support": "میری مدد",
  Timetable: "ٹائم ٹیبل",
  "What needs your action": "آپ کو کیا کرنا ہے",
  "See my requests": "میری درخواستیں دیکھیں",
  "Nothing needs your action right now. Your attendance, requests and fees are in good order.":
    "ابھی آپ کو کچھ کرنے کی ضرورت نہیں۔ آپ کی حاضری، درخواستیں اور فیس ٹھیک ہیں۔",
  "Your key numbers": "آپ کے اہم اعداد",
  "Awaiting a decision": "فیصلے کا انتظار",
  Approved: "منظور",
  Rejected: "نامنظور",
  "Attendance (overall average)": "حاضری (مجموعی اوسط)",
  "Course-wise attendance": "کورس کے حساب سے حاضری",
  "(sample data)": "(نمونہ ڈیٹا)",
  "Overall average": "مجموعی اوسط",
  "You need at least 80% in every lecture and lab component to earn credit and sit the Terminal exam.":
    "کریڈٹ لینے اور ٹرمینل امتحان دینے کے لیے ہر لیکچر اور لیب میں کم از کم 80 فیصد حاضری چاہیے۔",
  Lecture: "لیکچر",
  Lab: "لیب",
  "BELOW 80%": "80 فیصد سے کم",
  "No attendance records yet": "ابھی حاضری کا ریکارڈ نہیں",
  "Your course-wise attendance will appear here once classes are recorded.":
    "جب کلاسوں کی حاضری درج ہوگی تو یہاں نظر آئے گی۔",
  "No requests yet": "ابھی کوئی درخواست نہیں",
  "You have not submitted any requests. Use New request above to apply for a certificate, clearance, fee installments and more.":
    "آپ نے ابھی کوئی درخواست نہیں دی۔ اوپر ”نئی درخواست“ سے سرٹیفکیٹ، کلیئرنس یا فیس کی قسطوں کے لیے درخواست دیں۔",
  "Fee status": "فیس کی صورت حال",
  Paid: "ادا شدہ",
  of: "میں سے",
  Status: "حالت",
  Due: "آخری تاریخ",
  "Latest notices": "تازہ نوٹس",
  "No notices yet": "ابھی کوئی نوٹس نہیں",
  "When the Admin Office publishes a notice, it will appear here. You can also check the Notices page.":
    "جب ایڈمن آفس نوٹس لگائے گا تو یہاں نظر آئے گا۔ نوٹس والا صفحہ بھی دیکھ سکتے ہیں۔",
  "Attendance warning": "حاضری کی تنبیہ",
  "Decision deadline": "فیصلے کی آخری تاریخ",
  "Next decision deadline": "اگلے فیصلے کی آخری تاریخ",
  application: "درخواست",
  // New request
  "Start a new request, follow its progress, or see your support — all in one place.":
    "نئی درخواست شروع کریں، اس کی پیش رفت دیکھیں، یا اپنی مدد دیکھیں — سب ایک ہی جگہ۔",
  "Smart Request — describe it in one sentence": "اسمارٹ درخواست — ایک جملے میں بتائیں",
  "Fill form with AI": "اے آئی سے فارم بھریں",
  "Filling…": "بھرا جا رہا ہے…",
  "English, Urdu or Roman Urdu. AI only fills the form — it never submits or approves anything. You review and submit.":
    "انگریزی، اردو یا رومن اردو۔ اے آئی صرف فارم بھرتا ہے — درخواست جمع یا منظور نہیں کرتا۔ آپ جانچ کر خود جمع کریں۔",
  "Application type": "درخواست کی قسم",
  "Approval chain": "منظوری کا سلسلہ",
  "You submit": "آپ جمع کرتے ہیں",
  "Decision deadline: {days} working days.": "فیصلے کی آخری تاریخ: {days} کاروباری دن۔",
  "Character certificate": "کردار سرٹیفکیٹ",
  "Medical leave / condonation": "طبی چھٹی / حاضری کی معافی",
  "Medical leave / short-attendance condonation": "طبی چھٹی / کم حاضری کی معافی",
  "Semester freeze": "سمسٹر فریز",
  "Semester withdrawal": "سمسٹر سے دستبرداری",
  "Fee installment": "فیس کی قسطیں",
  "Fee installment / concession": "فیس کی قسطیں / رعایت",
  "Clearance certificate": "کلیئرنس سرٹیفکیٹ",
  "Bonafide / transcript": "بونافائیڈ / ٹرانسکرپٹ",
  "Bonafide / transcript request": "بونافائیڈ / ٹرانسکرپٹ کی درخواست",
  "Purpose of the certificate": "سرٹیفکیٹ کا مقصد",
  Purpose: "مقصد",
  "Copies requested (1–5)": "کتنی نقلیں چاہئیں (1 تا 5)",
  "Required-information verification (checked from your record)":
    "ضروری معلومات کی جانچ (آپ کے ریکارڈ سے)",
  "Medical break starts": "طبی چھٹی شروع",
  "Medical break ends": "طبی چھٹی ختم",
  "Medical reason": "طبی وجہ",
  "Medical certificate reference": "طبی سرٹیفکیٹ کا حوالہ",
  "Course(s) affected (optional)": "متاثرہ کورس (اختیاری)",
  "A short absence of a day or two needs no application — attendance simply drops. Bring the original medical certificate to the department office.":
    "ایک دو دن کی غیر حاضری کے لیے درخواست نہیں چاہیے — صرف حاضری کم ہوتی ہے۔ اصل طبی سرٹیفکیٹ شعبے کے دفتر لے جائیں۔",
  "Reason for freezing": "فریز کی وجہ",
  "Semester to freeze": "کون سا سمسٹر فریز کرنا ہے",
  "Intended return (optional)": "واپسی کا ارادہ (اختیاری)",
  "I am applying before the commencement of the semester I want to freeze.":
    "میں اس سمسٹر کے شروع ہونے سے پہلے درخواست دے رہا/رہی ہوں جسے فریز کرنا ہے۔",
  "I understand dues already paid will be rolled over to my returning semester, not refunded.":
    "میں سمجھتا/سمجھتی ہوں کہ ادا شدہ فیس واپسی والے سمسٹر میں منتقل ہوگی، واپس نہیں ملے گی۔",
  "Reason for withdrawal": "دستبرداری کی وجہ",
  "I am applying before the Mid examinations (the last date for withdrawal).":
    "میں مڈ امتحانات سے پہلے درخواست دے رہا/رہی ہوں (دستبرداری کی آخری تاریخ)۔",
  "I understand the WD transcript grade and that the fee will not be rolled over or refunded.":
    "میں سمجھتا/سمجھتی ہوں کہ ٹرانسکرپٹ پر WD آئے گا اور فیس منتقل یا واپس نہیں ہوگی۔",
  "Amount to spread (PKR)": "قسطوں میں بانٹنی رقم (روپے)",
  "Installments requested (2–4)": "کتنی قسطیں چاہئیں (2 تا 4)",
  Reason: "وجہ",
  "Proposed first payment date (optional)": "پہلی قسط کی مجوزہ تاریخ (اختیاری)",
  "Decided from office records — nothing to self-declare":
    "فیصلہ دفتر کے ریکارڈ سے ہوگا — خود کچھ بتانے کی ضرورت نہیں",
  "There are no library/hostel/accounts checkboxes. Each officer checks their own records and approves or returns only their part; the Registrar then gives final approval.":
    "لائبریری، ہاسٹل یا اکاؤنٹس کے خانے نہیں ہیں۔ ہر افسر اپنا ریکارڈ دیکھ کر صرف اپنے حصے کی منظوری دیتا یا واپس کرتا ہے؛ پھر رجسٹرار آخری منظوری دیتا ہے۔",
  "Library record": "لائبریری ریکارڈ",
  "Hostel record": "ہاسٹل ریکارڈ",
  "Accounts record": "اکاؤنٹس ریکارڈ",
  "Document requested": "کون سی دستاویز چاہیے",
  "Bonafide certificate (proof of enrolment)": "بونافائیڈ سرٹیفکیٹ (داخلے کا ثبوت)",
  "Official transcript": "سرکاری ٹرانسکرپٹ",
  Both: "دونوں",
  "This field is required.": "یہ خانہ بھرنا ضروری ہے۔",
  "Please tick this declaration yourself to continue.": "آگے بڑھنے کے لیے یہ اعلان خود منتخب کریں۔",
  "Please complete the highlighted required fields — your entries are kept.":
    "براہ کرم نشان زدہ ضروری خانے بھریں — آپ کی لکھی معلومات محفوظ ہیں۔",
  "Submitting…": "جمع ہو رہا ہے…",
  "Submission failed. Please try again.": "درخواست جمع نہیں ہو سکی۔ دوبارہ کوشش کریں۔",
  // Tracking / status words
  "Track My Requests: the stage, who it is waiting with, and your next step for every request.":
    "میری درخواستوں کی پیش رفت: ہر درخواست کا مرحلہ، کس کے پاس ہے، اور آپ کا اگلا قدم۔",
  "You have not submitted any requests yet.": "آپ نے ابھی کوئی درخواست نہیں دی۔",
  "When you submit one, it will appear here with its stage and who it is waiting with.":
    "جب آپ درخواست دیں گے تو وہ یہاں اپنے مرحلے اور ذمہ دار کے ساتھ نظر آئے گی۔",
  "Start a new request under My Requests": "”میری درخواستیں“ میں نئی درخواست شروع کریں",
  Submitted: "جمع شدہ",
  "decision deadline": "فیصلے کی آخری تاریخ",
  "Current stage": "موجودہ مرحلہ",
  "Waiting with": "کس کے پاس ہے",
  "Next step": "اگلا قدم",
  "Current step": "موجودہ مرحلہ",
  Progress: "پیش رفت",
  Completed: "مکمل",
  Waiting: "انتظار میں",
  "Returned for changes": "تبدیلی کے لیے واپس",
  Blocked: "رکا ہوا",
  Download: "ڈاؤن لوڈ کریں",
  "view/print the document; anyone can verify it on the": "دستاویز دیکھیں/چھاپیں؛ کوئی بھی اس کی تصدیق کر سکتا ہے",
  "public verification page": "عوامی تصدیق والے صفحے پر",
  "Where each request has reached": "ہر درخواست کہاں تک پہنچی",
  "This page refreshes every 15 seconds.": "یہ صفحہ ہر 15 سیکنڈ بعد تازہ ہوتا ہے۔",
  Stage: "مرحلہ",
  "Your requests": "آپ کی درخواستیں",
  "You have not submitted any requests yet. Use the form above to make your first request.":
    "آپ نے ابھی کوئی درخواست نہیں دی۔ اوپر والے فارم سے پہلی درخواست دیں۔",
  "A friendly invitation to get help early, your agreed plan, dates and contact person.":
    "جلد مدد لینے کی دعوت، آپ کا طے شدہ منصوبہ، تاریخیں اور رابطے کا شخص۔",
  // Status labels
  "Awaiting Batch Advisor / Department Faculty review": "بیچ ایڈوائزر / شعبے کے استاد کے جائزے کا انتظار",
  "Awaiting Department Admin / Registrar final approval": "شعبے کے ایڈمن / رجسٹرار کی آخری منظوری کا انتظار",
  "With Library, Hostel and Accounts officers": "لائبریری، ہاسٹل اور اکاؤنٹس افسران کے پاس",
  "Offices cleared — awaiting Registrar final approval": "دفاتر سے کلیئر — رجسٹرار کی آخری منظوری کا انتظار",
  // Track stages
  "Submitted by you": "آپ نے جمع کی",
  You: "آپ",
  "Step 1 — Batch Advisor / Department Faculty review": "مرحلہ 1 — بیچ ایڈوائزر / شعبے کے استاد کا جائزہ",
  "Step 2 — Department Admin / Registrar final approval": "مرحلہ 2 — شعبے کے ایڈمن / رجسٹرار کی آخری منظوری",
  "Department Admin / Registrar final approval": "شعبے کے ایڈمن / رجسٹرار کی آخری منظوری",
  "Step 1 of 2 — Batch Advisor / Department Faculty review": "مرحلہ 1 از 2 — بیچ ایڈوائزر / شعبے کے استاد کا جائزہ",
  "Step 2 of 2 — Department Admin / Registrar final approval": "مرحلہ 2 از 2 — شعبے کے ایڈمن / رجسٹرار کی آخری منظوری",
  "Clearance offices deciding (Library, Hostel, Accounts in parallel)":
    "کلیئرنس دفاتر فیصلہ کر رہے ہیں (لائبریری، ہاسٹل، اکاؤنٹس ساتھ ساتھ)",
  "All offices approved — Registrar final approval": "تمام دفاتر نے منظور کر لیا — رجسٹرار کی آخری منظوری",
  "Approved — completed": "منظور — مکمل",
  "Rejected — completed": "نامنظور — مکمل",
  "Nobody — final decision recorded": "کسی کے پاس نہیں — آخری فیصلہ درج ہے",
  "You — a part was returned for correction": "آپ کے پاس — ایک حصہ درستگی کے لیے واپس آیا ہے",
  "Library, Hostel and Accounts officers": "لائبریری، ہاسٹل اور اکاؤنٹس افسران",
  Pending: "زیر التوا",
  "Only after Library, Hostel and Accounts have all approved":
    "صرف تب جب لائبریری، ہاسٹل اور اکاؤنٹس سب منظور کر لیں",
  "All three offices approved": "تینوں دفاتر نے منظور کر لیا",
  "Download your document below; anyone can verify it with its code or QR.":
    "نیچے سے اپنی دستاویز ڈاؤن لوڈ کریں؛ کوئی بھی اس کے کوڈ یا QR سے تصدیق کر سکتا ہے۔",
  "Approved. Your document will appear here once generated.":
    "منظور ہو گئی۔ دستاویز بنتے ہی یہاں نظر آئے گی۔",
  "You may submit a new application, or contact the department office about the reason above.":
    "آپ نئی درخواست دے سکتے ہیں، یا اوپر دی گئی وجہ کے بارے میں شعبے کے دفتر سے رابطہ کریں۔",
  "No reason was recorded by the reviewer.": "جائزہ لینے والے نے کوئی وجہ درج نہیں کی۔",
  "Wait for the remaining offices to decide; then the Registrar gives final approval.":
    "باقی دفاتر کے فیصلے کا انتظار کریں؛ پھر رجسٹرار آخری منظوری دے گا۔",
  "What you should do": "آپ کو کیا کرنا چاہیے",
  "Attendance and marks by course": "کورس کے حساب سے حاضری اور نمبر",
  "Who to contact": "کس سے رابطہ کریں",
  "Pending requests and fees": "زیر التوا درخواستیں اور فیس",
  "Support recorded for you": "آپ کے لیے درج مدد",
  "Request alerts": "درخواست کی اطلاعات",
  "Older alerts": "پرانی اطلاعات",
  "Approved:": "منظور:",
  "Returned:": "واپس:",
  "Search requests": "درخواستیں تلاش کریں",
  "All statuses": "تمام حالتیں",
  Clear: "صاف کریں",
  Type: "قسم",
  "Submitted on": "جمع کی تاریخ",
  Action: "عمل",
  Delete: "حذف کریں",
  View: "دیکھیں",
  "Filter by status": "حالت کے حساب سے چھانٹیں",
  "Nothing here yet": "یہاں ابھی کچھ نہیں",
  "No requests match your search": "آپ کی تلاش سے کوئی درخواست نہیں ملی",
  "Clear search and filter": "تلاش اور فلٹر صاف کریں",
  Open: "کھولیں",
  "View / download document": "دستاویز دیکھیں / ڈاؤن لوڈ کریں",
  "Certificate of conduct and enrolment, issued as a digitally verifiable document (QR code + verification code + HMAC-SHA256 signature).":
    "کردار اور داخلے کا سرٹیفکیٹ، ڈیجیٹل تصدیق کے قابل دستاویز کے طور پر جاری ہوتا ہے (QR کوڈ + تصدیقی کوڈ)۔",
  "Your enrolment, dues and discipline record are checked from the demo records before approval (see the checklist below).":
    "منظوری سے پہلے آپ کا داخلہ، واجبات اور نظم و ضبط کا ریکارڈ جانچا جاتا ہے (نیچے فہرست دیکھیں)۔",
  "State the purpose (e.g. job application, scholarship, visa) — it is recorded on the application.":
    "مقصد لکھیں (مثلاً نوکری، وظیفہ، ویزا) — یہ درخواست میں درج ہوگا۔",
  "Processing takes up to 3 working days after final approval.":
    "آخری منظوری کے بعد کارروائی میں 3 کاروباری دن تک لگ سکتے ہیں۔",
  "Batch Advisor / Department Faculty review": "بیچ ایڈوائزر / شعبے کے استاد کا جائزہ",
  "Department Admin / Registrar final approval": "شعبے کے ایڈمن / رجسٹرار کی آخری منظوری",
  "Library, Hostel and Accounts officers (parallel)": "لائبریری، ہاسٹل اور اکاؤنٹس افسران (ساتھ ساتھ)",
  "Simulated sample data. Application counts are demo records; the forecast is fitted to simulated history.":
    "نمونہ ڈیٹا ہے۔ درخواستوں کی تعداد ڈیمو ریکارڈز ہیں؛ پیش گوئی نمونہ تاریخ پر مبنی ہے۔",
  officer: "افسر",
  "office part": "دفتر کا حصہ",
};

export function tr(lang, english, vars) {
  let s = isUrdu(lang) && UR[english] ? UR[english] : english;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, String(v));
  return s;
}

export const STATUS_UR = {
  SUBMITTED: UR["Awaiting Batch Advisor / Department Faculty review"],
  FACULTY_APPROVED: UR["Awaiting Department Admin / Registrar final approval"],
  CLEARANCE_PENDING: UR["With Library, Hostel and Accounts officers"],
  CLEARANCE_OFFICES_APPROVED: UR["Offices cleared — awaiting Registrar final approval"],
  APPROVED: UR.Approved,
  REJECTED: UR.Rejected,
};

export const TYPE_UR = {
  CHARACTER_CERTIFICATE: UR["Character certificate"],
  MEDICAL_LEAVE_CONDONATION: UR["Medical leave / condonation"],
  SEMESTER_FREEZE: UR["Semester freeze"],
  SEMESTER_WITHDRAWAL: UR["Semester withdrawal"],
  FEE_INSTALLMENT: UR["Fee installment"],
  CLEARANCE_CERTIFICATE: UR["Clearance certificate"],
  BONAFIDE_TRANSCRIPT: UR["Bonafide / transcript"],
};
