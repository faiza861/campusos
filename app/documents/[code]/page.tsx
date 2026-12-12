import type { Metadata } from "next";

export const metadata: Metadata = { title: "Character Certificate" };

import { notFound } from "next/navigation";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { CertificateView, normalizeVerificationCode } from "@/lib/certificate";
import { certificateQr } from "@/lib/qr";
import { CopyButton, PrintButton, RevokeCertificateButton } from "../../verify/VerifyActions";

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

  const body = (
    <div className="space-y-4 py-2 text-slate-900 dark:text-slate-100">
      <div className="mx-auto flex w-full max-w-3xl flex-wrap items-center gap-3 print:hidden">
        <div className="min-w-0">
          <h1 className="truncate text-xl font-bold text-[#0b1035] dark:text-white">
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
            className="inline-flex min-h-[40px] items-center rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 transition-colors hover:border-indigo-300 hover:bg-indigo-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:hover:border-indigo-500 dark:hover:bg-slate-700"
          >
            Verify this certificate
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
    <div className="min-h-screen bg-[#eef0f7] text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="bg-[#0b1035] text-white shadow-md print:hidden">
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
      <footer className="mx-auto max-w-6xl px-4 pb-8 text-xs text-slate-500 print:hidden dark:text-slate-400">
        <p>COMSATS University Islamabad — Sahiwal Campus · CAMPUSOS Smart Campus Portal</p>
      </footer>
    </div>
  );
}
