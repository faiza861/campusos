import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, audit } from "@/lib/auth";
import { workingDayDeadline } from "@/lib/procedures";
import {
  CLEARANCE_PENDING,
  OFFICE_LABEL,
  clearanceStepView,
  clearanceSummary,
  isClearanceOffice,
} from "@/lib/clearance";

// Student resubmits one returned clearance part after fixing it (e.g. the
// fee has been paid and recorded, or the book has been returned). Only the
// owning student, only a RETURNED part; it goes back to that office's
// queue as PENDING with a fresh deadline. The officer's comment stays
// visible until the next decision replaces it.
export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const office = body.office;
  if (!isClearanceOffice(office))
    return NextResponse.json(
      { error: "Office must be one of LIBRARY, HOSTEL, ACCOUNTS." },
      { status: 400 },
    );
  const app = await prisma.application.findUnique({
    where: { id: Number(params.id) },
    include: { clearanceSteps: { orderBy: { id: "asc" } } },
  });
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (user.role !== "STUDENT" || app.applicantId !== user.id)
    return NextResponse.json(
      { error: "Only the student who submitted this clearance can resubmit a returned part." },
      { status: 403 },
    );
  if (app.type !== "CLEARANCE_CERTIFICATE" || app.status !== CLEARANCE_PENDING)
    return NextResponse.json(
      { error: "Only a returned part of an in-progress clearance application can be resubmitted." },
      { status: 409 },
    );
  const step = app.clearanceSteps.find((s) => s.office === office);
  if (!step) return NextResponse.json({ error: "Clearance part not found." }, { status: 404 });
  if (step.status !== "RETURNED")
    return NextResponse.json(
      {
        error: `The ${OFFICE_LABEL[office]} part is ${step.status.toLowerCase()}, not returned, so there is nothing to resubmit.`,
      },
      { status: 409 },
    );
  const updated = await prisma.clearanceStep.update({
    where: { id: step.id },
    data: { status: "PENDING", deadline: workingDayDeadline(3), resubmittedAt: new Date() },
    include: { officer: { select: { name: true } } },
  });
  await audit(
    user.id,
    user.name,
    "CLEARANCE_RESUBMIT",
    "Application",
    app.id,
    `Student resubmitted the returned ${OFFICE_LABEL[office]} part of clearance application #${app.id}`,
  );
  const summary = await clearanceSummary(user.id);
  return NextResponse.json({
    ok: true,
    status: app.status,
    office,
    step: clearanceStepView(updated, summary),
  });
}
