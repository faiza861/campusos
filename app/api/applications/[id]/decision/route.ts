import { NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import { signDocument } from "@/lib/document-signing";
import { PROCEDURE_META, isProcedureType } from "@/lib/procedures";
import { documentFor } from "@/lib/documents";
import {
  CLEARANCE_OFFICES_APPROVED,
  CLEARANCE_PENDING,
  clearanceSummary,
  officeForRole,
} from "@/lib/clearance";

function code(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let s = "";
  for (let i = 0; i < 6; i++) s += chars[crypto.randomInt(chars.length)];
  return `CMP-${s}`;
}

// Two-step named chain for non-clearance procedures:
//   SUBMITTED --Batch Advisor / Department Faculty--> FACULTY_APPROVED
//             --Department Admin / Registrar------> APPROVED (or REJECTED at either step)
// Clearance instead runs Library/Hostel/Accounts in parallel (see
// clearance-decision route); this route then only accepts the Registrar's
// final decision once all three offices have approved, re-checking the
// records so an unpaid balance can never produce a certificate.
// Final approval automatically generates the digitally verifiable
// document for every type (QR link code + HMAC-SHA256 signature over
// the printed fields). Faculty review is
// routed by department: only the student's own department faculty may decide.
export async function POST(req: Request, { params: paramsPromise }: { params: Promise<{ id: string }> }) {
  const params = await paramsPromise;
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const app = await prisma.application.findUnique({
    where: { id: Number(params.id) },
    include: { applicant: true, clearanceSteps: true },
  });
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  if (app.applicantId === user.id)
    return NextResponse.json({ error: "You cannot approve or reject your own request." }, { status: 403 });
  const { decision, comment } = await req.json().catch(() => ({}));
  if (!["APPROVE", "REJECT"].includes(decision))
    return NextResponse.json({ error: "Invalid decision" }, { status: 400 });

  // Department routing: only the Batch Advisor / Department Faculty of the
  // student's own department may review (step 1).
  if (user.role === "FACULTY" && app.status === "SUBMITTED" && user.department !== app.applicant.department)
    return NextResponse.json(
      { error: `This application belongs to the Department of ${app.applicant.department} and is routed to its Batch Advisor / Department Faculty. Your department is ${user.department}.` },
      { status: 403 },
    );

  const isClearance = app.type === "CLEARANCE_CERTIFICATE";
  if (isClearance && officeForRole(user.role))
    return NextResponse.json(
      { error: "Officers decide only their own office part of a clearance application (Library / Hostel / Accounts queue), not the Registrar final approval." },
      { status: 403 },
    );
  if (isClearance && user.role === "FACULTY")
    return NextResponse.json(
      { error: "Clearance is decided by the Library, Hostel and Accounts officers from their records, then the Department Admin / Registrar. Faculty do not decide clearance applications." },
      { status: 403 },
    );
  if (isClearance && user.role === "ADMIN" && app.status === CLEARANCE_PENDING)
    return NextResponse.json(
      {
        error:
          "The Registrar cannot give final approval yet: the Library, Hostel and Accounts officers must each approve their own part first. No clearance certificate can be issued before that (an unpaid fee balance blocks the Accounts part).",
      },
      { status: 403 },
    );
  if (isClearance && decision === "APPROVE") {
    // Defence in depth: even after all three offices approved, re-check
    // the records at final approval. Any outstanding item (above all an
    // unpaid fee balance) blocks the certificate.
    const allApproved =
      app.clearanceSteps.length === 3 && app.clearanceSteps.every((s) => s.status === "APPROVED");
    const summary = await clearanceSummary(app.applicantId);
    if (!allApproved || !summary.allClear) {
      const reasons = [summary.accounts, summary.library, summary.hostel]
        .filter((o) => !o.clear)
        .map((o) => o.blockReason)
        .join(" ");
      return NextResponse.json(
        {
          error: `Clearance certificate blocked: ${reasons || "not all three offices have approved."}`,
          blocked: true,
        },
        { status: 409 },
      );
    }
  }

  let newStatus: string | null = null;
  let stepName = "";
  if (isClearance && user.role === "ADMIN" && app.status === CLEARANCE_OFFICES_APPROVED) {
    newStatus = decision === "APPROVE" ? "APPROVED" : "REJECTED";
    stepName = "Department Admin / Registrar final approval (after Library, Hostel and Accounts clearance)";
  } else if (!isClearance && user.role === "FACULTY" && app.status === "SUBMITTED") {
    newStatus = decision === "APPROVE" ? "FACULTY_APPROVED" : "REJECTED";
    stepName = "Batch Advisor / Department Faculty review";
  } else if (!isClearance && user.role === "ADMIN" && app.status === "FACULTY_APPROVED") {
    newStatus = decision === "APPROVE" ? "APPROVED" : "REJECTED";
    stepName = "Department Admin / Registrar final approval";
  } else {
    return NextResponse.json(
      {
        error:
          app.status === CLEARANCE_PENDING
            ? "This clearance application is with the Library, Hostel and Accounts officers; the Department Admin / Registrar can only decide after all three approve."
            : app.status === CLEARANCE_OFFICES_APPROVED
              ? "All three offices have approved this clearance; it is awaiting Department Admin / Registrar final approval."
              : app.status === "SUBMITTED"
            ? "This application is awaiting Batch Advisor / Department Faculty review (step 1); the Department Admin / Registrar can only decide after that."
            : app.status === "FACULTY_APPROVED"
              ? "This application has passed Batch Advisor / Department Faculty review and is awaiting Department Admin / Registrar final approval (step 2)."
              : `This application is already ${app.status.toLowerCase()} and cannot be decided again.`,
      },
      // Already finally decided = conflict (409); wrong stage/role = 403.
      { status: app.status === "APPROVED" || app.status === "REJECTED" ? 409 : 403 },
    );
  }

  // Concurrency-safe decision: the status change is a precondition update
  // (updateMany where status = the expected pre-decision status) inside one
  // transaction with the approval step, audit rows and any issued document.
  // Two simultaneous approve/reject calls therefore cannot both win — the
  // loser updates 0 rows and gets 409. On Postgres the transaction is
  // serializable with bounded retry (lib/concurrency.ts).
  const expectedStatus = app.status;
  const label = isProcedureType(app.type) ? PROCEDURE_META[app.type].label : app.type;
  type DecisionOutcome =
    | { kind: "decided"; status: string; verificationCode?: string; documentTitle?: string }
    | { kind: "already-decided" }
    | { kind: "blocked"; error: string };
  const outcome: DecisionOutcome = await withTransaction(async (tx) => {
    if (isClearance && decision === "APPROVE") {
      // Re-check the office records inside the transaction, atomically with
      // the decision, so a balance appearing after the pre-check still blocks.
      const steps = await tx.clearanceStep.findMany({ where: { applicationId: app.id } });
      const allApproved = steps.length === 3 && steps.every((x) => x.status === "APPROVED");
      const summary = await clearanceSummary(app.applicantId, tx);
      if (!allApproved || !summary.allClear) {
        const reasons = [summary.accounts, summary.library, summary.hostel]
          .filter((o) => !o.clear)
          .map((o) => o.blockReason)
          .join(" ");
        return {
          kind: "blocked" as const,
          error: `Clearance certificate blocked: ${reasons || "not all three offices have approved."}`,
        };
      }
    }
    const claimed = await tx.application.updateMany({
      where: { id: app.id, status: expectedStatus },
      data: { status: newStatus as never },
    });
    if (claimed.count !== 1) return { kind: "already-decided" as const };
    await tx.approvalStep.create({
      data: {
        applicationId: app.id,
        approverId: user.id,
        role: user.role,
        decision,
        comment: comment ? String(comment).slice(0, 500) : null,
      },
    });
    await auditTx(
      tx,
      user.id,
      user.name,
      decision,
      "Application",
      app.id,
      `${stepName}: ${decision === "APPROVE" ? "approved" : "rejected"} ${label} application`,
    );
    // Final approval automatically generates the verifiable digital
    // document for EVERY request type (certificate or approval letter),
    // storing the printed fields and signing them with CERT_SECRET.
    let verificationCode: string | undefined;
    let documentTitle: string | undefined;
    if (newStatus === "APPROVED") {
      verificationCode = code();
      const issuedAt = new Date();
      const spec = documentFor(app, app.applicant, issuedAt.toISOString().slice(0, 10));
      documentTitle = spec.title;
      const printed = {
        verificationCode,
        printedName: app.applicant.name,
        printedRegNo: app.applicant.studentId || "",
        printedDepartment: app.applicant.department,
        title: spec.title,
        body: spec.body,
        issuedAt,
      };
      const { hash, signature } = signDocument(printed);
      await tx.document.create({
        data: {
          applicationId: app.id,
          holderId: app.applicantId,
          type: spec.type,
          title: spec.title,
          verificationCode,
          printedName: printed.printedName,
          printedRegNo: printed.printedRegNo,
          printedDepartment: printed.printedDepartment,
          hash,
          signature,
          body: spec.body,
          createdAt: issuedAt,
        },
      });
      await auditTx(
        tx,
        user.id,
        user.name,
        "ISSUE_DOCUMENT",
        "Document",
        undefined,
        `${spec.title} ${verificationCode} automatically generated for ${app.applicant.name} (${app.applicant.studentId || ""}) on final approval`,
      );
    }
    return { kind: "decided" as const, status: newStatus as string, verificationCode, documentTitle };
  });
  if (outcome.kind === "already-decided") {
    return NextResponse.json(
      { error: "This application was already decided by another approver just now; refresh to see the current status." },
      { status: 409 },
    );
  }
  if (outcome.kind === "blocked") {
    return NextResponse.json({ error: outcome.error, blocked: true }, { status: 409 });
  }
  return NextResponse.json({
    ok: true,
    status: outcome.status,
    verificationCode: outcome.verificationCode,
    documentTitle: outcome.documentTitle,
  });
}
