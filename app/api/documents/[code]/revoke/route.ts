import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import { isWellFormedCode, normalizeVerificationCode } from "@/lib/certificate";

// Admin-only certificate/document revocation. A revoked document
// verifies as REVOKED (public page + API) even though its signature
// still recomputes. Audit-logged with code + reason.
export const dynamic = "force-dynamic";

export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ code: string }> }) {
  const params = await paramsPromise;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN")
    return NextResponse.json({ error: "Only an administrator can revoke a document." }, { status: 403 });
  const code = normalizeVerificationCode(decodeURIComponent(params.code || ""));
  if (!isWellFormedCode(code))
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  const doc = await prisma.document.findUnique({ where: { verificationCode: code } });
  if (!doc) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (doc.revokedAt)
    return NextResponse.json({ error: "This document is already revoked.", status: "REVOKED" }, { status: 409 });
  const { reason } = await req.json().catch(() => ({}));
  const revokeReason = String(reason || "").trim().slice(0, 500);
  if (!revokeReason)
    return NextResponse.json({ error: "A reason is required to cancel a document." }, { status: 400 });
  // Concurrency-safe revocation (Stage C race): claim the document only
  // while it is still unrevoked, so parallel revoke calls cannot all
  // succeed and overwrite each other's reason/audit trail.
  // Stage 3: claim + audit row in one transaction, so a revocation
  // can never exist without its audit record (audit() alone swallows
  // errors).
  const claimed = await withTransaction(async (tx) => {
    const c = await tx.document.updateMany({
      where: { id: doc.id, revokedAt: null },
      data: { revokedAt: new Date(), revokedBy: `${user.name} (#${user.id})`, revokeReason },
    });
    if (c.count === 1)
      await auditTx(tx, user.id, user.name, "REVOKE_DOCUMENT", "Document", doc.id,
        `code=${doc.verificationCode} revoked: ${revokeReason}`);
    return c;
  });
  if (claimed.count !== 1)
    return NextResponse.json(
      { error: "This document is already revoked.", status: "REVOKED" },
      { status: 409 },
    );
  const updated = (await prisma.document.findUnique({ where: { id: doc.id } }))!;
  return NextResponse.json({
    ok: true,
    status: "REVOKED",
    code: updated.verificationCode,
    revokedAt: updated.revokedAt,
    revokedBy: updated.revokedBy,
    revokeReason: updated.revokeReason,
  });
}
