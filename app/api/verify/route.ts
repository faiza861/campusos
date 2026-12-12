import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/auth";
import { isWellFormedCode, normalizeVerificationCode } from "@/lib/certificate";
import { evaluateDocument } from "@/lib/document-signing";

// Public certificate verification — no sign-in required.
// The HMAC-SHA256 signature is recomputed over the stored printed
// fields (code, name, reg no, department, title, body, issue date):
//   GET /api/verify?code=CMP-XXXXXX
//   -> 200 { valid: true,  status: "VALID",    ...printed fields }
//   -> 200 { valid: false, status: "TAMPERED", ... } signature mismatch
//   -> 200 { valid: false, status: "REVOKED",  ... } admin-revoked
//   -> 404 { valid: false, status: "NOT_FOUND", code }
//   -> 400 { valid: false, error }           (no code supplied)
// VALID means the printed fields match the CAMPUSOS demo record as
// signed. Minimal disclosure: only fields printed on the document.
// Every attempt is audit-logged (code + result only, no IP).
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const code = normalizeVerificationCode(new URL(req.url).searchParams.get("code"));

  if (!code) {
    await audit(null, "Public verification", "VERIFY_CERTIFICATE", "Document", undefined,
      "code=(missing) result=MISSING via API");
    return NextResponse.json({ valid: false, status: "NOT_FOUND", error: "code required" }, { status: 400 });
  }

  if (!isWellFormedCode(code)) {
    await audit(null, "Public verification", "VERIFY_CERTIFICATE", "Document", undefined,
      `code=${code.slice(0, 32)} result=INVALID_FORMAT via API`);
    return NextResponse.json({ valid: false, status: "NOT_FOUND", code }, { status: 404 });
  }

  const doc = await prisma.document.findUnique({
    where: { verificationCode: code },
    include: { holder: { select: { name: true, studentId: true, department: true } } },
  });

  if (!doc) {
    await audit(null, "Public verification", "VERIFY_CERTIFICATE", "Document", undefined,
      `code=${code} result=NOT_FOUND via API`);
    return NextResponse.json({ valid: false, status: "NOT_FOUND", code }, { status: 404 });
  }

  const status = evaluateDocument({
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
  });
  await audit(null, "Public verification", "VERIFY_CERTIFICATE", "Document", doc.id,
    `code=${doc.verificationCode} result=${status} via API`);
  return NextResponse.json({
    valid: status === "VALID",
    status,
    message:
      status === "VALID"
        ? "VALID — this document matches the CAMPUSOS demo record as signed."
        : status === "TAMPERED"
          ? "TAMPERED — the printed fields do not match the HMAC-SHA256 signature on the CAMPUSOS demo record."
          : "REVOKED — this document was revoked by an administrator and no longer matches the CAMPUSOS demo record as a current document.",
    code: doc.verificationCode,
    holder: doc.printedName || doc.holder.name,
    studentId: doc.printedRegNo || doc.holder.studentId,
    department: doc.printedDepartment || doc.holder.department,
    title: doc.title,
    body: doc.body,
    hash: doc.hash,
    signature: doc.signature,
    issued: doc.createdAt,
    revokedAt: doc.revokedAt,
    revokeReason: doc.revokeReason,
  });
}
