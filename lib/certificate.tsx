import { BRANDING } from "./branding.mjs";
// Shared formal certificate rendering, used by the printable document page
// (/documents/[code]) and by the public verification result (/verify), so
// what a verifier sees is a picture of the actual issued certificate.
//
// The certificate ALWAYS renders as a white paper document with dark
// navy/black text, in both light and dark themes (explicit hex
// colours + inline white background, never theme tokens or
// dark-remapped utilities), and prints cleanly — including the large
// diagonal SAMPLE, NOT VALID watermark. There is deliberately no
// university seal and no signature-style signatory block.
// data-certificate-paper="white" lang="en" dir="ltr" marks the paper for tests/audits.
// This file has no server-only imports and can render anywhere.

export interface CertificateDoc {
  title: string;
  verificationCode: string;
  hash: string;
  signature?: string;
  body: string;
  createdAt: Date | string;
  // Printed fields as signed at issue time; preferred over the
  // holder's current profile when present.
  printedName?: string;
  printedRegNo?: string;
  printedDepartment?: string;
  revokedAt?: Date | string | null;
}

export interface CertificateHolder {
  name: string;
  studentId?: string | null;
  department: string;
}

/**
 * Normalise a verification code as typed/scanned by a person: trims,
 * upper-cases, removes inner spaces, and inserts the hyphen when the
 * 9-character form (CMPXXXXXX) is given without it.
 */
export function normalizeVerificationCode(raw: string | null | undefined): string {
  const cleaned = (raw || "").trim().toUpperCase().replace(/\s+/g, "");
  const noHyphen = cleaned.match(/^CMP([A-Z0-9]{6})$/);
  return noHyphen ? `CMP-${noHyphen[1]}` : cleaned;
}

/** True when a normalised code has the issued CMP-XXXXXX shape. */
export function isWellFormedCode(code: string): boolean {
  return /^CMP-[A-Z0-9]{6}$/.test(code);
}

/** Issue date in Pakistan time, e.g. "10 December 2026". */
export function formatIssueDate(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Karachi",
  });
}

/** Short form of a hex digest for display: first 16 … last 8 characters. */
export function truncateHash(hash: string): string {
  return hash.length > 28 ? `${hash.slice(0, 16)}…${hash.slice(-8)}` : hash;
}

