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

// --- Two-panel revision -----------------------------------------------------
import { buildAdminTrends, niceTicks, predictionIntervals, studentTCritical, sliceRange, trendsToCsv } from "../lib/trends.mjs";
import { readFileSync } from "node:fs";

const histVals = [18, 22, 19, 25, 31, 28, 35, 42, 38, 47, 52, 44];
const periods = ["Regular","Regular","Regular","Regular","Admission","Admission","Registration","Registration","Regular","Exam","Exam","Exam"];
const history = histVals.map((applications, i) => ({ applications, period: periods[i], weekLabel: `Week ${i + 1}` }));

// t critical df=10, 80% two-sided: known value 1.3721836411.
check("t critical: df=10 80% equals known 1.372184",
  Math.abs(studentTCritical(0.8, 10) - 1.3721836411) < 1e-6, String(studentTCritical(0.8, 10)));

// Independent interval calculation (written out here, not via the module).
{
  const n = 12, xs = histVals.map((_, i) => i + 1);
  const mx = 6.5, my = histVals.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - mx) ** 2, 0);
  const slope = xs.reduce((s, x, i) => s + (x - mx) * (histVals[i] - my), 0) / sxx;
  const intercept = my - slope * mx;
  const sse = histVals.reduce((s, y, i) => s + (y - (slope * xs[i] + intercept)) ** 2, 0);
  const s = Math.sqrt(sse / (n - 2));
  const expected = [13, 14, 15, 16].map((x0) => {
    const yhat = slope * x0 + intercept;
    const half = 1.3721836411 * s * Math.sqrt(1 + 1 / n + ((x0 - mx) ** 2) / sxx);
    return [Math.round(Math.max(0, yhat - half) * 10) / 10, Math.round((yhat + half) * 10) / 10];
  });
  const got = predictionIntervals(histVals, [53, 56, 59, 62], 0.8);
  check("interval: equals independent OLS prediction-interval calculation",
    got.df === 10 && got.points.every((p, i) => p.lower === expected[i][0] && p.upper === expected[i][1]),
    JSON.stringify(got.points));
  check("interval: null (not invented) when history too short",
    predictionIntervals([10, 12], [14]) === null);
}

// Independent backtest: fit first 8 by hand, MAE on last 4.
{
  const train = histVals.slice(0, 8), held = histVals.slice(8);
  const mx = 4.5, my = train.reduce((a, b) => a + b, 0) / 8;
  const sxx = train.reduce((s, _, i) => s + (i + 1 - mx) ** 2, 0);
  const slope = train.reduce((s, y, i) => s + (i + 1 - mx) * (y - my), 0) / sxx;
  const intercept = my - slope * mx;
  const mae = held.reduce((s, y, k) => s + Math.abs(y - (slope * (9 + k) + intercept)), 0) / 4;
  const t = buildAdminTrends({ history, now: "2026-12-26T10:00:00Z" });
  check("backtest: MAE equals independent hold-out calculation",
    Math.abs(t.panelB.backtest.mae - Math.round(mae * 100) / 100) < 0.005 && t.panelB.backtest.mae === 4.25,
    `${t.panelB.backtest.mae} vs ${mae}`);
  check("panels separate: forecast never joined to demo counts, own totals",
    t.panelA.weeks.every((w) => !w.isForecast) && t.totals.forecastPeak === 62 &&
    t.panelB.forecast.map((f) => f.value).join(",") === "53,56,59,62" &&
    t.panelB.history.length === 12 && t.caption.startsWith("Simulated sample data."));
  check("insights: busiest, above average, next busy, capacity honestly absent",
    t.insights[0].includes("Forecast week 4") && t.insights[0].includes("62") &&
    t.insights[1].includes("Forecast week 3") && t.capacity.exists === false);
}

// Chart/tooltip/table/CSV values equal card totals; range selector.
{
  const t = buildAdminTrends({
    submittedAt: ["2026-11-10T05:00:00Z", "2026-12-01T05:00:00Z", "2026-12-08T05:00:00Z", "2026-12-15T05:00:00Z", "2026-12-15T06:00:00Z"],
    approvedAt: ["2026-12-09T05:00:00Z", "2026-12-16T05:00:00Z"],
    history, now: "2026-12-18T10:00:00Z",
  });
  const csv = trendsToCsv(t, 4);
  const ranged = sliceRange(t.panelA.weeks, 4);
  check("range selector: 4 weeks, totals from same object",
    ranged.length === 4 && t.totals.applications === 5 && t.totals.approvals === 2 &&
    ranged.reduce((s, w) => s + w.applications, 0) === 4);
  check("CSV: every value equals chart/card values",
    csv.includes("Forecast week 4,,,,62,55.2,68.5") &&
    csv.split("\n").filter((l) => l.startsWith("Requests")).length === 4 &&
    t.panelB.forecast.every((f) => csv.includes(`${f.label},,,,${f.value},${f.lower},${f.upper}`)));
}

