import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { audit, getSessionUser } from "@/lib/auth";

// Stage 4: faculty record a support action (meeting / message / extra
// class) for a student in their OWN department who needs support. The
// student can see the action on their dashboard. No fee data is read
// or returned here. Stage 5 support cases will extend SupportAction.
const SUPPORT_ACTION_KINDS = ["MEETING", "MESSAGE", "EXTRA_CLASS"] as const;
const SUPPORT_ACTION_LABEL: Record<string, string> = {
  MEETING: "Meeting",
  MESSAGE: "Message",
  EXTRA_CLASS: "Extra class",
};

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "FACULTY") {
    return NextResponse.json({ error: "Only faculty can record a support action." }, { status: 403 });
  }
  const body = await req.json().catch(() => ({}));
  const studentId = Number(body.studentId);
  const kind = String(body.kind || "");
  const note = String(body.note || "").trim();
  const dateRaw = String(body.date || "");
  if (!Number.isInteger(studentId) || studentId <= 0) {
    return NextResponse.json({ error: "Choose a student." }, { status: 400 });
  }
  if (!(SUPPORT_ACTION_KINDS as readonly string[]).includes(kind)) {
    return NextResponse.json({ error: "Choose meeting, message or extra class." }, { status: 400 });
  }
  if (!note || note.length > 500) {
    return NextResponse.json({ error: "Add a short note (up to 500 characters)." }, { status: 400 });
  }
  const actionDate = new Date(`${dateRaw}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateRaw) || Number.isNaN(actionDate.getTime())) {
    return NextResponse.json({ error: "Choose a valid date." }, { status: 400 });
  }
  if (actionDate.getTime() > Date.now() + 24 * 60 * 60 * 1000) {
    return NextResponse.json({ error: "The support action date cannot be in the future." }, { status: 400 });
  }
  const student = await prisma.user.findUnique({ where: { id: studentId } });
  if (!student || student.role !== "STUDENT") {
    return NextResponse.json({ error: "Student not found." }, { status: 404 });
  }
  if (student.department !== user.department) {
    return NextResponse.json(
      { error: "You can only record support actions for students in your own department." },
      { status: 403 },
    );
  }
  const action = await prisma.supportAction.create({
    data: { studentId: student.id, recordedById: user.id, kind, note, actionDate },
  });
  await audit(
    user.id,
    user.name,
    "SUPPORT_ACTION",
    "User",
    student.id,
    `${SUPPORT_ACTION_LABEL[kind]} recorded for ${student.name} (${student.studentId || student.email}): ${note}`,
  );
  return NextResponse.json(
    {
      id: action.id,
      studentId: action.studentId,
      kind: action.kind,
      kindLabel: SUPPORT_ACTION_LABEL[action.kind],
      note: action.note,
      actionDate: action.actionDate.toISOString(),
      recordedBy: user.name,
    },
    { status: 201 },
  );
}
