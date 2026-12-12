import "./globals.css";
import { getSessionUser } from "@/lib/auth";
import Shell from "./components/Shell";

import type { Metadata, Viewport } from "next";

const DESCRIPTION =
  "CAMPUSOS — the Smart Campus Portal of COMSATS University Islamabad, Sahiwal Campus. Paperless student requests and approvals, verifiable certificates, notices, timetable and room booking, and a campus AI assistant answering from sample policies.";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"),
  title: {
    default: "CAMPUSOS — COMSATS University Islamabad, Sahiwal Campus",
    template: "%s | CAMPUSOS",
  },
  description: DESCRIPTION,
  applicationName: "CAMPUSOS",
  keywords: ["CAMPUSOS", "COMSATS University Islamabad", "Sahiwal Campus", "smart campus portal", "paperless university"],
  authors: [{ name: "COMSATS University Islamabad — Sahiwal Campus" }],
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { url: "/icon-32.png", type: "image/png", sizes: "32x32" },
    ],
    apple: [{ url: "/apple-icon.png", type: "image/png", sizes: "180x180" }],
    shortcut: ["/favicon.ico"],
  },
  openGraph: {
    type: "website",
    siteName: "CAMPUSOS",
    title: "CAMPUSOS — COMSATS University Islamabad, Sahiwal Campus",
    description: DESCRIPTION,
    images: [
      { url: "/sahiwal-campus.png", alt: "COMSATS University Islamabad, Sahiwal Campus" },
      { url: "/comsats-logo.png", alt: "COMSATS University Islamabad logo" },
    ],
  },
  twitter: {
    card: "summary",
    title: "CAMPUSOS — COMSATS University Islamabad, Sahiwal Campus",
    description: DESCRIPTION,
    images: ["/comsats-logo.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#0b1035" },
    { media: "(prefers-color-scheme: dark)", color: "#070b24" },
  ],
};

// Role navigation — exactly the v2 RBAC matrix. The server enforces the
// same rules on every page and API route; hiding a link is never the
// only protection.
const NAV: Record<string, [string, string][]> = {
  STUDENT: [
    ["/dashboard", "Dashboard"],
    ["/applications", "My Requests"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
    ["/timetable", "Timetable"],
  ],
  FACULTY: [
    ["/dashboard", "Dashboard"],
    ["/applications", "Review Queue"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
    ["/timetable", "Timetable & Booking"],
  ],
  LIBRARY_OFFICER: [
    ["/dashboard", "Dashboard"],
    ["/clearance", "Library Clearance Queue"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
  ],
  HOSTEL_OFFICER: [
    ["/dashboard", "Dashboard"],
    ["/clearance", "Hostel Clearance Queue"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
  ],
  ACCOUNTS_OFFICER: [
    ["/dashboard", "Dashboard"],
    ["/clearance", "Accounts Clearance & Fees"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
  ],
  ADMIN: [
    ["/dashboard", "Dashboard"],
    ["/applications", "Applications"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
    ["/timetable", "Timetable & Booking"],
    ["/analytics", "Analytics"],
    ["/audit", "Audit Log"],
    ["/verify", "Verify Certificate"],
  ],
};

// Runs before first paint: saved theme (localStorage, then cookie) wins,
// otherwise the operating system's prefers-color-scheme. No flash.
const THEME_INIT = `(function(){try{var t=localStorage.getItem("campusos-theme");if(t!=="dark"&&t!=="light"){var m=document.cookie.match(/(?:^|; )campusos-theme=(dark|light)/);t=m?m[1]:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");}if(t==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  // Logged-out pages (sign-in, public certificate verification) provide
  // their own full-screen framing; the theme script still applies.
  if (!user) {
    return (
      <html lang="en" suppressHydrationWarning>
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  const nav = NAV[user.role] || NAV.STUDENT;
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <Shell
          user={{
            name: user.name,
            department: user.department,
            studentId: user.studentId,
            role: user.role,
          }}
          nav={nav}
        >
          {children}
        </Shell>
      </body>
    </html>
  );
}
