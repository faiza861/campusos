import type { Metadata } from "next";

export const metadata: Metadata = { title: "Verify Certificate" };

import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { audit, getSessionUser } from "@/lib/auth";
import {
  CertificateView,
  formatIssueDate,
  isWellFormedCode,
  normalizeVerificationCode,
  truncateHash,
} from "@/lib/certificate";
import { certificateQr } from "@/lib/qr";
import { BRANDING } from "@/lib/branding.mjs";
import { HOME_FOR_ROLE } from "@/lib/navigation.mjs";
import { getLang } from "@/lib/lang";
import { isUrdu } from "@/lib/i18n.mjs";
import { CopyButton, RevokeCertificateButton } from "./VerifyActions";
import { evaluateDocument } from "@/lib/document-signing";

// Public certificate verification — no sign-in required. The QR code
// on a certificate lands here with ?code=CMP-XXXXXX (or type the code
// in). The HMAC-SHA256 signature is recomputed over the stored printed
// fields: VALID (matches the CAMPUSOS demo record as signed) /
// TAMPERED (signature mismatch) / REVOKED (admin-revoked) / NOT FOUND.
// Only details printed on the certificate are shown; every attempt is
// audit-logged with code + result only, no IP address.
export const dynamic = "force-dynamic";

const card =
  "rounded-2xl border border-violet-100 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900";
const link =
  "font-medium text-violet-800 underline decoration-violet-300 underline-offset-2 hover:text-violet-950 dark:text-violet-300 dark:decoration-violet-700 dark:hover:text-violet-100";

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" opacity="0.15" />
      <path d="m8 12.5 2.5 2.5L16 9.5" />
    </svg>
  );
}

function CrossIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
      <circle cx="12" cy="12" r="10" fill="currentColor" stroke="none" opacity="0.15" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </svg>
  );
}

const SECURITY_STEPS: [string, string][] = [
  [
    "1. A unique code on every certificate",
    "Each issued certificate gets a unique code (e.g. CMP-DEMO26); its printed fields are stored under that code.",
  ],
  [
    "2. A QR code that points back here",
    "The QR code links to this page with the code filled in; the server checks it against the CAMPUSOS demo record.",
  ],
  [
    "3. An HMAC-SHA256 signature over the printed fields",
    "Printed fields are signed with a server-only HMAC-SHA256 key. Altered fields → TAMPERED; admin-revoked → REVOKED; unknown code → NOT FOUND.",
  ],
];

