"use client";
import { useState } from "react";
import Link from "next/link";
import { Logo, Spinner } from "./ui";
// @ts-ignore plain JS module
import { tr } from "@/lib/i18n.mjs";

// Students sign in with their unique registration number; Faculty, the
// Library/Hostel/Accounts officers and Admin with their campus email. The whole panel follows the chosen theme:
// elegant light panel in light theme, navy panel in dark theme.
const ROLES = [
  { key: "STUDENT", label: "Student", identifier: "SP25-BCS-004", name: "Ayesha Khan · Computer Science", hint: "Registration No." },
  { key: "FACULTY", label: "Faculty", identifier: "faculty@campusos.demo", name: "Dr. Bilal Ahmed · Computer Science", hint: "Campus email" },
  { key: "OFFICER", label: "Officer", identifier: "library@campusos.demo", name: "Library Officer · clearance queue", hint: "Campus email" },
  { key: "COUNSELLOR", label: "Counsellor", identifier: "counsellor@campusos.demo", name: "Ms. Fatima Noor · Student Support", hint: "Campus email" },
  { key: "ADMIN", label: "Admin", identifier: "admin@campusos.demo", name: "Admin Office", hint: "Campus email" },
] as const;

// The three clearance officers (each decides only their own office part).
const OFFICERS = [
  { label: "Library Officer", identifier: "library@campusos.demo", name: "Ms. Amina Tariq · Library" },
  { label: "Hostel Officer", identifier: "hostel@campusos.demo", name: "Mr. Imran Sheikh · Hostel" },
  { label: "Accounts Officer", identifier: "accounts@campusos.demo", name: "Ms. Nadia Aslam · Accounts (records fee payments)" },
] as const;