export function CertificateView({
  doc,
  holder,
  qrDataUrl,
  verifyUrl,
  verified = false,
  stamp,
}: {
  doc: CertificateDoc;
  holder: CertificateHolder;
  qrDataUrl: string | null;
  verifyUrl: string;
  /** Overlay a green VALID stamp (public verification result). */
  verified?: boolean;
  /** Explicit stamp text (VALID / TAMPERED / REVOKED) + colour. */
  stamp?: { text: string; tone: "valid" | "invalid" };
}) {
  const issued = formatIssueDate(doc.createdAt);
  const printedName = doc.printedName || holder.name;
  const printedRegNo = doc.printedRegNo || holder.studentId || "";
  const printedDepartment = doc.printedDepartment || holder.department;
  const stampView = stamp || (verified ? { text: "VALID", tone: "valid" as const } : null);
  return (
    <article
      data-certificate-paper="white" lang="en" dir="ltr"
      aria-label={`${doc.title} issued to ${printedName}, verification code ${doc.verificationCode}`}
      className="certificate-paper relative mx-auto w-full max-w-3xl bg-[#ffffff] p-2 text-[#0f172a] shadow-md print:shadow-none"
      style={{
        backgroundColor: "#ffffff",
        color: "#0f172a",
        colorScheme: "light",
        printColorAdjust: "exact",
        WebkitPrintColorAdjust: "exact",
      }}
    >
      <div className="certificate-frame relative overflow-hidden border-2 border-[#23235f] bg-[#ffffff] px-4 py-8 text-[#0f172a] sm:px-10 sm:py-10 print:break-inside-avoid print:px-10 print:py-10">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-1.5 border border-[#c9a227]/50"
        />
        {/* Large diagonal watermark — prints too (print CSS in
            globals.css keeps it visible with exact colour). */}
        <div
          aria-hidden="true"
          data-certificate-watermark="sample-not-valid"
          className="certificate-watermark pointer-events-none absolute inset-0 z-20 flex items-center justify-center overflow-hidden px-2"
        >
          <span
            className="max-w-full whitespace-nowrap text-center font-extrabold uppercase leading-none tracking-[0.04em]"
            style={{
              transform: "rotate(-32deg)",
              // Sized to fit fully inside the paper at every width: the
              // rotated text (~11.6em wide) stays within the container on
              // desktop (58px cap), mobile (7vw) and print (7vw of page).
              fontSize: "clamp(22px, 7vw, 58px)",
              maxWidth: "100%",
              color: "rgba(201,162,39,0.18)",
              printColorAdjust: "exact",
              WebkitPrintColorAdjust: "exact",
            }}
          >
            SAMPLE, NOT VALID
          </span>
        </div>

        {stampView && (
          <div
            aria-hidden="true"
            className={`absolute right-5 top-16 z-30 rotate-[8deg] rounded-md border-[3px] bg-[#ffffff]/85 px-3 py-1 text-lg font-extrabold tracking-[0.2em] opacity-90 sm:right-10 ${stampView.tone === "valid" ? "border-[#15803d] text-[#15803d]" : "border-[#b91c1c] text-[#b91c1c]"}`}
          >
            {stampView.text}
          </div>
        )}

        <div className="relative text-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={BRANDING.logoPath}
            alt={BRANDING.logoAlt}
            width={512}
            height={512}
            className="mx-auto h-20 w-20 rounded-3xl object-cover shadow-sm ring-1 ring-[#23235f]/15 sm:h-24 sm:w-24 print:h-16 print:w-16"
          />
          <p className="mt-4 font-serif text-xl font-bold tracking-[0.14em] text-[#23235f] sm:text-2xl">
            {BRANDING.universityName.toUpperCase()}
          </p>
          <p className="mt-1 text-sm font-semibold tracking-[0.3em] text-[#475569]">
            {BRANDING.campusName.toUpperCase()}
          </p>
          <div aria-hidden="true" className="mx-auto mt-4 h-0.5 w-28 bg-[#c9a227]" />

          <h2 className="mt-7 break-words font-serif text-[26px] font-bold leading-tight text-[#23235f] sm:text-4xl">
            {doc.title}
          </h2>

          {/certificate/i.test(doc.title) ? (
            <p className="mt-7 text-base text-[#334155] print:mt-4">This is to certify that</p>
          ) : (
            <p className="mt-7 text-base text-[#334155] print:mt-4">This letter confirms that the request of the student named below has been approved.</p>
          )}
          <p className="mt-2 break-words font-serif text-[26px] font-bold leading-tight text-[#23235f] sm:text-3xl">{printedName}</p>
          <p className="mt-2 text-sm leading-relaxed text-[#334155]">
            Registration No. <span className="font-semibold">{printedRegNo || "—"}</span>
            <span aria-hidden="true"> · </span>
            Department of <span className="font-semibold">{printedDepartment}</span>
          </p>

          {doc.body && (
            <p className="mx-auto mt-5 max-w-xl text-sm leading-relaxed text-[#334155]">
              {doc.body}
            </p>
          )}
        </div>

        <div className="relative mt-9 grid items-end gap-6 border-t border-[#e2e8f0] pt-6 sm:grid-cols-[auto_1fr]">
          <figure className="mx-auto text-center sm:mx-0">
            {qrDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={qrDataUrl}
                alt={`QR code linking to the verification page for document ${doc.verificationCode}`}
                width={320}
                height={320}
                className="h-28 w-28 bg-[#ffffff]"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center border border-dashed border-[#cbd5e1] px-2 text-center font-mono text-xs font-bold text-[#475569]">
                {doc.verificationCode}
              </div>
            )}
            <figcaption className="mt-1 text-[11px] font-semibold tracking-wide text-[#64748b]">
              SCAN TO VERIFY
            </figcaption>
          </figure>

          <dl className="space-y-1.5 text-left text-sm">
            <div>
              <dt className="inline font-semibold text-[#475569]">Verification code: </dt>
              <dd className="inline font-mono font-bold tracking-wide">{doc.verificationCode}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#475569]">Date of issue: </dt>
              <dd className="inline">{issued}</dd>
            </div>
            <div>
              <dt className="inline font-semibold text-[#475569]">Issued by: </dt>
              <dd className="inline">Department Admin / Registrar, {BRANDING.universityName}</dd>
            </div>
            <div className="break-all">
              <dt className="inline font-semibold text-[#475569]">SHA-256 fingerprint: </dt>
              <dd className="inline font-mono text-[11px] leading-snug text-[#475569]">{doc.hash}</dd>
            </div>
            {doc.signature && (
              <div className="break-all">
                <dt className="inline font-semibold text-[#475569]">HMAC-SHA256 signature: </dt>
                <dd className="inline font-mono text-[11px] leading-snug text-[#475569]">{truncateHash(doc.signature)}</dd>
              </div>
            )}
          </dl>

        </div>

        <p className="certificate-verify-note relative mt-6 rounded-lg border border-[#d9d9f2] bg-[#f0f0fa] p-3 text-left text-[13px] leading-relaxed text-[#334155]">
          <strong>How to verify this {/certificate/i.test(doc.title) ? "certificate" : "letter"}:</strong> scan the QR code, or open{" "}
          <span className="break-all font-mono font-semibold">{verifyUrl}</span> and enter the
          verification code <span className="font-mono font-semibold">{doc.verificationCode}</span>.
          No sign-in is needed. Verification recomputes the HMAC-SHA256 signature over the
          printed fields: VALID means this copy matches the CAMPUSOS demo record as signed;
          TAMPERED or REVOKED means it does not.
        </p>

      </div>
    </article>
  );
}
