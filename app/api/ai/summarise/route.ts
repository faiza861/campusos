import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser } from "@/lib/auth";
import { PROMPT_VERSION } from "@/lib/ai/prompt";
import { summariseNotice } from "@/lib/ai/summarise";
// @ts-ignore - plain .mjs limiter
import { rateLimitHeaders, clientIp, LIMITS } from "@/lib/rate-limit.mjs";
// @ts-ignore - plain .mjs shared limiter
import { checkRateLimitAuto } from "@/lib/rate-limit-db.mjs";

/**
 * Summarise a notice.
 * - { noticeId }        — students and Admin (the roles that can read
 *   notices); summarises a published notice.
 * - { title, body } or { text } — Admin Office only; this is the publish
 *   preview, so students/faculty cannot use it as a general summariser.
 * Response keeps the old fields (summary / mode / offlineLabel) and adds
 * summaryMode + label so the UI can show how the summary was produced.
 */
export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { limit, windowMs } = LIMITS.aiOther();
  const rl = await checkRateLimitAuto(`ai-summarise:${user.id}:${clientIp(req)}`, limit, windowMs);
  if (!rl.ok)
    return NextResponse.json({ error: `Too many summary requests. Please wait ${rl.retryAfterSec} seconds.` }, { status: 429, headers: rateLimitHeaders(rl) });
  const b = await req.json().catch(() => ({}));

  let title = "";
  let body = "";
  if (b.noticeId !== undefined && b.noticeId !== null && b.noticeId !== "") {
    // Same audience as GET /api/notices: faculty/officers/counsellor are
    // refused notices there, so they must not read them via summarise.
    if (user.role !== "STUDENT" && user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Notices are available to students and the Admin Office." },
        { status: 403 },
      );
    }
    const notice = await prisma.notice.findUnique({ where: { id: Number(b.noticeId) } });
    if (!notice) return NextResponse.json({ error: "Notice not found." }, { status: 404 });
    title = notice.title;
    body = notice.body;
  } else {
    if (user.role !== "ADMIN") {
      return NextResponse.json(
        { error: "Only the Admin Office can preview a summary before publishing." },
        { status: 403 },
      );
    }
    title = String(b.title || "").trim().slice(0, 160);
    body = String(b.body || b.text || "").trim().slice(0, 2000);
  }
  if (body.length < 10) {
    return NextResponse.json(
      { error: "A notice body (at least 10 characters) or a noticeId is required." },
      { status: 400 },
    );
  }

  const { summary, summaryMode, model, label } = await summariseNotice(title, body);
  return NextResponse.json({
    summary,
    summaryMode,
    // Back-compat with the previous response shape.
    mode: summaryMode === "gemini" ? "gemini" : "kb-fallback",
    model,
    label,
    promptVersion: PROMPT_VERSION,
    offlineLabel: summaryMode === "auto-offline" ? label : null,
  }, { headers: rateLimitHeaders(rl) });
}
