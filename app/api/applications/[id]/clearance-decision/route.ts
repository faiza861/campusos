import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import { workingDayDeadline } from "@/lib/procedures";
import {
  CLEARANCE_OFFICES_APPROVED,
  CLEARANCE_PENDING,
  OFFICE_LABEL,
  clearanceStepView,
  clearanceSummary,
  isClearanceOffice,
  officeForRole,
  officeSummary,
} from "@/lib/clearance";

// One office's part of a clearance application. Only that office's officer
// may decide it: the other officers, faculty, admin (Registrar) and the
// student all get 403. APPROVE is blocked server-side (409) while the
// office's own records show an outstanding item — e.g. Accounts cannot
// approve while the FeeRecord balance is unpaid. RETURN sends the part
// back to the student with a comment and a deadline to fix it; the student
// then resubmits that part (clearance-resubmit). When all three offices
// have approved, the application moves to the Registrar.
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
  const myOffice = officeForRole(user.role);
  if (!myOffice || myOffice !== office)
    return NextResponse.json(
      {
        error: `Only the ${OFFICE_LABEL[office]} officer can decide the ${OFFICE_LABEL[office]} part of a clearance application.`,
      },
      { status: 403 },
    );
  const decision = String(body.decision || "").toUpperCase();
  if (!["APPROVE", "RETURN"].includes(decision))
    return NextResponse.json({ error: "Decision must be APPROVE or RETURN." }, { status: 400 });
  const comment = typeof body.comment === "string" ? body.comment.trim().slice(0, 500) : "";
  if (decision === "RETURN" && comment.length < 3)
    return NextResponse.json(
      { error: "Please give a comment telling the student what to fix before resubmitting this part." },
      { status: 400 },
    );
  let deadline: Date | null = null;
  if (body.deadline !== undefined && body.deadline !== null && body.deadline !== "") {
    const raw = String(body.deadline);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(raw) || Number.isNaN(Date.parse(raw)))
      return NextResponse.json({ error: "Deadline must be a date (YYYY-MM-DD)." }, { status: 400 });
    deadline = new Date(`${raw}T23:59:59`);
    if (deadline.getTime() < Date.now() - 24 * 60 * 60 * 1000)
      return NextResponse.json({ error: "Deadline cannot be in the past." }, { status: 400 });
  }

  const app = await prisma.application.findUnique({
    where: { id: Number(params.id) },
    include: { applicant: true, clearanceSteps: { orderBy: { id: "asc" } } },
  });
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (app.type !== "CLEARANCE_CERTIFICATE")
    return NextResponse.json({ error: "This is not a clearance application." }, { status: 400 });
  if (app.applicantId === user.id)
    return NextResponse.json({ error: "You cannot decide your own request." }, { status: 403 });
  if (app.status !== CLEARANCE_PENDING)
    return NextResponse.json(
      {
        error:
          app.status === CLEARANCE_OFFICES_APPROVED
            ? "All three offices have already approved; this clearance is with the Department Admin / Registrar for final approval."
            : `This clearance application is already ${app.status.toLowerCase()} and its office parts cannot be decided again.`,
      },
      { status: 409 },
    );
  const step = app.clearanceSteps.find((s) => s.office === office);
  if (!step) return NextResponse.json({ error: "Clearance part not found." }, { status: 404 });
  if (step.status === "APPROVED")
    return NextResponse.json(
      { error: `The ${OFFICE_LABEL[office]} part has already been approved.` },
      { status: 409 },
    );
  if (step.status === "RETURNED")
    return NextResponse.json(
      {
        error: `The ${OFFICE_LABEL[office]} part was returned to the student and is waiting for the student to fix it and resubmit that part.`,
      },
      { status: 409 },
    );

  // Concurrency-safe office decision: record re-check, the step's
  // status-precondition update (PENDING -> APPROVED/RETURNED), the possible
  // move to the Registrar and the audit row commit in ONE transaction
  // (serializable on Postgres, bounded retry — lib/concurrency.ts). Two
  // simultaneous decisions on the same office part cannot both win: the
  // loser updates 0 rows and gets 409.
  type ClearanceOutcome =
    | { kind: "blocked"; error: string; recordDetail: string }
    | { kind: "already-decided" }
    | {
        kind: "decided";
        status: string;
        allApproved: boolean;
        summary: Awaited<ReturnType<typeof clearanceSummary>>;
        updatedStep: Awaited<ReturnType<typeof prisma.clearanceStep.findFirstOrThrow>> & {
          officer: { name: string } | null;
        };
        steps: (Awaited<ReturnType<typeof prisma.clearanceStep.findFirstOrThrow>> & {
          officer: { name: string } | null;
        })[];
      };
  const outcome: ClearanceOutcome = await withTransaction(async (tx) => {
    const summary = await clearanceSummary(app.applicantId, tx);
    const rec = officeSummary(summary, office);
    if (decision === "APPROVE" && !rec.clear) {
      return { kind: "blocked" as const, error: rec.blockReason as string, recordDetail: rec.detail };
    }
    const claimed = await tx.clearanceStep.updateMany({
      where: { id: step.id, status: "PENDING" },
      data: {
        status: decision === "APPROVE" ? "APPROVED" : "RETURNED",
        officerId: user.id,
        comment: comment || null,
        deadline: deadline ?? (decision === "RETURN" ? workingDayDeadline(3) : step.deadline),
        decidedAt: new Date(),
      },
    });
    if (claimed.count !== 1) return { kind: "already-decided" as const };
    const steps = await tx.clearanceStep.findMany({
      where: { applicationId: app.id },
      include: { officer: { select: { name: true } } },
      orderBy: { id: "asc" },
    });
    const updatedStep = steps.find((x) => x.id === step.id) as (typeof steps)[number];
    const allApproved = steps.every((x) => x.status === "APPROVED");
    let status = app.status;
    if (allApproved) {
      const moved = await tx.application.updateMany({
        where: { id: app.id, status: CLEARANCE_PENDING },
        data: { status: CLEARANCE_OFFICES_APPROVED },
      });
      if (moved.count === 1) status = CLEARANCE_OFFICES_APPROVED;
      else {
        const current = await tx.application.findUnique({ where: { id: app.id }, select: { status: true } });
        status = current?.status ?? status;
      }
    }
    await auditTx(
      tx,
      user.id,
      user.name,
      decision === "APPROVE" ? "CLEARANCE_APPROVE" : "CLEARANCE_RETURN",
      "Application",
      app.id,
      `${OFFICE_LABEL[office]} officer ${decision === "APPROVE" ? "approved" : "returned"} the ${OFFICE_LABEL[office]} part of clearance application #${app.id} for ${app.applicant.name} (${app.applicant.studentId || ""})${comment ? `: ${comment}` : ""}${allApproved ? " — all three offices approved, now awaiting Department Admin / Registrar final approval" : ""}`,
    );
    return { kind: "decided" as const, status, allApproved, summary, updatedStep, steps };
  });
  if (outcome.kind === "blocked") {
    return NextResponse.json(
      { error: outcome.error, blocked: true, office, recordDetail: outcome.recordDetail },
      { status: 409 },
    );
  }
  if (outcome.kind === "already-decided") {
    return NextResponse.json(
      { error: `The ${OFFICE_LABEL[office]} part was already decided just now; refresh to see its current status.` },
      { status: 409 },
    );
  }
  return NextResponse.json({
    ok: true,
    status: outcome.status,
    office,
    step: clearanceStepView(outcome.updatedStep, outcome.summary),
    clearanceSteps: outcome.steps.map((x) => clearanceStepView(x, outcome.summary)),
    allOfficesApproved: outcome.allApproved,
  });
}