export default async function Verify({
  searchParams,
}: {
  searchParams: { code?: string | string[] };
}) {
  const rawCode = Array.isArray(searchParams.code) ? searchParams.code[0] : searchParams.code;
  const code = normalizeVerificationCode(rawCode);
  const wellFormed = isWellFormedCode(code);

  const [user, doc] = await Promise.all([
    getSessionUser(),
    code && wellFormed
      ? prisma.document.findUnique({
          where: { verificationCode: code },
          include: { holder: { select: { name: true, studentId: true, department: true } } },
        })
      : Promise.resolve(null),
  ]);

  const status = doc
    ? evaluateDocument({
        verificationCode: doc.verificationCode,
        printedName: doc.printedName || doc.holder.name,
        printedRegNo: doc.printedRegNo || doc.holder.studentId || "",
        printedDepartment: doc.printedDepartment || doc.holder.department,
        title: doc.title,
        body: doc.body,
        issuedAt: doc.createdAt,
        hash: doc.hash,
        signature: doc.signature,
        revokedAt: doc.revokedAt,
      })
    : null;
  const isValid = status === "VALID";

  // Audit-log every verification attempt made through this page (the API
  // route logs its own). audit() never throws, so this cannot break the page.
  if (code) {
    const result = !wellFormed ? "INVALID_FORMAT" : doc ? status : "NOT_FOUND";
    await audit(null, "Public verification", "VERIFY_CERTIFICATE", "Document", doc?.id,
      `code=${code.slice(0, 32)} result=${result} via web page`);
  }

  const qr = doc ? await certificateQr(doc.verificationCode) : null;

  // Deterministic Back destination (never browser history alone): signed-in
  // users return to their role home; public visitors return to sign-in.
  const urdu = isUrdu(getLang());
  const backHref = user
    ? (HOME_FOR_ROLE as Record<string, string>)[user.role] || "/dashboard"
    : "/";
  const backLabel = user
    ? urdu
      ? "ہوم پر واپس جائیں"
      : "Back to home"
    : urdu
      ? "لاگ اِن پر واپس جائیں"
      : "Back to sign in";

  const body = (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div>
        <Link
          href={backHref}
          aria-label={backLabel}
          className="group relative isolate inline-flex min-h-[48px] cursor-pointer items-center gap-2.5 overflow-hidden rounded-full border border-violet-300/80 bg-gradient-to-b from-white via-violet-50 to-indigo-100/80 py-2 pl-2 pr-5 text-sm font-semibold tracking-[0.01em] text-[#23235f] shadow-[0_10px_28px_-12px_rgba(35,35,95,0.55),inset_0_1px_0_rgba(255,255,255,0.95)] ring-1 ring-amber-300/40 transition-all duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_18px_38px_-14px_rgba(79,70,229,0.65),0_0_0_4px_rgba(245,197,66,0.14),inset_0_1px_0_rgba(255,255,255,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500 focus-visible:ring-offset-2 active:translate-y-0 active:scale-[0.98] motion-reduce:transform-none motion-reduce:transition-none dark:border-violet-500/50 dark:from-slate-900 dark:via-[#1d1d45] dark:to-[#23235f] dark:text-violet-50 dark:shadow-[0_14px_34px_-14px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)] dark:ring-amber-400/25 dark:hover:border-amber-300/70 dark:focus-visible:ring-offset-slate-950 rtl:pl-5 rtl:pr-2"
        >
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-0 -left-1/2 w-1/2 -skew-x-12 bg-gradient-to-r from-transparent via-white/70 to-transparent opacity-0 transition-all duration-500 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:left-[110%] group-hover:opacity-100 motion-reduce:hidden dark:via-amber-100/25"
          />
          <span
            aria-hidden="true"
            className={`relative inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#34348a] via-[#23235f] to-violet-700 text-base leading-none text-amber-200 shadow-[0_6px_16px_-6px_rgba(35,35,95,0.9),inset_0_1px_0_rgba(255,255,255,0.35)] ring-1 ring-amber-300/70 transition-transform duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] motion-reduce:transform-none motion-reduce:transition-none ${urdu ? "group-hover:translate-x-1" : "group-hover:-translate-x-1"}`}
          >
            {urdu ? "→" : "←"}
          </span>
          <span className="relative transition-transform duration-300 [transition-timing-function:cubic-bezier(0.22,1,0.36,1)] group-hover:tracking-[0.02em] motion-reduce:transition-none">
            {backLabel}
          </span>
          <span aria-hidden="true" className="relative h-1.5 w-1.5 rounded-full bg-amber-400 shadow-[0_0_0_3px_rgba(245,197,66,0.18)] transition-transform duration-300 group-hover:scale-125 motion-reduce:transform-none motion-reduce:transition-none" />
        </Link>
      </div>
      <div>
        <h1 className="text-2xl font-bold text-[#23235f] dark:text-white">Verify a certificate</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Scan the certificate QR code or enter its code to check: VALID (matches the CAMPUSOS
          demo record as signed), TAMPERED (altered after signing) or REVOKED. No sign-in required.
        </p>
      </div>

      <div className={`${card} max-w-xl`}>
        <form action="/verify" method="get">
          <label className="label" htmlFor="verify-code">
            Certificate verification code
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id="verify-code"
            className="min-h-[44px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 outline-none focus:border-violet-500 focus:ring-2 focus:ring-violet-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-violet-800"
            name="code"
            defaultValue={code}
            placeholder="CMP-XXXXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button
            className="min-h-[44px] shrink-0 rounded-lg bg-[#23235f] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#23235f] active:bg-[#17173a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400"
            type="submit"
          >
            Verify
          </button>
          </div>
        </form>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          The code is printed on the certificate, next to “Verification code”. Demonstration code:{" "}
          <Link className={`${link} inline-flex min-h-[40px] items-center`} href="/verify?code=CMP-DEMO26">
            CMP-DEMO26
          </Link>
        </p>
      </div>

      {code &&
        (doc && qr ? (
          <section aria-live="polite" className="space-y-4">
            <div className={`max-w-3xl rounded-2xl border p-4 shadow-sm sm:p-5 ${isValid ? "border-green-300 bg-green-50 dark:border-green-800 dark:bg-green-950/60" : "border-red-300 bg-red-50 dark:border-red-800 dark:bg-red-950/60"}`}>
              <p className={`flex items-center gap-2 text-lg font-bold ${isValid ? "text-green-800 dark:text-green-300" : "text-red-800 dark:text-red-300"}`}>
                {isValid ? <CheckIcon /> : <CrossIcon />}
                {status === "VALID" && "VALID — matches the CAMPUSOS demo record"}
                {status === "TAMPERED" && "TAMPERED — printed fields do not match the signature"}
                {status === "REVOKED" && "REVOKED — revoked by an administrator"}
              </p>
              <p className={`mt-1 text-sm ${isValid ? "text-green-900 dark:text-green-200" : "text-red-900 dark:text-red-200"}`}>
                {status === "VALID" &&
                  "Signature recomputed and matches the CAMPUSOS demo record. Compare holder, registration number and date with your copy."}
                {status === "TAMPERED" &&
                  "Signature does not match — a printed field was altered after signing. Do not rely on this document."}
                {status === "REVOKED" &&
                  `This document was revoked${doc.revokedAt ? ` on ${formatIssueDate(doc.revokedAt)}` : ""}${doc.revokeReason ? `: ${doc.revokeReason}` : ""}. Do not rely on it, even if a printed copy exists.`}
              </p>
              <dl className="mt-3 grid min-w-0 gap-x-6 gap-y-1.5 break-words text-sm sm:grid-cols-2">
                <div>
                  <dt className="inline font-semibold">Issued to: </dt>
                  <dd className="inline">{doc.printedName || doc.holder.name}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Registration No.: </dt>
                  <dd className="inline">{doc.printedRegNo || doc.holder.studentId || "—"}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Department: </dt>
                  <dd className="inline">{doc.printedDepartment || doc.holder.department}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Document: </dt>
                  <dd className="inline">{doc.title}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Date of issue: </dt>
                  <dd className="inline">{formatIssueDate(doc.createdAt)}</dd>
                </div>
                <div>
                  <dt className="inline font-semibold">Verification code: </dt>
                  <dd className="inline font-mono font-semibold">{doc.verificationCode}</dd>
                  <CopyButton value={doc.verificationCode} label="verification code" />
                </div>
                <div className="sm:col-span-2">
                  <dt className="inline font-semibold">SHA-256 fingerprint: </dt>
                  <dd className="inline font-mono text-xs">{truncateHash(doc.hash)}</dd>
                  <CopyButton value={doc.hash} label="SHA-256 fingerprint" />
                  <details className="mt-1">
                    <summary className="flex min-h-[40px] cursor-pointer items-center text-xs font-medium text-green-800 underline decoration-green-300 underline-offset-2 dark:text-green-300">
                      Show full fingerprint and signature
                    </summary>
                    <p className="mt-1 break-all font-mono text-[11px] leading-snug">Fingerprint: {doc.hash}<br />HMAC-SHA256 signature: {doc.signature}</p>
                  </details>
                </div>
              </dl>
              <p className="mt-3 text-sm">
                <Link className={`${link} inline-flex min-h-[40px] items-center`} href={`/documents/${doc.verificationCode}`}>
                  Open the printable certificate →
                </Link>
              </p>
              {user?.role === "ADMIN" && !doc.revokedAt && (
                <div className="mt-4 border-t border-slate-400/30 pt-3">
                  <RevokeCertificateButton code={doc.verificationCode} />
                </div>
              )}
            </div>

            <div>
              <h2 className="mb-2 text-sm font-semibold tracking-wide text-slate-600 dark:text-slate-300">
                THE CERTIFICATE AS HELD IN THE CAMPUSOS DEMO RECORD
              </h2>
              <CertificateView
                doc={doc}
                holder={doc.holder}
                qrDataUrl={qr.qrDataUrl}
                verifyUrl={qr.verifyUrl}
                stamp={{ text: status || "VALID", tone: isValid ? "valid" : "invalid" }}
              />
            </div>
          </section>
        ) : (
          <section
            aria-live="polite"
            className="max-w-3xl rounded-2xl border border-red-300 bg-red-50 p-4 shadow-sm sm:p-5 dark:border-red-800 dark:bg-red-950/60"
          >
            <p className="flex items-center gap-2 text-lg font-bold text-red-800 dark:text-red-300">
              <CrossIcon />
              {wellFormed ? "NOT FOUND — no such certificate" : "That code is not in the right format"}
            </p>
            <p className="mt-1 text-sm leading-relaxed text-red-900 dark:text-red-200">
              {wellFormed ? (
                <>
                  NOT FOUND — no document in the CAMPUSOS demo record matches code{" "}
                  <span className="font-mono font-semibold">{code}</span>. Check the code on the
                  certificate and try again — take care with similar-looking characters such as
                  0/O and 1/I. If it still does not verify, do not rely on the copy.
                </>
              ) : (
                <>
                  Verification codes look like <span className="font-mono font-semibold">CMP-XXXXXX</span>{" "}
                  (the letters CMP, a hyphen, then six letters or digits). Check the code printed
                  on the certificate, next to “Verification code”, and try again.
                </>
              )}
            </p>
          </section>
        ))}

      <section aria-labelledby="how-verification-works" className="max-w-3xl">
        <h2
          id="how-verification-works"
          className="text-lg font-bold text-[#23235f] dark:text-white"
        >
          How verification works
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {SECURITY_STEPS.map(([title, text]) => (
            <div key={title} className={card}>
              <h3 className="text-sm font-bold text-[#23235f] dark:text-white">{title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                {text}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          The copy alone proves nothing — only the signature match matters. This page shows only
          printed details; every attempt is audit-logged.
        </p>
      </section>
    </div>
  );

  if (user) return body;
  return (
    <div className="min-h-screen bg-[#eef6f5] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-[#23235f] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BRANDING.logoPath}
            alt={BRANDING.logoAlt}
            width={512}
            height={512}
            className="h-11 w-11 shrink-0 rounded-xl object-cover ring-1 ring-white/50"
          />
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-wide">
              {BRANDING.universityName}
            </span>
            <span className="block text-xs text-violet-300">
              {BRANDING.campusName} · CAMPUSOS Smart Campus Portal
            </span>
          </span>
          <Link
            href="/"
            className="ml-auto inline-flex min-h-[40px] items-center rounded-lg border border-white/30 px-3 py-1.5 text-sm font-medium transition-colors hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-peri-300"
          >
            Sign in
          </Link>
        </div>
      </header>
      <main className="mx-auto w-full min-w-0 max-w-6xl overflow-x-clip px-4 py-6">{body}</main>
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500 dark:text-slate-400">
        <p>{BRANDING.universityName} — {BRANDING.campusName} · CAMPUSOS Smart Campus Portal</p>
      </footer>
    </div>
  );
}
