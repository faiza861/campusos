import type { Metadata } from "next";

export const metadata: Metadata = { title: { absolute: "Sign In | CAMPUSOS" } };

import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import LoginForm from "./LoginForm";
import { Logo, Wordmark } from "./ui";
import ThemeToggle from "./components/ThemeToggle";
import LangToggle from "./components/LangToggle";
import { getLang } from "@/lib/lang";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";
import { BRANDING } from "@/lib/branding.mjs";
import { isDemoMode, DEMO_ACCOUNTS, DEMO_PASSWORD, loginPlaceholders } from "@/lib/demo-mode";

const BENEFITS = [
  {
    title: "Paperless requests",
    text: "Apply for certificates and clearance online, and track every step.",
    icon: (
      <>
        <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
        <path d="M14 3v5h5" />
        <path d="m9 15 2 2 4-4" />
      </>
    ),
  },
  {
    title: "Verifiable documents",
    text: "Approved documents carry a code anyone can check, without signing in.",
    icon: (
      <>
        <path d="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
  },
  {
    title: "Answers in your language",
    text: "The campus assistant answers from sample policies in English, Roman Urdu and Urdu.",
    icon: (
      <>
        <path d="M21 12a8 8 0 0 1-8 8H4l2-3a8 8 0 1 1 15-5z" />
        <path d="M8.5 12h.01M12 12h.01M15.5 12h.01" />
      </>
    ),
  },
];

/** Simple product preview drawn with CSS. It shows the shape of the
 *  student dashboard only — no sample figures are presented as data. */
function ProductPreview({ lang = "en" }: { lang?: string }) {
  return (
    <figure aria-label={tr(lang, "Student dashboard")} className="mt-10 hidden max-w-md lg:block">
      <div aria-hidden="true" className="rounded-2xl border border-white/15 bg-white/[0.07] p-5 shadow-2xl backdrop-blur">
        <div className="flex items-center gap-3">
          <Logo size={34} variant="dark" />
          <div>
            <p dir="auto" className="font-display text-base font-bold leading-none text-white">{tr(lang, "Student dashboard")}</p>
            <p dir="auto" className="mt-1 text-xs text-indigo-200/80">{tr(lang, "What you should do, first")}</p>
          </div>
          <span className="ml-auto rounded-full bg-violet-600 px-2.5 py-1 text-[11px] font-semibold text-white">{tr(lang, "Student")}</span>
        </div>
        <div className="mt-5 space-y-4">
          {[
            [tr(lang, "Attendance by course"), "72%"],
            [tr(lang, "Marks so far"), "54%"],
            [tr(lang, "Request progress"), "86%"],
          ].map(([label, w]) => (
            <div key={label}>
              <p dir="auto" className="text-xs font-medium text-indigo-100/90">{label}</p>
              <div className="mt-1.5 h-2 rounded-full bg-white/15">
                <div className="h-full rounded-full bg-gradient-to-r from-violet-400 to-indigo-300" style={{ width: w }} />
              </div>
            </div>
          ))}
        </div>
        <div className="mt-5 flex gap-2">
          <span className="rounded-lg px-3 py-1.5 text-xs font-semibold" style={{ background: "#ffffff", color: "#17173a" }}>{tr(lang, "New request")}</span>
          <span className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white">{tr(lang, "Track my requests")}</span>
          <span className="rounded-lg border border-white/30 px-3 py-1.5 text-xs font-semibold text-white">{tr(lang, "Ask the assistant")}</span>
        </div>
      </div>
      <figcaption className="mt-2 text-xs text-indigo-200/70">{tr(lang, "A preview of the student dashboard.")}</figcaption>
    </figure>
  );
}

export default async function Home() {
  const lang = await getLang();
  const user = await getSessionUser();
  if (user) redirect("/dashboard");
  return (
    <div className="grid min-h-screen overflow-x-clip lg:grid-cols-[55%_45%]">
      {/* Brand panel: deep indigo, emblem and wordmark, headline,
          three benefits and a simple product preview. On phones it
          becomes a compact header above the form. */}
      <section className="relative overflow-hidden bg-navy-900 text-white">
        <div aria-hidden="true" className="absolute -right-24 -top-24 h-80 w-80 rounded-full bg-violet-500/25 blur-3xl" />
        <div aria-hidden="true" className="absolute -bottom-32 -left-16 h-96 w-96 rounded-full bg-indigo-400/20 blur-3xl" />
        <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-br from-navy-950/80 via-navy-900/60 to-violet-950/70" />
        <div className="relative flex flex-col px-5 py-4 sm:px-10 sm:py-8 lg:min-h-screen lg:py-10">
          <div className="flex items-center gap-3.5">
            <span className="origin-left scale-[0.72] sm:scale-100"><Logo size={56} variant="dark" /></span>
            <Wordmark onDark />
          </div>
          <div className="mt-4 sm:mt-8 lg:mt-auto lg:pt-16">
            <h2 dir="auto" className="font-display max-w-lg text-[23px] font-bold leading-[1.15] sm:text-[34px] tracking-tight sm:text-5xl">
              {tr(lang, "Your campus, without the queues")}
            </h2>
            <p dir="auto" className="mt-4 hidden max-w-md text-base leading-relaxed text-indigo-100/90 sm:block">
              CAMPUSOS is the smart campus portal of {BRANDING.universityName}: requests, approvals,
              notices, timetables and room booking in one place.
            </p>
            <ul className="mt-6 hidden max-w-xl gap-3 sm:mt-8 sm:grid sm:gap-4 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3">
              {BENEFITS.map((b) => (
                <li dir="auto" key={b.title} className="flex items-center gap-3 sm:flex-col sm:items-start">
                  <span aria-hidden="true" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10">
                    <svg viewBox="0 0 24 24" className="h-5 w-5 text-indigo-100" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      {b.icon}
                    </svg>
                  </span>
                  <span>
                    <span className="block text-sm font-semibold text-white">{tr(lang, b.title)}</span>
                    <span className="mt-0.5 hidden text-[13px] leading-relaxed text-indigo-200/85 sm:block">{tr(lang, b.text)}</span>
                  </span>
                </li>
              ))}
            </ul>
            <ProductPreview lang={lang} />
          </div>
        </div>
      </section>

      {/* Sign-in panel follows the chosen theme. */}
      <section data-login-panel="light-dark" className="relative flex flex-col bg-[var(--bg)] px-5 py-3 sm:py-6 text-[var(--text)] transition-colors sm:px-10 sm:py-8 lg:min-h-screen lg:py-10">
        <div className="flex w-full flex-wrap items-center justify-end gap-2">
          <LangToggle lang={lang} />
          <ThemeToggle />
        </div>
        <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-start py-3 sm:justify-center sm:py-8 lg:py-0">
          <LoginForm
              lang={lang}
              demoAccounts={isDemoMode() ? DEMO_ACCOUNTS : null}
              demoPassword={isDemoMode() ? DEMO_PASSWORD : null}
              placeholders={loginPlaceholders()}
            />
          <footer className="mt-10 text-center text-xs text-[var(--faint)]">
            {BRANDING.disclaimer}
          </footer>
        </div>
      </section>
    </div>
  );
}
