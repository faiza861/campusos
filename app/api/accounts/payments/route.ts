import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";

// Accounts office fee payments. ONLY the Accounts officer may list fee
// records here or record a payment (admin, faculty, the other officers and
// students all get 403). Recording a payment updates the student's
// FeeRecord (amountPaid / status) and is audit-logged; once the balance
// reaches zero the Accounts part of a clearance application is unblocked.
function onlyAccounts(user: { role: string } | null) {
  return user?.role === "ACCOUNTS_OFFICER";
}

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!onlyAccounts(user))
    return NextResponse.json(
      { error: "Only the Accounts officer can view fee records and record fee payments." },
      { status: 403 },
    );
  const fees = await prisma.feeRecord.findMany({
    include: { user: { select: { name: true, studentId: true, department: true } } },
    orderBy: { id: "asc" },
  });
  return NextResponse.json(
    fees.map((f) => ({ ...f, balance: f.amountDue - f.amountPaid })),
  );
}

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!onlyAccounts(user))
    return NextResponse.json(
      { error: "Only the Accounts officer can record a fee payment." },
      { status: 403 },
    );
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const amount = Number(body.amount);
  if (!Number.isFinite(amount) || amount <= 0 || !Number.isInteger(amount))
    return NextResponse.json(
      { error: "Payment amount must be a positive whole number of PKR." },
      { status: 400 },
    );

  let fee = null;
  if (body.feeRecordId !== undefined && body.feeRecordId !== null && body.feeRecordId !== "") {
    fee = await prisma.feeRecord.findUnique({
      where: { id: Number(body.feeRecordId) },
      include: { user: true },
    });
  } else if (typeof body.registrationNo === "string" && body.registrationNo.trim()) {
    const student = await prisma.user.findFirst({
      where: { studentId: body.registrationNo.trim().toUpperCase(), role: "STUDENT" },
    });
    if (student) {
      fee = await prisma.feeRecord.findFirst({
        where: { userId: student.id, amountDue: { gt: 0 } },
        orderBy: { id: "desc" },
        include: { user: true },
      });
      // Prefer a record that still has a balance.
      const open = await prisma.feeRecord.findMany({
        where: { userId: student.id },
        include: { user: true },
        orderBy: { id: "desc" },
      });
      fee = open.find((f) => f.amountDue - f.amountPaid > 0) ?? fee;
    }
  }
  if (!fee)
    return NextResponse.json(
      { error: "Fee record not found. Give the fee record ID or the student's registration number." },
      { status: 404 },
    );
  const balanceBefore = fee.amountDue - fee.amountPaid;
  if (balanceBefore <= 0)
    return NextResponse.json(
      { error: `This fee record is already fully paid (balance PKR 0); no payment is due.` },
      { status: 409 },
    );
  if (amount > balanceBefore)
    return NextResponse.json(
      {
        error: `Payment of PKR ${amount.toLocaleString("en-PK")} is more than the outstanding balance of PKR ${balanceBefore.toLocaleString("en-PK")}. Record at most the outstanding balance.`,
      },
      { status: 400 },
    );

  const amountPaid = fee.amountPaid + amount;
  const balance = fee.amountDue - amountPaid;
  const status =
    balance <= 0 ? "PAID" : fee.dueDate < new Date().toISOString().slice(0, 10) ? "OVERDUE" : "PARTIAL";
  // Concurrency-safe payment (Stage C race): claim the record only if
  // amountPaid is still the value we read. Parallel payments therefore
  // cannot all record against the same balance — losers get 409 and the
  // officer re-checks the new balance before recording anything.
  const reference =
    typeof body.reference === "string" && body.reference.trim()
      ? ` Reference: ${body.reference.trim().slice(0, 120)}.`
      : "";
  const claimed = await withTransaction(async (tx) => {
    const c = await tx.feeRecord.updateMany({
      where: { id: fee.id, amountPaid: fee.amountPaid },
      data: { amountPaid, status },
    });
    if (c.count === 1)
      await auditTx(
        tx, user.id, user.name, "FEE_PAYMENT", "FeeRecord", fee.id,
        `Accounts officer recorded a fee payment of PKR ${amount.toLocaleString("en-PK")} for ${fee.user.name} (${fee.user.studentId || ""}), ${fee.semester}: paid PKR ${amountPaid.toLocaleString("en-PK")} of PKR ${fee.amountDue.toLocaleString("en-PK")}, balance PKR ${balance.toLocaleString("en-PK")} (${status}).${reference}`,
      );
    return c;
  });
  if (claimed.count !== 1)
    return NextResponse.json(
      { error: "This fee record was just updated by another payment. Please re-check the outstanding balance and try again." },
      { status: 409 },
    );
  const updated = (await prisma.feeRecord.findUnique({
    where: { id: fee.id },
    include: { user: { select: { name: true, studentId: true, department: true } } },
  }))!;
  return NextResponse.json({
    ok: true,
    feeRecord: { ...updated, balance },
    amountRecorded: amount,
    balanceBefore,
    balance,
  });
}
