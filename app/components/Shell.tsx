"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Wordmark, ROLE_LABEL } from "../ui";
import ThemeToggle from "./ThemeToggle";
import LangToggle from "./LangToggle";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import Toaster from "./Toast";
import { BRANDING, UNIVERSITY_CAMPUS } from "@/lib/branding.mjs";
// @ts-ignore plain JS module
import { HOME_FOR_ROLE } from "@/lib/navigation.mjs";

export type ShellUser = {
  id?: number;
  name: string;
  department: string;
  studentId: string | null;
  role: string;
};

// Inline SVG nav icons (stroke style, no emoji) keyed by route.
const ICON_PATHS: Record<string, React.ReactNode> = {
  "/dashboard": (<><rect x="3" y="3" width="7" height="9" rx="1.5" /><rect x="14" y="3" width="7" height="5" rx="1.5" /><rect x="14" y="12" width="7" height="9" rx="1.5" /><rect x="3" y="16" width="7" height="5" rx="1.5" /></>),
  "/applications": (<><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" /><path d="M14 3v5h5" /><path d="M9 13h6M9 17h4" /></>),
  "/track": (<><circle cx="5" cy="19" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="5" r="2"/><path d="M6.5 17.5 10.5 13.5M13.5 10.5l4-4"/></>),
  "/assistant": (<><path d="M12 3l1.8 4.6L18.5 9l-4.7 1.4L12 15l-1.8-4.6L5.5 9l4.7-1.4z" /><path d="M19 15l.9 2.1L22 18l-2.1.9L19 21l-.9-2.1L16 18l2.1-.9z" /></>),
  "/notices": (<><path d="M18 8a6 6 0 1 0-12 0c0 7-3 8-3 8h18s-3-1-3-8" /><path d="M10.3 21a2 2 0 0 0 3.4 0" /></>),
  "/timetable": (<><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M3 10h18M8 3v4M16 3v4" /></>),
  "/analytics": (<><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>),
  "/audit": (<><path d="M8 6h13M8 12h13M8 18h13" /><path d="M3.5 6h.01M3.5 12h.01M3.5 18h.01" /></>),
  "/clearance": (<><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></>),
  "/support": (<><path d="M12 21s-7-4.6-9.5-9C.9 8.9 2.6 5 6.2 5c2 0 3.4 1.1 4.3 2.4h3c.9-1.3 2.3-2.4 4.3-2.4 3.6 0 5.3 3.9 3.7 7C19 16.4 12 21 12 21z" transform="scale(0.92) translate(1 0)"/></>),
  "/verify": (<><path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" /><path d="M9 12l2 2 4-4" /></>),
};

function NavIcon({ href, active }: { href: string; active: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8"
      strokeLinecap="round" strokeLinejoin="round"
      className={"h-5 w-5 shrink-0 " + (active ? "text-peri-300" : "text-indigo-300/70")}>
      {ICON_PATHS[href] || <circle cx="12" cy="12" r="3" />}
    </svg>
  );
}

/**
 * Portal interior shell: deep-indigo sidebar (logo + role navigation)
 * and a top header (page context, user, theme toggle, log out) on desktop;
 * a top bar with a hamburger-driven drawer on mobile.
 */
export default function Shell({
  user,
  nav,
  lang = "en",
  children,
}: {
  user: ShellUser;
  nav: [string, string][];
  lang?: "en" | "ur";
  children: React.ReactNode;
}) {
  const pathname = usePathname() || "";
  const [open, setOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);

  // Close the mobile drawer on navigation / Escape, lock scroll while open.
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    closeRef.current?.focus();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const pathOf = (href: string) => href.split("?")[0];
  const current = nav.find(([href]) => pathname === pathOf(href) || pathname.startsWith(pathOf(href) + "/"));
  const initials = user.name
    .replace(/^Dr\.\s*/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();

  const sidebar = (
    <div className="flex h-full flex-col bg-gradient-to-b from-navy-800 via-navy-900 to-navy-950 text-white">
      <Link href={(HOME_FOR_ROLE as Record<string,string>)[user.role] || "/dashboard"} className="flex min-h-[44px] items-center gap-3 px-5 pb-5 pt-6 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-peri-300" onClick={() => setOpen(false)}>
        <Logo size={52} variant="dark" />
        <span className="leading-tight">
          <Wordmark onDark compact />
          <span className="mt-1.5 block text-[11px] text-indigo-200/70">{BRANDING.campusName} · {tr(lang, "Smart Campus Portal")}</span>
        </span>
      </Link>

      <div aria-hidden="true" className="mx-5 mb-4 h-0.5 rounded bg-gradient-to-r from-peri-400 via-violet-400 to-transparent" />
      <div className="mx-4 mb-4 flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 shadow-inner">
        <span aria-hidden="true" className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-violet-700 text-xs font-bold">
          {initials}
        </span>
        <span className="min-w-0 leading-tight">
          <span className="block truncate text-sm font-semibold">{user.name}</span>
          <span className="block truncate text-xs text-indigo-200/80">
            {user.department}
            {user.studentId ? ` · ${user.studentId}` : ""}
          </span>
        </span>
        <span className="badge ml-auto shrink-0 bg-violet-700 text-white">{tr(lang, ROLE_LABEL[user.role] || user.role)}</span>
      </div>

      <nav aria-label="Portal" className="flex-1 space-y-1 overflow-y-auto px-3 pb-4">
        {nav.map(([href, label]) => {
          const active = pathname === pathOf(href) || pathname.startsWith(pathOf(href) + "/");
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              onClick={() => setOpen(false)}
              className={
                "flex min-h-[44px] items-center gap-3 rounded-lg border-l-4 px-3 py-2.5 text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peri-300 " +
                (active
                  ? "border-peri-300 bg-white/15 font-bold text-white"
                  : "border-transparent font-medium text-indigo-100/85 hover:bg-white/10 hover:text-white active:bg-white/20")
              }
            >
              <NavIcon href={pathOf(href)} active={active} />
              {tr(lang, label)}
            </Link>
          );
        })}
      </nav>

    </div>
  );

  return (
    <div className="min-h-screen lg:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen w-72 shrink-0 shadow-xl lg:block">{sidebar}</aside>

      {/* Mobile drawer */}
      {open && (
        <div id="portal-nav-drawer" className="fixed inset-0 z-[60] lg:hidden" role="dialog" aria-modal="true" aria-label="Portal navigation">
          <button type="button" aria-label="Close navigation" className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 start-0 w-[min(84vw,300px)] shadow-2xl">
            {sidebar}
            <button
              ref={closeRef}
              type="button"
              aria-label="Close navigation"
              onClick={() => setOpen(false)}
              className="absolute right-2 top-2 flex h-11 w-11 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/15 active:bg-white/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peri-300"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
            </button>
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top header */}
        <header className="sticky top-0 z-40 border-b border-[var(--border)] bg-[var(--surface)]/95 shadow-sm backdrop-blur">
          <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-6">
            <button
              type="button"
              aria-label="Open navigation"
              aria-expanded={open}
              aria-controls="portal-nav-drawer"
              onClick={() => setOpen(true)}
              className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--border-strong)] transition-colors hover:bg-[var(--info-bg)] active:bg-[var(--border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 lg:hidden"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </button>
            <span className="lg:hidden">
              <Logo size={36} />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold text-[var(--heading)]">
                {current ? tr(lang, current[1]) : "CAMPUSOS"}
                <span className="muted hidden font-medium sm:inline"> · {UNIVERSITY_CAMPUS}</span>
              </p>
              <p className="faint hidden truncate text-xs min-[420px]:block">
                {user.name} · {user.department}
                {user.studentId ? ` · ${user.studentId}` : ""}
              </p>
            </div>
            <div className="ms-auto flex shrink-0 flex-wrap items-center gap-2 sm:gap-3">
              <span className="hidden rounded-full bg-violet-700 px-2 py-0.5 text-xs font-semibold text-white sm:inline-block">{tr(lang, ROLE_LABEL[user.role] || user.role)}</span>
              <LangToggle lang={lang} userKey={user.id ? `user-${user.id}` : "guest"} />
              <ThemeToggle />
              <form action="/api/auth/logout" method="post" className="inline">
                <button
                  type="submit"
                  className="inline-flex min-h-[44px] items-center whitespace-nowrap rounded-lg border border-[var(--border-strong)] px-3 py-1.5 text-sm font-medium transition-colors hover:bg-[var(--info-bg)] active:bg-[var(--border)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
                >
                  {tr(lang, "Log out")}
                </button>
              </form>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full min-w-0 max-w-6xl flex-1 overflow-x-clip px-4 py-6 sm:px-6">{children}</main>

        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 text-xs text-[var(--faint)] sm:px-6">
          <p>{BRANDING.universityName} — {BRANDING.campusName} · CAMPUSOS Smart Campus Portal</p>
        </footer>
      </div>

      <Toaster />
    </div>
  );
}
