import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, audit } from "@/lib/auth";
import { PROCEDURE_META, isProcedureType } from "@/lib/procedures";

// Student deletes own mistaken request. Allowed only before a final
// decision (SUBMITTED / FACULTY_APPROVED, or an in-progress clearance);
// once APPROVED (document issued)
// or REJECTED it is a final record and deletion is refused (409).
// Hard delete: the row, its approval steps and any (unissued) documents are
// removed, so it disappears from faculty/admin queues, counts and analytics.
// The audit log keeps a content-free "deleted by student" entry.
export async function DELETE(_req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const app = await prisma.application.findUnique({ where: { id: Number(params.id) } });
  if (!app) return NextResponse.json({ error: "Request not found." }, { status: 404 });
  if (user.role !== "STUDENT" || app.applicantId !== user.id)
    return NextResponse.json({ error: "Only the student who submitted a request can delete it." }, { status: 403 });
  if (!["SUBMITTED", "FACULTY_APPROVED", "CLEARANCE_PENDING", "CLEARANCE_OFFICES_APPROVED"].includes(app.status))
    return NextResponse.json(
      { error: `This request has already been ${app.status.toLowerCase()} and is part of the final record, so it cannot be deleted. Contact the Department Admin / Registrar office if you believe this is an error.` },
      { status: 409 },
    );
  const label = isProcedureType(app.type) ? PROCEDURE_META[app.type].label : app.type;
  await prisma.document.deleteMany({ where: { applicationId: app.id } });
  await prisma.application.delete({ where: { id: app.id } }); // steps cascade
  await audit(user.id, user.name, "DELETE", "Application", app.id,
    `${label} application #${app.id} deleted by the student before a final decision; removed from faculty and admin queues`);
  return NextResponse.json({ ok: true, deletedId: app.id });
}
