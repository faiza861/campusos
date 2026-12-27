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
import { getLang } from "@/lib/lang";
import Shell from "./components/Shell";
import { BRANDING, UNIVERSITY_CAMPUS } from "@/lib/branding.mjs";
// @ts-ignore plain JS module
import { NAV } from "@/lib/navigation.mjs";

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

// Role navigation comes from lib/navigation.mjs (exact menus per role).
// The server enforces the same rules on every page and API route;
// hiding a link is never the only protection.

// Runs before first paint: saved theme (localStorage, then cookie) wins,
// otherwise the operating system's prefers-color-scheme. No flash.
const THEME_INIT = `(function(){try{var t=localStorage.getItem("campusos-theme");if(t!=="dark"&&t!=="light"){var m=document.cookie.match(/(?:^|; )campusos-theme=(dark|light)/);t=m?m[1]:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");}if(t==="dark"){document.documentElement.classList.add("dark");}}catch(e){}})();`;

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  const lang = await getLang();
  const dir = lang === "ur" ? "rtl" : "ltr";
  // Logged-out pages (sign-in, public certificate verification) provide
  // their own full-screen framing; the theme script still applies.
  if (!user) {
    return (
      <html lang={lang} dir={dir} suppressHydrationWarning className={FONT_VARS}>
        <head>
          <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
        </head>
        <body>{children}</body>
      </html>
    );
  }
  const nav = (NAV as unknown as Record<string, [string, string][]>)[user.role] || NAV.STUDENT;
  return (
    <html lang={lang} dir={dir} suppressHydrationWarning className={FONT_VARS}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>
        <Shell
          lang={lang}
          user={{
            id: user.id,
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
