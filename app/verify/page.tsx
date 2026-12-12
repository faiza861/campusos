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
  "rounded-2xl border border-indigo-100 bg-white p-4 shadow-sm sm:p-5 dark:border-slate-700 dark:bg-slate-900";
const link =
  "font-medium text-indigo-800 underline decoration-indigo-300 underline-offset-2 hover:text-indigo-950 dark:text-indigo-300 dark:decoration-indigo-700 dark:hover:text-indigo-100";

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
    "When a certificate is approved and issued, the system gives it a one-of-a-kind verification code (for example CMP-DEMO26) and stores its printed fields in the CAMPUSOS demo record under that code. No two certificates share a code.",
  ],
  [
    "2. A QR code that points back here",
    "The QR code printed on the certificate is simply a link to this page with the code already filled in. Scanning it — or typing the code — asks the server, in real time, to check that exact certificate against the CAMPUSOS demo record.",
  ],
  [
    "3. An HMAC-SHA256 signature over the printed fields",
    "At issue time the server signs the printed fields (code, name, registration number, department, title, body and issue date) with a server-only secret key (HMAC-SHA256), alongside an unkeyed SHA-256 fingerprint. Verification recomputes both: if a printed field in the record is altered, the signature no longer matches and the result is TAMPERED; an administrator can also revoke a document (REVOKED); a made-up code has no record at all (NOT FOUND).",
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

  const body = (
    <div className="space-y-5 text-slate-900 dark:text-slate-100">
      <div>
        <h1 className="text-2xl font-bold text-[#0b1035] dark:text-white">Verify a certificate</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          Every certificate issued through CAMPUSOS carries a unique verification code and a QR
          code, printed on the certificate itself. Scan its QR code or enter the code below to
          check whether it matches the CAMPUSOS demo record as signed (VALID), whether its
          printed fields were altered after signing (TAMPERED), or whether an administrator
          revoked it (REVOKED). You do not need an account, and no sign-in is required.
        </p>
      </div>

      <div className={`${card} max-w-xl`}>
        <form action="/verify" method="get" className="flex flex-col gap-2 sm:flex-row">
          <label className="sr-only" htmlFor="verify-code">
            Certificate verification code
          </label>
          <input
            id="verify-code"
            className="min-h-[44px] w-full min-w-0 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm uppercase text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:focus:ring-indigo-800"
            name="code"
            defaultValue={code}
            placeholder="CMP-XXXXXX"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
          />
          <button
            className="min-h-[44px] shrink-0 rounded-lg bg-[#2e3a9e] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#232e7d] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
            type="submit"
          >
            Verify
          </button>
        </form>
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
          The code is printed on the certificate, next to “Verification code”. Demonstration code:{" "}
          <Link className={link} href="/verify?code=CMP-DEMO26">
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
                  "The HMAC-SHA256 signature was recomputed over the printed fields just now and matches: this document matches the CAMPUSOS demo record as signed. Compare the holder, registration number and issue date with the copy you were given."}
                {status === "TAMPERED" &&
                  "The HMAC-SHA256 signature recomputed over the printed fields below does not match the signature stored at issue time, so a printed field was altered after signing. Do not rely on this document."}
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
                <Link className={link} href={`/documents/${doc.verificationCode}`}>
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
          className="text-lg font-bold text-[#0b1035] dark:text-white"
        >
          How verification works
        </h2>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {SECURITY_STEPS.map(([title, text]) => (
            <div key={title} className={card}>
              <h3 className="text-sm font-bold text-[#0b1035] dark:text-white">{title}</h3>
              <p className="mt-1.5 text-[13px] leading-relaxed text-slate-600 dark:text-slate-300">
                {text}
              </p>
            </div>
          ))}
        </div>
        <p className="mt-3 max-w-2xl text-[13px] leading-relaxed text-slate-500 dark:text-slate-400">
          In short: the paper or PDF copy proves nothing on its own — what matters is whether
          the printed fields still match the signature on the CAMPUSOS demo record. For privacy,
          this page only ever shows the details printed on the certificate itself, and every
          verification attempt is recorded in the audit log.
        </p>
      </section>
    </div>
  );

  if (user) return body;
  return (
    <div className="min-h-screen bg-[#eef0f7] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-[#0b1035] text-white shadow-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 px-4 py-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/comsats-logo.png"
            alt="COMSATS University Islamabad logo"
            width={512}
            height={512}
            className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-white/50"
          />
          <span className="leading-tight">
            <span className="block text-[15px] font-bold tracking-wide">
              COMSATS University Islamabad
            </span>
            <span className="block text-xs text-indigo-300">
              Sahiwal Campus · CAMPUSOS Smart Campus Portal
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
        <p>COMSATS University Islamabad — Sahiwal Campus · CAMPUSOS Smart Campus Portal</p>
      </footer>
    </div>
  );
}
