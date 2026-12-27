import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { auditTx, withTransaction } from "@/lib/concurrency";
import { summariseNotice, summaryLabel } from "@/lib/ai/summarise";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!["STUDENT", "ADMIN"].includes(user.role))
    return NextResponse.json({ error: "Notices are for students; Admin publishes them." }, { status: 403 });
  const notices = await prisma.notice.findMany({ orderBy: { createdAt: "desc" }, take: 50 });
  return NextResponse.json(
    notices.map((n) => ({ ...n, summaryLabel: summaryLabel(n.summaryMode) })),
  );
}

// Publishing notices is an Admin Office function. Students and faculty read notices.
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") return NextResponse.json({ error: "Only the Admin Office can publish notices." }, { status: 403 });
  const b = await req.json().catch(() => ({}));
  const title = String(b.title || "").trim().slice(0, 160);
  const body = String(b.body || "").trim().slice(0, 2000);
  const category = String(b.category || "General").trim().slice(0, 40) || "General";
  if (title.length < 3 || body.length < 10) return NextResponse.json({ error: "A title and a notice body (at least 10 characters) are required." }, { status: 400 });

  // Summary shown on the notices list. If the admin previewed one via
  // /api/ai/summarise and sends it back, store it as approved (that call was
  // already AiCallLog-ed at preview time); otherwise generate it here —
  // Gemini when a key is configured, labelled extractive fallback otherwise.
  let aiSummary: string;
  let summaryMode: string;
  const previewed = typeof b.summary === "string" ? b.summary.trim() : "";
  if (previewed) {
    if (previewed.length > 400) {
      return NextResponse.json({ error: "The summary must be 400 characters or fewer. Generate a new preview or shorten it." }, { status: 400 });
    }
    aiSummary = previewed;
    summaryMode = b.summaryMode === "gemini" ? "gemini" : "auto-offline";
  } else {
    const generated = await summariseNotice(title, body);
    aiSummary = generated.summary;
    summaryMode = generated.summaryMode;
  }

  const notice = await withTransaction(async (tx) => {
    const n = await tx.notice.create({ data: { title, body, category, aiSummary, summaryMode } });
    await auditTx(tx, user.id, user.name, "PUBLISH_NOTICE", "Notice", n.id, title);
    return n;
  });
  return NextResponse.json(
    {
      ok: true,
      id: notice.id,
      title: notice.title,
      body: notice.body,
      category: notice.category,
      aiSummary: notice.aiSummary,
      summaryMode: notice.summaryMode,
      summaryLabel: summaryLabel(notice.summaryMode),
      createdAt: notice.createdAt,
    },
    { status: 201 },
  );
}
