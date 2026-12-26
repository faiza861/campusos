// Unit tests for the Admin trends chart series builder (lib/trends.mjs).
// Run: node scripts/test-trends.mjs
// Pure functions only — no database, no server, no secrets.
import { pktWeekStart, buildWeeklyTrends, monotonePath } from "../lib/trends.mjs";

let pass = 0, fail = 0;
function check(name, ok, extra = "") {
  console.log(`${ok ? "PASS" : "FAIL"} — ${name}${extra ? " — " + extra : ""}`);
  ok ? pass++ : fail++;
}

// Pakistan time is UTC+5. Sunday 23:30 PKT = 18:30 UTC Sunday;
// Monday 00:30 PKT = 19:30 UTC Sunday. They must fall in different weeks.
// 2026-12-13 is a Sunday, 2026-12-14 a Monday.
check("timezone: Sunday 23:30 PKT belongs to week of Mon 7 Dec",
  pktWeekStart("2026-12-13T18:30:00Z") === "2026-12-07", pktWeekStart("2026-12-13T18:30:00Z"));
check("timezone: Monday 00:30 PKT belongs to week of Mon 14 Dec",
  pktWeekStart("2026-12-13T19:30:00Z") === "2026-12-14", pktWeekStart("2026-12-13T19:30:00Z"));

// Empty database: one actual week (current, zeros) + forecast weeks after.
{
  const t = buildWeeklyTrends({ submittedAt: [], approvedAt: [], forecast: [40, 44], now: "2026-12-16T10:00:00Z" });
  check("empty database: current week shown as 0/0, forecast continues after",
    t.weeks.length === 3 && t.weeks[0].weekStart === "2026-12-14" &&
    t.weeks[0].applications === 0 && t.weeks[0].approvals === 0 &&
    t.weeks[1].isForecast && t.weeks[1].forecast === 40 && t.weeks[2].forecast === 44 &&
    t.totals.applications === 0 && t.totals.forecastPeak === 44,
    JSON.stringify(t.weeks));
}

// One week of activity.
{
  const t = buildWeeklyTrends({
    submittedAt: ["2026-12-15T05:00:00Z", "2026-12-16T05:00:00Z"],
    approvedAt: ["2026-12-17T05:00:00Z"],
    forecast: [],
    now: "2026-12-18T10:00:00Z",
  });
  check("one week: counts bucketed into that Monday week",
    t.weeks.length === 1 && t.weeks[0].applications === 2 && t.weeks[0].approvals === 1 &&
    t.totals.applications === 2 && t.totals.approvals === 1);
}

// Zero-activity week between active weeks appears as 0, not skipped.
{
  const t = buildWeeklyTrends({
    submittedAt: ["2026-11-30T05:00:00Z", "2026-12-14T05:00:00Z"],
    approvedAt: [],
    forecast: [10],
    now: "2026-12-16T10:00:00Z",
  });
  check("zero week: middle week present with 0",
    t.weeks.length === 4 && t.weeks[1].weekStart === "2026-12-07" && t.weeks[1].applications === 0 &&
    t.weeks[3].isForecast && t.weeks[3].weekStart === "2026-12-21",
    JSON.stringify(t.weeks.map((w) => [w.weekStart, w.applications, w.forecast])));
}

// Week crossing a month boundary: Mon 30 Nov 2026 week contains 1-6 Dec.
{
  const t = buildWeeklyTrends({
    submittedAt: ["2026-12-02T05:00:00Z", "2026-12-05T05:00:00Z"],
    approvedAt: ["2026-12-06T18:30:00Z"], // Sunday 23:30 PKT, same week
    forecast: [],
    now: "2026-12-06T19:00:00Z", // Monday 00:00 PKT 7 Dec
  });
  check("month-crossing week: Nov 30 week holds early-December activity, then current week 0",
    t.weeks.length === 2 && t.weeks[0].weekStart === "2026-11-30" && t.weeks[0].label === "30 Nov" &&
    t.weeks[0].applications === 2 && t.weeks[0].approvals === 1 &&
    t.weeks[1].weekStart === "2026-12-07" && t.weeks[1].applications === 0,
    JSON.stringify(t.weeks));
}

// Chart values equal card numbers: totals are the sums of the chart weeks,
// and forecast values pass through unchanged (peak matches).
{
  const forecast = [44, 47, 52, 49];
  const t = buildWeeklyTrends({
    submittedAt: ["2026-12-01T05:00:00Z", "2026-12-08T05:00:00Z", "2026-12-15T05:00:00Z", "2026-12-15T06:00:00Z"],
    approvedAt: ["2026-12-09T05:00:00Z", "2026-12-16T05:00:00Z"],
    forecast,
    now: "2026-12-18T10:00:00Z",
  });
  const sumApps = t.weeks.reduce((s, w) => s + (w.applications ?? 0), 0);
  const sumApprovals = t.weeks.reduce((s, w) => s + (w.approvals ?? 0), 0);
  check("chart = cards: totals equal sum of chart weeks, forecast unchanged",
    t.totals.applications === sumApps && sumApps === 4 &&
    t.totals.approvals === sumApprovals && sumApprovals === 2 &&
    t.weeks.filter((w) => w.isForecast).map((w) => w.forecast).join(",") === forecast.join(",") &&
    t.totals.forecastPeak === Math.max(...forecast));
}

// Monotone interpolation: control points stay within each segment's y-range,
// so the curve cannot overshoot above the data or dip below zero.
{
  const pts = [
    { x: 0, y: 100 }, { x: 10, y: 100 }, { x: 20, y: 20 },
    { x: 30, y: 20 }, { x: 40, y: 90 }, { x: 50, y: 90 },
  ];
  const d = monotonePath(pts);
  const nums = [...d.matchAll(/-?\d+(?:\.\d+)?/g)].map((m) => Number(m[0]));
  const ys = nums.filter((_, i) => i % 2 === 1);
  check("monotone path: passes through points, no overshoot beyond data range",
    d.startsWith("M 0 100") && d.includes("50 90") &&
    Math.min(...ys) >= 20 && Math.max(...ys) <= 100, d);
  check("monotone path: single point and empty input are safe",
    monotonePath([{ x: 5, y: 6 }]) === "M 5 6" && monotonePath([]) === "");
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
