import type { Metadata } from "next";

export const metadata: Metadata = { title: "Document" };

import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { CertificateView, normalizeVerificationCode } from "@/lib/certificate";
import { certificateQr } from "@/lib/qr";
import { CopyButton, PrintButton, RevokeCertificateButton } from "../../verify/VerifyActions";
import { BRANDING } from "@/lib/branding.mjs";

// The issued certificate itself, with its QR code linking to the public
// verification page. Unknown codes 404. Renders inside the portal shell
// when signed in, and as a complete standalone page when signed out
// (e.g. a link shared with an employer).
export const dynamic = "force-dynamic";

export default async function DocPage({ params }: { params: { code: string } }) {
  const code = normalizeVerificationCode(decodeURIComponent(params.code || ""));
  const doc = code
    ? await prisma.document.findUnique({
        where: { verificationCode: code },
        include: { holder: { select: { name: true, studentId: true, department: true } } },
      })
    : null;
  if (!doc) notFound();

  const [{ verifyUrl, qrDataUrl }, user] = await Promise.all([
    certificateQr(doc.verificationCode),
    getSessionUser(),
  ]);

  // Role-appropriate deterministic Back destination (not browser history).
  const backForRole: Record<string, { href: string; label: string }> = {
    STUDENT: { href: "/applications", label: "Back to My Requests" },
    FACULTY: { href: "/applications", label: "Back to Review Queue" },
    LIBRARY_OFFICER: { href: "/clearance", label: "Back to Clearance Queue" },
    HOSTEL_OFFICER: { href: "/clearance", label: "Back to Clearance Queue" },
    ACCOUNTS_OFFICER: { href: "/clearance", label: "Back to Clearance Queue" },
    COUNSELLOR: { href: "/support", label: "Back to My Cases" },
    ADMIN: { href: "/applications", label: "Back to Applications" },
  };
  const back = user ? backForRole[user.role] : undefined;

  const body = (
    <div className="space-y-4 py-2 text-slate-900 dark:text-slate-100">
      {back && (
        <div className="mx-auto w-full max-w-3xl print:hidden">
          <Link
            href={back.href}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-violet-300 hover:bg-violet-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-violet-500 dark:hover:bg-slate-700"
          >
            <span aria-hidden="true">←</span> {back.label}
          </Link>
        </div>
      )}
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-3 print:hidden">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-[#23235f] dark:text-white">
            {doc.title}
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Verification code{" "}
            <span className="font-mono font-semibold">{doc.verificationCode}</span>
            <CopyButton value={doc.verificationCode} label="verification code" />
          </p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Link
            href={`/verify?code=${doc.verificationCode}`}
            className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-violet-300 hover:bg-violet-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-violet-500 dark:hover:bg-slate-700"
          >
            {/certificate/i.test(doc.title) ? "Verify this certificate" : "Verify this letter"}
          </Link>
          <PrintButton />
        </div>
      </div>

      <CertificateView doc={doc} holder={doc.holder} qrDataUrl={qrDataUrl} verifyUrl={verifyUrl} />

      <p className="text-center text-sm text-slate-500 print:hidden dark:text-slate-400">
        Anyone can check whether this document matches the CAMPUSOS demo record by scanning its
        QR code or entering code{" "}
        <span className="font-mono font-semibold">{doc.verificationCode}</span> on the public
        verification page — no sign-in needed.
      </p>
      {user?.role === "ADMIN" && !doc.revokedAt && (
        <div className="mx-auto w-full max-w-3xl print:hidden">
          <RevokeCertificateButton code={doc.verificationCode} />
        </div>
      )}
      {doc.revokedAt && (
        <p className="text-center text-sm font-semibold text-red-700 print:hidden">
          REVOKED{doc.revokeReason ? ` — ${doc.revokeReason}` : ""}
        </p>
      )}
    </div>
  );

  if (user) return body;
  return (
    <div className="min-h-screen bg-[#f0f0fa] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-[#23235f] text-white shadow-md print:hidden">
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
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500 print:hidden dark:text-slate-400">
        <p>{BRANDING.universityName} — {BRANDING.campusName} · CAMPUSOS Smart Campus Portal</p>
      </footer>
    </div>
  );
}