export default function LoginForm({ lang = "en" }: { lang?: string }) {
  const t = (en: string) => tr(lang, en);
  const [role, setRole] = useState<(typeof ROLES)[number]["key"]>("STUDENT");
  const [identifier, setIdentifier] = useState<string>("SP25-BCS-004");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [err, setErr] = useState("");
  const [fieldErr, setFieldErr] = useState<{ identifier?: string; password?: string }>({});
  const [busy, setBusy] = useState(false);
  const isStudent = role === "STUDENT";

  function pick(r: (typeof ROLES)[number]) {
    setRole(r.key);
    setIdentifier(r.identifier);
    setErr("");
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const fe: { identifier?: string; password?: string } = {};
    if (!identifier.trim()) fe.identifier = isStudent ? t("Enter your registration number.") : t("Enter your campus email.");
    if (!password) fe.password = t("Enter your password.");
    setFieldErr(fe);
    if (fe.identifier || fe.password) return;
    setErr("");
    setBusy(true);
    try {
      const r = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier: identifier.trim(), password }),
      });
      if (r.ok) {
        window.location.href = "/dashboard";
        return;
      }
      const d = await r.json().catch(() => ({}));
      setErr(
        r.status === 429
          ? d.error || "Too many failed sign-in attempts. Please wait a few minutes and try again."
          : isStudent
            ? t("Invalid registration number or password. Please check your details and try again.")
            : t("Invalid email or password. Please check your details and try again."),
      );
    } catch {
      setErr(t("Could not reach the server. Please try again."));
    }
    setBusy(false);
  }

  const inputCls =
    "min-h-[52px] w-full rounded-xl border px-4 py-3 text-base outline-none transition-shadow focus:ring-2 disabled:opacity-60 " +
    "border-[var(--border-strong)] bg-[var(--input-bg)] text-[var(--text)] placeholder:text-[var(--faint)] " +
    "focus:border-violet-600 focus:ring-violet-500/30";

  return (
    <div className="min-w-0" data-login-form="theme-aware">
      <div className="mb-3 hidden justify-center sm:mb-6 sm:flex">
        <span className="origin-center scale-[0.62] sm:scale-100"><Logo size={76} /></span>
      </div>
      <div className="flex border-b border-[var(--border)]" role="tablist" aria-label="Sign in as">
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={role === r.key}
            onClick={() => pick(r)}
            className={
              "min-h-[44px] min-w-0 flex-1 whitespace-nowrap px-0.5 pb-3 pt-2 text-center text-[13px] sm:px-1 sm:text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 " +
              (role === r.key
                ? "-mb-px border-b-2 border-violet-700 font-bold text-[var(--heading)] dark:border-peri-300"
                : "font-medium text-[var(--faint)] hover:text-[var(--heading)]")
            }
          >
            {t(r.label)}
          </button>
        ))}
      </div>

      <h1 dir="auto" className="font-display mt-4 text-2xl sm:mt-8 sm:text-3xl font-bold leading-tight text-[var(--heading)]">{t("Sign in to CampusOS")}</h1>
      <p dir="auto" className="mt-2 leading-relaxed text-[var(--muted)]">
        {isStudent
          ? t("Students sign in with their unique registration number and password.")
          : t("Use the campus email and password issued by the university.")}
      </p>

      <form onSubmit={submit} className="mt-4 space-y-4 sm:mt-8 sm:space-y-5" noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--heading)]" htmlFor="identifier">
            {isStudent ? t("Registration No.") : t("Email")}
          </label>
          <input
            id="identifier"
            className={inputCls + (isStudent ? " font-mono tracking-wide" : "")}
            value={identifier}
            onChange={(e) => { setIdentifier(e.target.value); setFieldErr((f) => ({ ...f, identifier: undefined })); }}
            type="text"
            autoComplete="username"
            autoCapitalize={isStudent ? "characters" : "none"}
            spellCheck={false}
            placeholder={isStudent ? "e.g. SP25-BCS-004" : "name@campusos.demo"}
            disabled={busy}
            aria-invalid={fieldErr.identifier ? true : undefined}
            aria-describedby={fieldErr.identifier ? "identifier-error" : undefined}
          />
          {fieldErr.identifier && <p dir="auto" id="identifier-error" className="field-error" role="alert">{fieldErr.identifier}</p>}
          {isStudent && (
            <p dir="auto" className="mt-1.5 text-xs text-[var(--faint)]">
              {t("Your registration number is printed on your university ID card.")}
            </p>
          )}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-[var(--heading)]" htmlFor="password">{t("Password")}</label>
          <div className="relative">
            <input
              id="password"
              className={`${inputCls} pr-16`}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErr((f) => ({ ...f, password: undefined })); }}
              type={show ? "text" : "password"}
              autoComplete="current-password"
              placeholder={t("Enter your password")}
              disabled={busy}
              aria-invalid={fieldErr.password ? true : undefined}
              aria-describedby={fieldErr.password ? "password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? t("Hide") : t("Show")}
              className="absolute right-1 top-1/2 flex min-h-[44px] min-w-[56px] -translate-y-1/2 items-center justify-center rounded-md px-2 text-sm font-semibold text-[var(--link)] transition-colors hover:text-[var(--link-hover)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500"
            >
              {show ? t("Hide") : t("Show")}
            </button>
          </div>
          {fieldErr.password && <p dir="auto" id="password-error" className="field-error" role="alert">{fieldErr.password}</p>}
        </div>
        {err && (
          <p dir="auto" role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-300/30 dark:bg-red-500/10 dark:text-red-200">
            {err}
          </p>
        )}
        <button
          className="btn w-full py-3 text-base font-bold"
          type="submit"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? <><Spinner /> {t("Signing in…")}</> : t("Sign in")}
        </button>
      </form>

      <div className="mt-8 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-sm">
        <p dir="auto" className="font-semibold text-[var(--heading)]">{t("Demonstration accounts")}</p>
        <p dir="auto" className="mt-1 text-sm text-[var(--muted)]">
          {t("Tap an account to fill it, then enter the password:")}{" "}
          <span className="font-mono font-semibold text-[var(--heading)]">demo1234</span>
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          {ROLES.map((r) => (
            <button
              key={r.key}
              type="button"
              aria-pressed={role === r.key && identifier === r.identifier}
              onClick={() => pick(r)}
              className="chip"
              title={`Fill the ${r.label} demonstration account (${r.identifier} — ${r.name})`}
            >
              {t(r.label)}
            </button>
          ))}
          {OFFICERS.filter((o) => o.identifier !== "library@campusos.demo").map((o) => (
            <button
              key={o.identifier}
              type="button"
              aria-pressed={role === "OFFICER" && identifier === o.identifier}
              onClick={() => { setRole("OFFICER"); setIdentifier(o.identifier); setErr(""); }}
              className="chip"
              title={`Fill the ${o.label} demonstration account (${o.identifier} — ${o.name})`}
            >
              {t(o.label.replace(" Officer", ""))}
            </button>
          ))}
        </div>
        <p dir="auto" className="mt-3 break-all text-sm text-[var(--muted)]" aria-live="polite">
          {t("Selected")}: <span className="font-mono font-semibold text-[var(--heading)]">{identifier}</span>
          {" — "}
          {[...ROLES, ...OFFICERS].find((a) => a.identifier === identifier)?.name || t("your own account")}
        </p>
      </div>

      <p dir="auto" className="mt-6 text-center text-sm text-[var(--muted)]">
        {t("Employers and third parties can")}{" "}
        <Link href="/verify" className="link inline-flex min-h-[44px] items-center font-semibold">
          {t("verify a certificate")}
        </Link>{" "}
        {t("without signing in.")}
      </p>
    </div>
  );
}
