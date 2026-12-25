import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit, getSessionUser } from "@/lib/auth";
import { assessedStudents } from "@/lib/early-warning-server";
import { visibleCases, serializeCase, snapshotOf, assignableOwners } from "@/lib/support-cases-server";
// @ts-ignore plain JS
import { canTransition, CONTACT_KINDS, CONTACT_RESULTS } from "@/lib/support-cases.mjs";

const err = (m: string, s = 400) => NextResponse.json({ error: m }, { status: s });

export async function GET() {
  const user = await getSessionUser();
  if (!user) return err("Unauthorized", 401);
  if (user.role.endsWith("_OFFICER"))
    return err("Support cases are not part of the clearance officer role.", 403);
  const cases = await visibleCases(user);
  const owners = user.role === "ADMIN"
    ? [...await assignableOwners("Computer Science"), ...await assignableOwners("Software Engineering")]
        .filter((v, i, a) => a.findIndex((x) => x.id === v.id) === i)
    : [];
  return NextResponse.json({ cases, owners });
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return err("Unauthorized", 401);
  const body = await req.json().catch(() => ({}));
  const action = String(body.action || "");
  const caseId = Number(body.caseId);
  if (!Number.isInteger(caseId) || caseId <= 0) return err("Choose a case.");
  const c = await prisma.supportCase.findUnique({ where: { id: caseId } });
  if (!c) return err("Case not found.", 404);
  const isOwner = c.ownerId === user.id;
  const isStudent = user.role === "STUDENT" && c.studentId === user.id;

  async function finish(data: any, auditDetail: string) {
    const updated = await prisma.supportCase.update({
      where: { id: c!.id }, data,
      include: {
        student: { select: { id: true, name: true, studentId: true, department: true } },
        owner: { select: { id: true, name: true, role: true, department: true } },
        contacts: { orderBy: { createdAt: "asc" }, include: { recordedBy: { select: { name: true } } } },
        replies: { orderBy: { createdAt: "asc" } },
        legacyActions: { include: { recordedBy: { select: { name: true } } } },
      },
    });
    await audit(user!.id, user!.name, "SUPPORT_CASE", "SupportCase", c!.id, auditDetail);
    return NextResponse.json({ case: serializeCase(updated, user) });
  }

  if (action === "assign") {
    if (user.role !== "ADMIN") return err("Only the department admin can assign a case owner.", 403);
    if (!canTransition(c.status, "ASSIGNED")) return err(`A ${c.status} case cannot be assigned.`, 409);
    const ownerId = Number(body.ownerId);
    const owner = await prisma.user.findUnique({ where: { id: ownerId } });
    const ok = owner && ((owner.role === "FACULTY" && owner.department === c.department) || owner.role === "COUNSELLOR");
    if (!ok) return err("Choose a teacher from this department or the counsellor.", 400);
    return finish({ ownerId, status: "ASSIGNED" }, `Support case for student #${c.studentId} assigned to ${owner!.name}`);
  }

  if (action === "contact") {
    if (!isOwner) return err("Only the case owner can record contacts.", 403);
    const kind = String(body.kind || ""), result = String(body.result || "");
    if (!CONTACT_KINDS.includes(kind)) return err("Choose in person, phone or message.");
    if (!CONTACT_RESULTS.includes(result)) return err("Choose reached or not reached.");
    const summary = String(body.summary || "").trim().slice(0, 500);
    const privateNote = String(body.privateNote || "").trim().slice(0, 1000) || null;
    const plan = String(body.plan || "").trim().slice(0, 500) || null;
    const followRaw = String(body.followUpDate || "");
    const followUpDate = followRaw ? new Date(`${followRaw}T12:00:00Z`) : null;
    if (followRaw && Number.isNaN(followUpDate!.getTime())) return err("Choose a valid follow-up date.");
    const target = plan ? "PLAN_AGREED" : result === "REACHED" && c.status === "ASSIGNED" ? "CONTACTED" : c.status;
    if (!canTransition(c.status, target)) return err(`Cannot move a ${c.status} case to ${target}.`, 409);
    await prisma.supportContact.create({
      data: { caseId: c.id, recordedById: user.id, kind, result, summary, privateNote, plan, followUpDate },
    });
    return finish(
      { status: target, ...(plan ? { plan } : {}), ...(followUpDate ? { nextFollowUp: followUpDate } : {}) },
      `Support contact recorded (${kind}, ${result}) for case #${c.id}`,
    );
  }

  if (action === "follow-up") {
    if (!isOwner) return err("Only the case owner can do this.", 403);
    if (!canTransition(c.status, "FOLLOW_UP")) return err(`A ${c.status} case cannot move to follow-up yet.`, 409);
    const followRaw = String(body.followUpDate || "");
    const followUpDate = followRaw ? new Date(`${followRaw}T12:00:00Z`) : c.nextFollowUp;
    if (followRaw && Number.isNaN(new Date(followUpDate as any).getTime())) return err("Choose a valid follow-up date.");
    return finish({ status: "FOLLOW_UP", nextFollowUp: followUpDate }, `Support case #${c.id} moved to follow-up`);
  }

  if (action === "close") {
    if (!isOwner && user.role !== "ADMIN") return err("Only the case owner or department admin can close a case.", 403);
    if (!canTransition(c.status, "CLOSED")) return err(`A ${c.status} case cannot be closed yet — agree a plan and follow up first.`, 409);
    const outcome = String(body.outcome || "").trim().slice(0, 500);
    if (!outcome) return err("Record the outcome to close the case.");
    const [now] = await assessedStudents({ id: c.studentId });
    return finish(
      { status: "CLOSED", outcome, closedAt: new Date(), openKey: null, closedSnapshot: now ? snapshotOf(now) : "" },
      `Support case #${c.id} closed with outcome recorded`,
    );
  }

  if (action === "reply" || action === "confirm") {
    if (!isStudent) return err("Only the student can reply to their own case.", 403);
    if (c.status === "CLOSED") return err("This case is closed.", 409);
    const message = action === "confirm"
      ? "I confirm the meeting / plan. Thank you."
      : String(body.message || "").trim().slice(0, 500);
    if (!message) return err("Write a short reply.");
    await prisma.supportReply.create({ data: { caseId: c.id, studentId: user.id, kind: action.toUpperCase(), message } });
    return finish({}, `Student replied to support case #${c.id}`);
  }

  return err("Unknown action.");
}
