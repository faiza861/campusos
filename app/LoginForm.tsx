"use client";
import { useState } from "react";
import Link from "next/link";
import { Roundel, Spinner } from "./ui";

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

export default function LoginForm() {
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
    if (!identifier.trim()) fe.identifier = isStudent ? "Enter your registration number." : "Enter your campus email.";
    if (!password) fe.password = "Enter your password.";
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
            ? "Invalid registration number or password. Please check your details and try again."
            : "Invalid email or password. Please check your details and try again.",
      );
    } catch {
      setErr("Could not reach the server. Please try again.");
    }
    setBusy(false);
  }

  const inputCls =
    "min-h-[48px] w-full rounded-lg border px-3.5 py-3 text-[15px] outline-none transition-shadow focus:ring-2 disabled:opacity-60 " +
    "border-slate-300 bg-[#ffffff] text-slate-900 placeholder:text-slate-400 focus:border-brand-500 focus:ring-brand-500/30 " +
    "dark:border-teal-300/30 dark:bg-[#0a3f39] dark:text-white dark:placeholder:text-teal-200/50 dark:focus:border-peri-400 dark:focus:ring-peri-400/40";

  return (
    <div className="min-w-0" data-login-form="theme-aware">
      <div className="mb-5 flex justify-center">
        <Roundel size={72} />
      </div>
      <div className="flex border-b border-slate-200 dark:border-white/10" role="tablist" aria-label="Sign in as">
        {ROLES.map((r) => (
          <button
            key={r.key}
            type="button"
            role="tab"
            aria-selected={role === r.key}
            onClick={() => pick(r)}
            className={
              "min-h-[44px] flex-1 px-1 pb-3 pt-2 text-center text-[15px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-peri-400 " +
              (role === r.key
                ? "-mb-px border-b-2 border-brand-600 font-bold text-navy-900 dark:border-peri-300 dark:text-white"
                : "font-medium text-slate-500 hover:text-navy-900 dark:text-teal-200/60 dark:hover:text-teal-100")
            }
          >
            {r.label}
          </button>
        ))}
      </div>

      <h1 className="mt-8 text-[28px] font-bold leading-tight text-navy-900 dark:text-white sm:text-3xl">Sign in to CAMPUSOS</h1>
      <p className="mt-2 text-[15px] leading-relaxed text-slate-600 dark:text-teal-200/80">
        {isStudent
          ? "Students sign in with their unique registration number and password."
          : "Use the campus email and password issued by the university."}
      </p>

      <form onSubmit={submit} className="mt-8 space-y-5" noValidate>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-navy-900 dark:text-white" htmlFor="identifier">
            {isStudent ? "Registration No." : "Email"}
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
          {fieldErr.identifier && <p id="identifier-error" className="field-error" role="alert">{fieldErr.identifier}</p>}
          {isStudent && (
            <p className="mt-1.5 text-xs text-slate-500 dark:text-teal-200/60">
              Your registration number is printed on your university ID card.
            </p>
          )}
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-semibold text-navy-900 dark:text-white" htmlFor="password">Password</label>
          <div className="relative">
            <input
              id="password"
              className={`${inputCls} pr-16`}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setFieldErr((f) => ({ ...f, password: undefined })); }}
              type={show ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              disabled={busy}
              aria-invalid={fieldErr.password ? true : undefined}
              aria-describedby={fieldErr.password ? "password-error" : undefined}
            />
            <button
              type="button"
              onClick={() => setShow((s) => !s)}
              aria-label={show ? "Hide password" : "Show password"}
              className="absolute right-1 top-1/2 flex min-h-[40px] min-w-[56px] -translate-y-1/2 items-center justify-center rounded-md px-2 text-sm font-semibold text-brand-600 transition-colors hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-peri-300 dark:hover:text-white dark:focus-visible:ring-peri-400"
            >
              {show ? "Hide" : "Show"}
            </button>
          </div>
          {fieldErr.password && <p id="password-error" className="field-error" role="alert">{fieldErr.password}</p>}
        </div>
        {err && (
          <p role="alert" className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-300/30 dark:bg-red-500/10 dark:text-red-200">
            {err}
          </p>
        )}
        <button
          className="min-h-[48px] w-full rounded-lg bg-brand-500 px-4 py-3 text-[15px] font-bold text-white shadow-sm transition-colors hover:bg-brand-600 active:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:focus-visible:ring-peri-300"
          type="submit"
          disabled={busy}
          aria-busy={busy}
        >
          {busy ? <><Spinner /> Signing in…</> : "Sign in"}
        </button>
      </form>

      <div className="mt-8 rounded-xl border border-slate-200 bg-[#e6f4f2] p-4 text-sm text-slate-700 dark:border-white/10 dark:bg-white/5 dark:text-teal-100">
        <p className="font-semibold text-navy-900 dark:text-white">Demonstration accounts</p>
        <p className="mt-1 text-slate-600 dark:text-teal-200/80">
          Select a tab above to fill an account, then enter the password:{" "}
          <span className="font-mono font-semibold text-navy-900 dark:text-white">demo1234</span>
        </p>
        <ul className="mt-2 space-y-1">
          {ROLES.map((r) => (
            <li key={r.key}>
              <button
                type="button"
                onClick={() => pick(r)}
                className="flex min-h-[40px] w-full flex-wrap items-center gap-x-1 break-all rounded-md px-1 py-1 text-left transition-colors hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-white dark:focus-visible:ring-peri-400"
                title={`Fill the ${r.label} demonstration account`}
              >
                <span className="font-medium text-navy-900 dark:text-white">{r.label}:</span>{" "}
                <span className={r.key === "STUDENT" ? "font-mono font-semibold" : ""}>{r.identifier}</span> — {r.name}
              </button>
            </li>
          ))}
          {OFFICERS.map((o) => (
            <li key={o.identifier}>
              <button
                type="button"
                onClick={() => { setRole("OFFICER"); setIdentifier(o.identifier); setErr(""); }}
                className="flex min-h-[40px] w-full flex-wrap items-center gap-x-1 break-all rounded-md px-1 py-1 text-left transition-colors hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-white dark:focus-visible:ring-peri-400"
                title={`Fill the ${o.label} demonstration account`}
              >
                <span className="font-medium text-navy-900 dark:text-white">{o.label}:</span>{" "}
                <span>{o.identifier}</span> — {o.name}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <p className="mt-6 text-center text-sm text-slate-600 dark:text-teal-200/80">
        Employers and third parties can{" "}
        <Link href="/verify" className="inline-flex min-h-[40px] items-center font-semibold text-brand-600 underline decoration-brand-500/50 underline-offset-2 transition-colors hover:text-navy-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-peri-300 dark:decoration-peri-300/50 dark:hover:text-white dark:focus-visible:ring-peri-400">
          verify a certificate
        </Link>{" "}
        without signing in.
      </p>
    </div>
  );
}
