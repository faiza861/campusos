import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, audit } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import { validateApplication, PROCEDURE_META, workingDayDeadline } from "@/lib/procedures";
import { attendanceSummary } from "@/lib/student-record";
import {
  CLEARANCE_ACTIVE_STATUSES,
  CLEARANCE_OFFICES,
  CLEARANCE_PENDING,
  clearanceStepView,
  clearanceSummary,
  officeForRole,
} from "@/lib/clearance";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role === "COUNSELLOR")
    return NextResponse.json({ error: "Applications are not part of the counsellor role." }, { status: 403 });
  const officerOffice = officeForRole(user.role);
  const apps = await prisma.application.findMany({
    where:
      user.role === "STUDENT"
        ? { applicantId: user.id }
        : user.role === "FACULTY"
          ? { status: "SUBMITTED" as never, applicant: { department: user.department } }
          : officerOffice
            ? // An officer sees clearance applications carrying their office's part.
              { type: "CLEARANCE_CERTIFICATE", clearanceSteps: { some: { office: officerOffice } } }
            : user.role === "ADMIN"
              ? {}
              : { id: -1 },
    include: {
      applicant: { select: { name: true, studentId: true, department: true } },
      documents: { select: { verificationCode: true, title: true } },
      clearanceSteps: { include: { officer: { select: { name: true } } }, orderBy: { id: "asc" } },
    },
    orderBy: { createdAt: "desc" },
  });
  // Officers only ever receive their own office's clearance part.
  return NextResponse.json(
    officerOffice
      ? apps.map((a) => ({ ...a, clearanceSteps: a.clearanceSteps.filter((step) => step.office === officerOffice) }))
      : apps,
  );
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "STUDENT")
    return NextResponse.json({ error: "Only students submit applications" }, { status: 403 });
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;

  // Eligibility is validated server-side against the student's own record
  // (current semester for freeze, attendance for medical condonation).
  const att = await attendanceSummary(user.id);
  const result = validateApplication(body, { semester: user.semester, attendancePct: att.pct, attendanceWarnings: att.warnings.map((w) => `${w.course} ${w.kind} ${w.pctExact}%`) });
  if ("error" in result) return NextResponse.json({ error: result.error }, { status: 400 });
  const v = result.value;

  const isClearance = v.type === "CLEARANCE_CERTIFICATE";
  // Repeated Submit clicks / concurrent submissions: the duplicate-active
  // check and the create must be atomic, otherwise five simultaneous
  // clearance submissions each pass the check and create five applications
  // (found by scripts/test-varied.mjs). Clearance creation therefore runs
  // in a transaction keyed by the student; non-clearance types keep the
  // plain create below.
  if (isClearance) {
    const outcome = await withTransaction(async (tx) => {
      const active = await tx.application.findFirst({
        where: { applicantId: user.id, type: v.type, status: { in: CLEARANCE_ACTIVE_STATUSES } },
        select: { id: true },
      });
      if (active) return { kind: "duplicate" as const, id: active.id };
      const app = await tx.application.create({
        data: {
          applicantId: user.id, type: v.type, status: CLEARANCE_PENDING,
          reason: v.reason, details: JSON.stringify(v.details),
          startDate: v.startDate, endDate: v.endDate,
          deadline: workingDayDeadline(v.deadlineDays),
          clearanceSteps: { create: CLEARANCE_OFFICES.map((office) => ({
            office, status: "PENDING", deadline: workingDayDeadline(3),
          })) },
        },
        include: { clearanceSteps: { include: { officer: { select: { name: true } } }, orderBy: { id: "asc" } } },
      });
      await auditTx(tx, user.id, user.name, "SUBMIT", "Application", app.id,
        "Clearance certificate application submitted — Library, Hostel and Accounts officers decide their own parts in parallel from their records");
      return { kind: "created" as const, app };
    }, { lockKey: `clearance:${user.id}`, maxAttempts: 8 });
    if (outcome.kind === "duplicate")
      return NextResponse.json(
        {
          error: `You already have an active clearance application (#${outcome.id}). Track its Library, Hostel and Accounts parts there; a new clearance can be submitted after that one is decided.`,
          id: outcome.id,
        },
        { status: 409 },
      );
    const app = outcome.app;
    const summary = await clearanceSummary(user.id);
    return NextResponse.json(
      {
        ok: true, id: app.id, status: app.status, type: app.type,
        chain: PROCEDURE_META[v.type].chain, deadline: app.deadline,
        clearanceSteps: app.clearanceSteps.map((step) => clearanceStepView(step, summary)),
        clearanceRecords: {
          accountsBalance: summary.accounts.balance,
          libraryIssued: summary.library.issuedCount,
          libraryFineOutstanding: summary.library.fineOutstanding,
          hostelDuesOutstanding: summary.hostel.duesOutstanding,
          allClear: summary.allClear,
        },
      },
      { status: 201 },
    );
  }

  // Clearance submission is allowed even with an unpaid balance: the
  // request exists with all three office parts visible, the Accounts part
  // shows BLOCKED from the FeeRecord, and no certificate can be issued
  // until the payment is recorded, all three offices approve and the
  // Registrar gives final approval.
  const app = await prisma.application.create({
    data: {
      applicantId: user.id,
      type: v.type,
      status: isClearance ? CLEARANCE_PENDING : "SUBMITTED",
      reason: v.reason,
      details: JSON.stringify(v.details),
      startDate: v.startDate,
      endDate: v.endDate,
      deadline: workingDayDeadline(v.deadlineDays),
      ...(isClearance
        ? {
            clearanceSteps: {
              create: CLEARANCE_OFFICES.map((office) => ({
                office,
                status: "PENDING",
                deadline: workingDayDeadline(3),
              })),
            },
          }
        : {}),
    },
    include: { clearanceSteps: { include: { officer: { select: { name: true } } }, orderBy: { id: "asc" } } },
  });
  await audit(
    user.id,
    user.name,
    "SUBMIT",
    "Application",
    app.id,
    isClearance
      ? "Clearance certificate application submitted — Library, Hostel and Accounts officers decide their own parts in parallel from their records"
      : `${PROCEDURE_META[v.type].label} application submitted — awaiting Batch Advisor / Department Faculty review`,
  );
  const summary = isClearance ? await clearanceSummary(user.id) : null;
  return NextResponse.json(
    {
      ok: true,
      id: app.id,
      status: app.status,
      type: app.type,
      chain: PROCEDURE_META[v.type].chain,
      deadline: app.deadline,
      ...(summary
        ? {
            clearanceSteps: app.clearanceSteps.map((step) => clearanceStepView(step, summary)),
            clearanceRecords: {
              accountsBalance: summary.accounts.balance,
              libraryIssued: summary.library.issuedCount,
              libraryFineOutstanding: summary.library.fineOutstanding,
              hostelDuesOutstanding: summary.hostel.duesOutstanding,
              allClear: summary.allClear,
            },
          }
        : {}),
    },
    { status: 201 },
  );
}
