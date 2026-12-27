// Server-only demo-mode control (Stage 1 hardening).
//
// DEMO_MODE unset or "true" (the default) keeps today's public-demo
// behaviour exactly: the login page shows the demonstration accounts
// box with the shared demo password. DEMO_MODE="false" hides that box
// and every demo credential hint: the account list and password below
// are only ever sent to the browser when demo mode is on, so with it
// off they appear in no page, API response, HTML comment or JS bundle
// payload for the login page.
//
// This module must only be imported from server components / route
// handlers. Never import it from a client component: that would ship
// the demo credentials in the client bundle regardless of DEMO_MODE.
export function isDemoMode(): boolean {
  return (process.env.DEMO_MODE ?? "").trim().toLowerCase() !== "false";
}

export interface DemoAccount {
  role: string;
  identifier: string;
  name: string;
}

/** Demonstration accounts shown on the login page in demo mode only. */
export const DEMO_ACCOUNTS: DemoAccount[] = [
  { role: "STUDENT", identifier: "SP25-BCS-004", name: "Ayesha Khan · Computer Science" },
  { role: "FACULTY", identifier: "faculty@campusos.demo", name: "Dr. Bilal Ahmed · Computer Science" },
  { role: "OFFICER", identifier: "library@campusos.demo", name: "Library Officer · clearance queue" },
  { role: "COUNSELLOR", identifier: "counsellor@campusos.demo", name: "Ms. Fatima Noor · Student Support" },
  { role: "ADMIN", identifier: "admin@campusos.demo", name: "Admin Office" },
  { role: "OFFICER", identifier: "hostel@campusos.demo", name: "Mr. Imran Sheikh · Hostel" },
  { role: "OFFICER", identifier: "accounts@campusos.demo", name: "Ms. Nadia Aslam · Accounts (records fee payments)" },
];

/** Shared demonstration password, shown only in demo mode. */
export const DEMO_PASSWORD = "demo1234";

/** Identifier placeholders: demo-flavoured only in demo mode. */
export function loginPlaceholders(): { student: string; staff: string } {
  return isDemoMode()
    ? { student: "e.g. SP25-BCS-004", staff: "name@campusos.demo" }
    : { student: "e.g. SP25-BCS-001", staff: "name@university.edu" };
}
