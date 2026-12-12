import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { computeAnalytics, generateInsight } from "@/lib/analytics";

// Admin Office only. Every number is computed live from the database in
// lib/analytics.ts; the insight narrative may only quote `insightNumbers`
// (also returned as insight.numbers so tests can verify every figure quoted).
export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (user.role !== "ADMIN") {
    return NextResponse.json({ error: "Analytics is available to the Admin Office only." }, { status: 403 });
  }
  const analytics = await computeAnalytics();
  const insight = await generateInsight(analytics);
  return NextResponse.json({ ...analytics, insight });
}
