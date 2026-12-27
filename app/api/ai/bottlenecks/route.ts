import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionUser, sha256 } from "@/lib/auth";
import { PROMPT_VERSION } from "@/lib/ai/prompt";
import { callGemini } from "@/lib/ai/gemini";
import { computeAnalytics, inventedNumbers } from "@/lib/analytics";
// @ts-ignore - plain .mjs limiter
import { rateLimitHeaders, clientIp, LIMITS } from "@/lib/rate-limit.mjs";
// @ts-ignore - plain .mjs shared limiter
import { checkRateLimitAuto } from "@/lib/rate-limit-db.mjs";

// Admin Office only. Pending-approval monitoring whose figures come from the
// same computeAnalytics() source as /analytics and /api/analytics, so the
// bottleneck report can never disagree with the analytics dashboard.
export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "The bottleneck report is available to the Admin Office only." }, { status: 403 });
  }
  const { limit, windowMs } = LIMITS.aiOther();
  const rl = await checkRateLimitAuto(`ai-bottlenecks:${user.id}:${clientIp(req)}`, limit, windowMs);
  if (!rl.ok)
    return NextResponse.json({ error: `Too many bottleneck requests. Please wait ${rl.retryAfterSec} seconds.` }, { status: 429, headers: rateLimitHeaders(rl) });

  const a = await computeAnalytics();
  const facts = {
    topBottleneck: a.topBottleneck,
    suggestedAction: a.topBottleneck.suggestedAction,
    pendingCount: a.pending.count,
    awaitingFaculty: a.pending.awaitingFaculty,
    awaitingFinalApproval: a.pending.awaitingFinalApproval,
    olderThan3Days: a.pending.olderThan3Days,
    deadlineBreaches: a.pending.deadlineBreachCount,
    dueWithin48Hours: a.pending.dueWithin48HoursCount,
    byDepartment: a.pending.byDepartment,
    byStatus: a.byStatus,
    agingBuckets: a.pending.agingBuckets,
    oldestPending: a.pending.oldest,
    avgFinalDecisionHours: a.turnaround.finalDecision.avgHours,
    medianFinalDecisionHours: a.turnaround.finalDecision.medianHours,
  };
  // Numbers the explanation is allowed to quote (subset of insightNumbers).
  const allowedNumbers: Record<string, number> = {
    pendingCount: facts.pendingCount,
    topBottleneckCount: a.topBottleneck.count,
    awaitingFaculty: facts.awaitingFaculty,
    awaitingFinalApproval: facts.awaitingFinalApproval,
    olderThan3Days: facts.olderThan3Days,
    agingThresholdDays: 3,
    deadlineBreaches: facts.deadlineBreaches,
    dueWithin48Hours: facts.dueWithin48Hours,
    dueSoonHours: 48,
    avgFinalDecisionHours: facts.avgFinalDecisionHours,
    medianFinalDecisionHours: facts.medianFinalDecisionHours,
    ...Object.fromEntries(
      Object.entries(facts.byDepartment).map(([dept, count]) => [`pending:${dept}`, count]),
    ),
  };

  const deptText = Object.entries(facts.byDepartment)
    .map(([dept, count]) => `${dept}: ${count}`)
    .join(", ");
  const plain =
    `Top bottleneck: ${a.topBottleneck.label} (${a.topBottleneck.count} pending). Suggested action: ${a.topBottleneck.suggestedAction} ` +
    `Bottleneck report (computed from the database): ${facts.pendingCount} applications are pending ` +
    `(${facts.awaitingFaculty} awaiting faculty review, ${facts.awaitingFinalApproval} awaiting final approval), ` +
    `${facts.olderThan3Days} of them older than 3 days, ${facts.deadlineBreaches} past their deadline and ` +
    `${facts.dueWithin48Hours} due within 48 hours. Pending by department: ${deptText || "none"}. ` +
    `Decided cases took an average of ${facts.avgFinalDecisionHours} hours (median ${facts.medianFinalDecisionHours} hours). ` +
    `Recommendation: clear the oldest and deadline-breached pending requests first and remind the relevant faculty approvers.`;

  const start = Date.now();
  let explanation = plain;
  let mode = "kb-fallback";
  let model = "deterministic";
  if (process.env.GEMINI_API_KEY) {
    try {
      const g = await callGemini(
        "You are a campus operations analyst. Explain ONLY the following computed facts about pending approvals in 3 short bullet points. " +
          "Every number you write must appear exactly in the facts; do not invent, estimate or add any other number (including dates or counts of points).\n" +
          JSON.stringify(facts),
      );
      const text = g.text.trim();
      // Reject a narrative that invents figures; fall back to the exact text.
      if (text && inventedNumbers(text, allowedNumbers).length === 0) {
        explanation = text;
        model = g.model;
        mode = "gemini";
      }
    } catch {
      // Keep the deterministic explanation.
    }
  }
  await prisma.aiCallLog
    .create({
      data: {
        model,
        promptVersion: PROMPT_VERSION,
        latencyMs: Date.now() - start,
        fallbackUsed: mode === "kb-fallback",
        questionHash: sha256("bottlenecks"),
      },
    })
    .catch(() => {});

  return NextResponse.json({
    dataAsOf: a.dataAsOf,
    facts,
    explanation,
    mode,
    model,
    promptVersion: PROMPT_VERSION,
    insightNumbers: allowedNumbers,
  }, { headers: rateLimitHeaders(rl) });
}
