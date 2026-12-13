import "./globals.css";
import { Inter, Source_Serif_4, Noto_Nastaliq_Urdu } from "next/font/google";

// Efficient self-hosted fonts (next/font, display: swap): Inter for
// body text, Source Serif 4 for headings/certificates, Noto Nastaliq
// Urdu for Urdu text.
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });
const serif = Source_Serif_4({ subsets: ["latin"], variable: "--font-serif", display: "swap" });
const urdu = Noto_Nastaliq_Urdu({ subsets: ["arabic"], variable: "--font-urdu", display: "swap", weight: ["400", "700"] });
const FONT_VARS = `${inter.variable} ${serif.variable} ${urdu.variable}`;
import { getSessionUser } from "@/lib/auth";
import Shell from "./components/Shell";
import { BRANDING, UNIVERSITY_CAMPUS } from "@/lib/branding.mjs";

import type { Metadata, Viewport } from "next";

const DESCRIPTION =
  `CAMPUSOS — the Smart Campus Portal of ${UNIVERSITY_CAMPUS}. Paperless student requests and approvals, verifiable certificates, notices, timetable and room booking, and a campus AI assistant answering from sample policies.`;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000"),
  title: {
    default: `CAMPUSOS — ${UNIVERSITY_CAMPUS}`,
    template: "%s | CAMPUSOS",
  },
  description: DESCRIPTION,
  applicationName: "CAMPUSOS",
  keywords: ["CAMPUSOS", BRANDING.universityName, BRANDING.campusName, "smart campus portal", "paperless university"],
  authors: [{ name: `${BRANDING.universityName} — ${BRANDING.campusName}` }],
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
    title: `CAMPUSOS — ${UNIVERSITY_CAMPUS}`,
    description: DESCRIPTION,
images: [{ url: BRANDING.logoPath, alt: BRANDING.logoAlt }],
  },
  twitter: {
    card: "summary",
    title: `CAMPUSOS — ${UNIVERSITY_CAMPUS}`,
    description: DESCRIPTION,
    images: [BRANDING.logoPath],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: BRANDING.colors.themeColor },
    { media: "(prefers-color-scheme: dark)", color: BRANDING.colors.darkBackground },
  ],
};

// Role navigation — exactly the v2 RBAC matrix. The server enforces the
// same rules on every page and API route; hiding a link is never the
// only protection.
const NAV: Record<string, [string, string][]> = {
  STUDENT: [
    ["/dashboard", "Dashboard"],
    ["/applications", "My Requests"],
    ["/track", "Track My Requests"],
    ["/support", "Your Support"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
    ["/timetable", "Timetable"],
  ],
  FACULTY: [
    ["/dashboard", "Dashboard"],
    ["/applications", "Review Queue"],
    ["/support", "Student Support"],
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
  COUNSELLOR: [
    ["/dashboard", "Dashboard"],
    ["/support", "Student Support"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
  ],
  ADMIN: [
    ["/dashboard", "Dashboard"],
    ["/applications", "Applications"],
    ["/assistant", "AI Assistant"],
    ["/notices", "Notices"],
    ["/timetable", "Timetable & Booking"],
    ["/support", "Student Support"],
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
      <html lang="en" suppressHydrationWarning className={FONT_VARS}>
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  const nav = NAV[user.role] || NAV.STUDENT;
  return (
    <html lang="en" suppressHydrationWarning className={FONT_VARS}>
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
