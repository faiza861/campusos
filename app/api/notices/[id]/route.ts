import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";

// Deleting a notice is an Admin Office function, like publishing one.
// Students and faculty can read notices but can never remove them.
export async function DELETE(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Only the Admin Office can delete notices." }, { status: 403 });
  }
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json({ error: "Notice not found." }, { status: 404 });
  }
  const notice = await prisma.notice.findUnique({ where: { id } });
  if (!notice) return NextResponse.json({ error: "Notice not found." }, { status: 404 });

  await withTransaction(async (tx) => {
    await tx.notice.delete({ where: { id } });
    await auditTx(tx, user.id, user.name, "DELETE_NOTICE", "Notice", notice.id, notice.title);
  });
  return NextResponse.json({ ok: true, id: notice.id, title: notice.title });
}