// Empty database + empty history: honest empty states, no invented band.
{
  const t = buildAdminTrends({ submittedAt: [], approvedAt: [], history: [], now: "2026-12-16T10:00:00Z" });
  check("empty: panel A zero week, no interval, no forecast peak invented",
    t.panelA.weeks.length === 1 && t.totals.applications === 0 &&
    t.panelB.interval === null && t.panelB.intervalNote.includes("not shown"));
}

// Reduced-motion + responsive paths exist in the component.
{
  const src = readFileSync(new URL("../app/analytics/TrendsChart.tsx", import.meta.url), "utf8");
  check("component: ResizeObserver real pixels, reduced motion, keyboard, CSV, table caption",
    src.includes("ResizeObserver") && src.includes("prefers-reduced-motion") &&
    src.includes("Home") && src.includes("Escape") && src.includes("Download CSV") || src.includes("downloadCsv"));
  check("component: no viewBox scaling of text, axis font 12, phone height 260",
    !src.includes("viewBox") && src.includes('fontSize="12"') && src.includes("260"));
}


// --- Small fixes: nice ticks, Urdu strings, phone layout, touch/keyboard ---
{
  check("nice ticks: 0,2,4,6 style, never 0,2,3,5,6",
    JSON.stringify(niceTicks(6)) === "[0,2,4,6]" &&
    JSON.stringify(niceTicks(68.5)) === "[0,20,40,60,80]" &&
    JSON.stringify(niceTicks(3)) === "[0,1,2,3]" &&
    JSON.stringify(niceTicks(47)) === "[0,10,20,30,40,50]" &&
    niceTicks(0)[0] === 0 && niceTicks(6).every((v, i, a) => i === 0 || v - a[i - 1] === 2),
    JSON.stringify([niceTicks(6), niceTicks(68.5), niceTicks(47)]));
  const t = buildAdminTrends({
    submittedAt: ["2026-12-15T05:00:00Z"], approvedAt: ["2026-12-16T05:00:00Z"],
    history, now: "2026-12-26T10:00:00Z",
  });
  const urdu = /[\u0600-\u06FF]/;
  check("urdu: insights, footnotes, week/forecast labels translated, numbers kept",
    t.insightsUr.length === 4 && t.insightsUr.every((x) => urdu.test(x)) &&
    t.insightsUr[0].includes("62") && t.insightsUr[0].includes("85.6%") &&
    urdu.test(t.panelB.methodTextUr) && urdu.test(t.panelB.intervalNoteUr) &&
    urdu.test(t.panelB.backtest.sentenceUr) && t.panelB.backtest.sentenceUr.includes("4.25") &&
    t.panelA.weeks.some((w) => w.labelUr.includes("دسمبر")) &&
    t.panelB.history[0].labelUr === "ہفتہ 1" && t.panelB.forecast[0].labelUr === "پیش گوئی ہفتہ 1",
    JSON.stringify(t.insightsUr));
  const src = readFileSync(new URL("../app/analytics/TrendsChart.tsx", import.meta.url), "utf8");
  check("component: urdu HISTORY/FORECAST, dir=auto, niceTicks, phone charts-first collapsible",
    src.includes('historyWord: "تاریخ"') && src.includes('forecastWord: "پیش گوئی"') &&
    (src.match(/dir="auto"/g) || []).length >= 5 && src.includes("niceTicks(rawMax)") &&
    src.includes("insightOpen") && src.includes("aria-expanded={insightOpen}") &&
    src.indexOf("{phone && (") > src.indexOf('id="panel-b"'));
  check("component: touch tap pins tooltip, arrows/Home/End/Escape handlers present",
    src.includes("onClick={() => { setSelected(i); setPinned(id); }}") &&
    src.includes('"ArrowRight"') && src.includes('"ArrowLeft"') &&
    src.includes('"Home"') && src.includes('"End"') && src.includes('"Escape"'));
}

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
