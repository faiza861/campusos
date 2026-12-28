// Role menus and assistant suggestions — single source of truth.
// Menus are exactly what each role needs for its job; the server
// enforces the same permissions on every page and API route.
export const NAV = {
  STUDENT: [
    ["/dashboard", "Home"],
    ["/applications", "My Requests"],
    ["/assistant", "Assistant"],
    ["/notices", "Notices & Timetable"],
  ],
  FACULTY: [
    ["/dashboard", "Home"],
    ["/applications", "Review Queue"],
    ["/support", "Student Support"],
    ["/timetable?tab=booking", "Room Booking"],
    ["/assistant", "Assistant"],
  ],
  LIBRARY_OFFICER: [
    ["/clearance", "Clearance Queue"],
    ["/assistant", "Assistant"],
  ],
  HOSTEL_OFFICER: [
    ["/clearance", "Clearance Queue"],
    ["/assistant", "Assistant"],
  ],
  ACCOUNTS_OFFICER: [
    ["/clearance", "Clearance Queue"],
    ["/assistant", "Assistant"],
  ],
  COUNSELLOR: [
    ["/support", "My Cases"],
    ["/assistant", "Assistant"],
  ],
  ADMIN: [
    ["/analytics", "Home & Analytics"],
    ["/applications", "Applications"],
    ["/timetable?tab=booking", "Bookings"],
    ["/audit", "Audit Log"],
    ["/assistant", "Assistant"],
  ],
};

export const HOME_FOR_ROLE = {
  STUDENT: "/dashboard",
  FACULTY: "/dashboard",
  LIBRARY_OFFICER: "/clearance",
  HOSTEL_OFFICER: "/clearance",
  ACCOUNTS_OFFICER: "/clearance",
  COUNSELLOR: "/support",
  ADMIN: "/analytics",
};

// Suggested assistant questions per role. Staff never see student
// questions; each list only asks about data that role may see.
export const ASSISTANT_SUGGESTIONS = {
  STUDENT: [
    "When will I get my certificate?",
    "Who is my counsellor?",
    "What is my attendance?",
    "How much fee do I still have to pay?",
    "Mujhe character certificate kaise milega?",
    "کردار سرٹیفکیٹ کیسے ملے گا؟",
    "What about room booking?",
  ],
  FACULTY: [
    "Which students in my department need support, and why?",
    "How many applications are waiting for my review?",
    "How does the clearance process work?",
    "How do I book a lab?",
    "What are the faculty policies?",
    "What about my bookings?",
  ],
  LIBRARY_OFFICER: [
    "How many clearance parts are waiting in my queue?",
    "How does library clearance work?",
    "What happens after I return a clearance part?",
    "What are the library officer policies?",
  ],
  HOSTEL_OFFICER: [
    "How many clearance parts are waiting in my queue?",
    "How does hostel clearance work?",
    "What happens after I return a clearance part?",
    "What are the hostel officer policies?",
  ],
  ACCOUNTS_OFFICER: [
    "How many clearance parts are waiting in my queue?",
    "How many students have overdue fees?",
    "How do fee installments work?",
    "What are the accounts officer policies?",
  ],
  COUNSELLOR: [
    "Which cases are assigned to me?",
    "When is my next follow-up due?",
    "How do support cases work?",
    "What are the counsellor policies?",
  ],
  ADMIN: [
    "How many applications are waiting for final approval?",
    "Where is the biggest bottleneck?",
    "How many students need support?",
    "How many fees are overdue?",
    "What are the admin policies?",
    "What about bookings?",
  ],
};
