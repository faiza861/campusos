// Weekly request trends for Admin > Analytics.
//
// One source of truth: lib/analytics.ts calls buildWeeklyTrends() once on
// the server and both the summary cards and the interactive chart read the
// returned object, so a chart value can never differ from a card value.
//
// Buckets are Asia/Karachi calendar weeks starting Monday. Pakistan time is
// UTC+5 year-round (no daylight saving), so a fixed offset is exact.
// Weeks with no activity are kept as 0, never skipped. Forecast values are
// passed in from the existing forecast (lib/forecast.mjs) unchanged — this
// module invents no numbers and computes no confidence band.

const PKT_OFFSET_MS = 5 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_UR = ["جنوری", "فروری", "مارچ", "اپریل", "مئی", "جون", "جولائی", "اگست", "ستمبر", "اکتوبر", "نومبر", "دسمبر"];

/** Monday (00:00 Pakistan time) of the week containing `date`, as a
 *  YYYY-MM-DD string naming that Monday in Pakistan time. */
export function pktWeekStart(date) {
  const d = new Date(date);
  if (Number.isNaN(d.getTime())) return null;
  const pkt = new Date(d.getTime() + PKT_OFFSET_MS);
  const dow = pkt.getUTCDay(); // 0 Sun .. 6 Sat, in Pakistan wall time
  const sinceMonday = (dow + 6) % 7;
  const monday = new Date(Date.UTC(pkt.getUTCFullYear(), pkt.getUTCMonth(), pkt.getUTCDate()) - sinceMonday * DAY_MS);
  return monday.toISOString().slice(0, 10);
}

function addWeeks(weekStart, weeks) {
  const d = new Date(`${weekStart}T00:00:00Z`);
  return new Date(d.getTime() + weeks * 7 * DAY_MS).toISOString().slice(0, 10);
}

function weekLabel(weekStart) {
  const [, m, day] = weekStart.split("-").map(Number);
  return `${day} ${MONTHS[m - 1]}`;
}
function weekLabelUr(weekStart) {
  const [, m, day] = weekStart.split("-").map(Number);
  return `${day} ${MONTHS_UR[m - 1]}`;
}

/** Nice y-axis ticks from 0: step is 1/2/5 x 10^k, ~5 intervals, top >= max.
 *  e.g. max 6 -> [0,2,4,6]; max 68.5 -> [0,20,40,60,80]. */
export function niceTicks(rawMax, targetIntervals = 5) {
  const max = Number.isFinite(rawMax) && rawMax > 0 ? rawMax : 1;
  if (max <= 5) return Array.from({ length: Math.ceil(max) + 1 }, (_, i) => i);
  const rough = max / targetIntervals;
  const mag = 10 ** Math.floor(Math.log10(rough));
  const norm = rough / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const top = Math.ceil(max / step) * step;
  const ticks = [];
  for (let v = 0; v <= top + step / 2; v += step) ticks.push(Math.round(v * 100) / 100);
  return ticks;
}

/**
 * Build the weekly series.
 * @param {{submittedAt?: Array<Date|string>, approvedAt?: Array<Date|string>,
 *          forecast?: number[], now?: Date|string}} input
 * Actual weeks run from the earliest activity week (or the current week
 * when the database is empty) through the current Pakistan week, so the
 * application total always equals the total number of applications.
 * Forecast weeks continue immediately after the last actual week.
 */
export function buildWeeklyTrends({ submittedAt = [], approvedAt = [], forecast = [], now = new Date() } = {}) {
  const submitted = submittedAt.map(pktWeekStart).filter(Boolean);
  const approved = approvedAt.map(pktWeekStart).filter(Boolean);
  const currentWeek = pktWeekStart(now) ?? pktWeekStart(new Date());
  const activityWeeks = [...submitted, ...approved];
  const firstWeek = activityWeeks.length ? activityWeeks.reduce((a, b) => (a < b ? a : b)) : currentWeek;
  const lastActualWeek = activityWeeks.length
    ? [currentWeek, ...activityWeeks].reduce((a, b) => (a > b ? a : b))
    : currentWeek;

  const countIn = (weeks, weekStart) => weeks.filter((w) => w === weekStart).length;
  const weeks = [];
  for (let ws = firstWeek; ; ws = addWeeks(ws, 1)) {
    weeks.push({
      weekStart: ws,
      label: weekLabel(ws),
      labelUr: weekLabelUr(ws),
      applications: countIn(submitted, ws),
      approvals: countIn(approved, ws),
      forecast: null,
      isForecast: false,
    });
    if (ws >= lastActualWeek) break;
  }
  const forecastValues = (forecast || []).filter((v) => Number.isFinite(v)).map((v) => Math.max(0, v));
  forecastValues.forEach((value, i) => {
    const ws = addWeeks(lastActualWeek, i + 1);
    weeks.push({
      weekStart: ws,
      label: weekLabel(ws),
      labelUr: weekLabelUr(ws),
      applications: null,
      approvals: null,
      forecast: value,
      isForecast: true,
    });
  });

  return {
    weeks,
    totals: {
      applications: weeks.reduce((s, w) => s + (w.applications ?? 0), 0),
      approvals: weeks.reduce((s, w) => s + (w.approvals ?? 0), 0),
      forecastPeak: forecastValues.length ? Math.max(...forecastValues) : 0,
      forecastWeeks: forecastValues.length,
      actualWeeks: weeks.filter((w) => !w.isForecast).length,
    },
  };
}

/**
 * Monotone cubic interpolation (Fritsch–Carlson) as an SVG path through
 * points [{x, y}]. The curve passes through every real point exactly and
 * can never overshoot above or below the data between points, so it never
 * dips below zero or invents a peak.
 */
export function monotonePath(points) {
  if (!points.length) return "";
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  const n = points.length;
  const dx = [];
  const slope = [];
  for (let i = 0; i < n - 1; i++) {
    dx.push(points[i + 1].x - points[i].x || 1);
    slope.push((points[i + 1].y - points[i].y) / dx[i]);
  }
  const m = [slope[0]];
  for (let i = 1; i < n - 1; i++) {
    m.push(slope[i - 1] * slope[i] <= 0 ? 0 : (slope[i - 1] + slope[i]) / 2);
  }
  m.push(slope[n - 2]);
  for (let i = 0; i < n - 1; i++) {
    if (slope[i] === 0) {
      m[i] = 0;
      m[i + 1] = 0;
    } else {
      const a = m[i] / slope[i];
      const b = m[i + 1] / slope[i];
      const s = a * a + b * b;
      if (s > 9) {
        const t = 3 / Math.sqrt(s);
        m[i] = t * a * slope[i];
        m[i + 1] = t * b * slope[i];
      }
    }
  }
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i];
    const c1x = points[i].x + h / 3;
    const c1y = points[i].y + (m[i] * h) / 3;
    const c2x = points[i + 1].x - h / 3;
    const c2y = points[i + 1].y - (m[i + 1] * h) / 3;
    d += ` C ${round2(c1x)} ${round2(c1y)}, ${round2(c2x)} ${round2(c2y)}, ${round2(points[i + 1].x)} ${round2(points[i + 1].y)}`;
  }
  return d;
}

function round2(v) {
  return Math.round(v * 100) / 100;
}

// --- Two-panel admin trends (revision) -------------------------------------
// Panel A: demo-record requests. Panel B: simulated history + forecast.
// They are different data sources, so they never share an axis or a line.
import { linearRegression, forecastWorkload, backtestForecast } from "./forecast.mjs";

// Regularised incomplete beta (continued fraction, Numerical Recipes betacf)
// so the Student-t quantile is computed, not table-looked-up or invented.
function betacf(a, b, x) {
  const MAXIT = 200, EPS = 3e-12, FPMIN = 1e-300;
  const qab = a + b, qap = a + 1, qam = a - 1;
  let c = 1, d = 1 - (qab * x) / qap;
  if (Math.abs(d) < FPMIN) d = FPMIN;
  d = 1 / d;
  let h = d;
  for (let m = 1; m <= MAXIT; m++) {
    const m2 = 2 * m;
    let aa = (m * (b - m) * x) / ((qam + m2) * (a + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d; h *= d * c;
    aa = (-(a + m) * (qab + m) * x) / ((a + m2) * (qap + m2));
    d = 1 + aa * d; if (Math.abs(d) < FPMIN) d = FPMIN;
    c = 1 + aa / c; if (Math.abs(c) < FPMIN) c = FPMIN;
    d = 1 / d;
    const del = d * c;
    h *= del;
    if (Math.abs(del - 1) < EPS) break;
  }
  return h;
}
function logGamma(z) { // Lanczos
  const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = c[0];
  for (let i = 1; i < 9; i++) x += c[i] / (z + i);
  const t = z + 7.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}
export function regularisedIncompleteBeta(x, a, b) {
  if (x <= 0) return 0;
  if (x >= 1) return 1;
  const bt = Math.exp(logGamma(a + b) - logGamma(a) - logGamma(b) + a * Math.log(x) + b * Math.log(1 - x));
  return x < (a + 1) / (a + b + 2)
    ? (bt * betacf(a, b, x)) / a
    : 1 - (bt * betacf(b, a, 1 - x)) / b;
}
export function studentTCdf(t, df) {
  const x = df / (df + t * t);
  const ib = regularisedIncompleteBeta(x, df / 2, 0.5);
  return t >= 0 ? 1 - ib / 2 : ib / 2;
}
/** Two-sided Student-t critical value: P(|T| <= t) = level, df degrees. */
export function studentTCritical(level, df) {
  if (!(df > 0) || !(level > 0 && level < 1)) return null;
  const target = (1 + level) / 2;
  let lo = 0, hi = 1;
  while (studentTCdf(hi, df) < target && hi < 1e6) hi *= 2;
  for (let i = 0; i < 100; i++) {
    const mid = (lo + hi) / 2;
    if (studentTCdf(mid, df) < target) lo = mid; else hi = mid;
  }
  return (lo + hi) / 2;
}

const round1 = (v) => Math.round(v * 10) / 10;

/**
 * Real 80% prediction interval for the existing OLS straight-line fit.
 * For forecast week x0: yhat ± t(0.90, n-2) · s · sqrt(1 + 1/n + (x0-xbar)^2/Sxx)
 * where s = sqrt(SSE/(n-2)) from the fit residuals. Lower bound clamped at 0
 * (request counts cannot be negative). Returns null when n < 3.
 */
export function predictionIntervals(historyValues, forecastValues, level = 0.8) {
  const n = historyValues.length;
  if (n < 3 || !forecastValues.length) return null;
  const xs = historyValues.map((_, i) => i + 1);
  const { slope, intercept } = linearRegression(xs, historyValues);
  const xbar = xs.reduce((a, b) => a + b, 0) / n;
  const sxx = xs.reduce((s, x) => s + (x - xbar) ** 2, 0);
  if (sxx === 0) return null;
  const sse = historyValues.reduce((s, y, i) => s + (y - (slope * xs[i] + intercept)) ** 2, 0);
  const df = n - 2;
  const s = Math.sqrt(sse / df);
  const tCrit = studentTCritical(level, df);
  if (tCrit === null) return null;
  const points = forecastValues.map((value, k) => {
    const x0 = n + k + 1;
    const yhat = slope * x0 + intercept;
    const half = tCrit * s * Math.sqrt(1 + 1 / n + ((x0 - xbar) ** 2) / sxx);
    return {
      value,
      lower: round1(Math.max(0, yhat - half)),
      upper: round1(yhat + half),
      halfWidth: round1(half),
    };
  });
  return {
    level: Math.round(level * 100),
    df,
    tCritical: Math.round(tCrit * 1000) / 1000,
    residualStdError: round1(s),
    slope: round2(slope),
    intercept: round2(intercept),
    formula: "yhat ± t(0.90, n-2) × s × sqrt(1 + 1/n + (x0-xbar)²/Sxx), s = sqrt(SSE/(n-2))",
    points,
  };
}

export function sliceRange(weeks, range) {
  if (!range || range >= weeks.length) return weeks;
  return weeks.slice(weeks.length - range);
}

/**
 * One server function for the whole two-panel chart: Panel A series,
 * Panel B history/forecast/interval/backtest, insight sentences, totals.
 * Cards, chart, tooltip, table and CSV all read this object.
 * history: [{applications, period, weekLabel}] simulated weeks.
 */
export function buildAdminTrends({ submittedAt = [], approvedAt = [], history = [], now = new Date() } = {}) {
  const actual = buildWeeklyTrends({ submittedAt, approvedAt, forecast: [], now });
  const panelA = { weeks: actual.weeks, totals: { applications: actual.totals.applications, approvals: actual.totals.approvals } };

  const historyValues = history.map((h) => h.applications);
  const fw = forecastWorkload(history, 4);
  const forecastValues = fw.forecast.map((f) => f.applications);
  const interval = predictionIntervals(historyValues, forecastValues, 0.8);
  const bt = backtestForecast(history, 4);
  const backtest = {
    holdoutWeeks: bt.holdoutWeeks,
    trainWeeks: bt.trainWeeks,
    mae: bt.straightLine.mae,
    rmse: bt.straightLine.rmse,
    sentence: bt.straightLine.mae === null
      ? "Backtest not shown: not enough simulated history."
      : `Backtest (simulated): holding out the last ${bt.holdoutWeeks} simulated weeks and fitting the earlier ${bt.trainWeeks}, forecasts were off by about ${bt.straightLine.mae} requests/week on past simulated weeks (mean absolute error).`,
  };

  const historyAvg = historyValues.length ? round1(historyValues.reduce((a, b) => a + b, 0) / historyValues.length) : 0;
  const forecastPoints = fw.forecast.map((f, k) => ({
    index: history.length + k + 1,
    label: `Forecast week ${f.weekOffset}`,
    labelUr: `پیش گوئی ہفتہ ${f.weekOffset}`,
    value: f.applications,
    period: f.period,
    lower: interval ? interval.points[k].lower : null,
    upper: interval ? interval.points[k].upper : null,
  }));
  const sortedForecast = [...forecastPoints].sort((a, b) => b.value - a.value);
  const busiest = sortedForecast[0] ?? null;
  const otherBusy = sortedForecast.slice(1, 3);
  const pctAbove = busiest && historyAvg > 0 ? round1(((busiest.value - historyAvg) / historyAvg) * 100) : 0;
  const forecastLabelUr = (f) => `پیش گوئی ہفتہ ${f.index - history.length}`;
  const insightsUr = busiest ? [
    `سب سے مصروف پیش گوئی ہفتہ (نمونہ): ${forecastLabelUr(busiest)}، تقریباً ${busiest.value} درخواستیں — ${history.length} ہفتوں کی نمونہ اوسط ${historyAvg} درخواستیں فی ہفتہ سے ${pctAbove}% زیادہ۔ پہلے اس ہفتے کے لیے منظوری دینے والوں کی دستیابی کا بندوبست کریں۔`,
    otherBusy.length
      ? `اگلے مصروف پیش گوئی ہفتے (نمونہ): ${otherBusy.map((f) => `${forecastLabelUr(f)} (${f.value})`).join(" اور ")}۔ غیر فوری درخواستیں ان ہفتوں سے ہٹا کر رکھیں۔`
      : "موازنے کے لیے کوئی اور پیش گوئی ہفتہ نہیں۔",
    bt.straightLine.mae === null
      ? "پس آزمائش نہیں دکھائی گئی: نمونہ تاریخ کافی نہیں۔"
      : `پس آزمائش (نمونہ): آخری ${bt.holdoutWeeks} نمونہ ہفتے الگ رکھ کر پہلے ${bt.trainWeeks} ہفتوں پر فٹ کرنے سے، گزشتہ نمونہ ہفتوں میں پیش گوئی اوسطاً تقریباً ${bt.straightLine.mae} درخواستیں فی ہفتہ غلط رہی (اوسط مطلق غلطی)۔`,
    "کوڈ میں گنجائش یا عملے کی کوئی تعداد موجود نہیں، اس لیے گنجائش کی لکیر نہیں بنائی گئی۔",
  ] : ["ابھی نمونہ تاریخ نہیں، اس لیے پیش گوئی کی کوئی بصیرت نہیں دکھائی جا سکتی۔"];
  const insights = busiest ? [
    `Busiest forecast week (simulated): ${busiest.label} at about ${busiest.value} requests — ${pctAbove}% above the ${history.length}-week simulated average of ${historyAvg} requests/week. Plan approver cover for that week first.`,
    otherBusy.length
      ? `Next busy forecast weeks (simulated): ${otherBusy.map((f) => `${f.label} (${f.value})`).join(" and ")}. Stagger non-urgent requests away from these weeks.`
      : "No other forecast weeks to compare.",
    backtest.sentence,
    "No capacity or staffing figure exists in the code, so no capacity line is drawn.",
  ] : ["No simulated history yet, so no forecast insight can be shown."];

  return {
    panelA,
    panelB: {
      history: history.map((h, i) => ({ index: i + 1, label: h.weekLabel || `Week ${i + 1}`, labelUr: `ہفتہ ${i + 1}`, value: h.applications, period: h.period })),
      forecast: forecastPoints,
      historyAverage: historyAvg,
      interval: interval ? { ...interval, points: undefined } : null,
      intervalNote: interval
        ? `Soft band: real 80% prediction interval from the straight-line fit residuals (t-distribution, ${interval.df} degrees of freedom).`
        : "80% prediction interval not shown: not enough simulated history to compute it correctly.",
      backtest: { ...backtest, sentenceUr: insightsUr[2] ?? "" },
      method: fw.method,
      methodText: "Straight-line trend (ordinary least squares) fitted to 12 simulated weeks. Not machine learning.",
      methodTextUr: "سیدھی لکیر کا رجحان (عام کم سے کم مربع) 12 نمونہ ہفتوں پر فٹ کیا گیا ہے۔ یہ مشین لرننگ نہیں ہے۔",
      intervalNoteUr: interval
        ? `ہلکی پٹی: سیدھی لکیر کے فٹ کے باقیات سے اصل 80% پیش گوئی وقفہ (t تقسیم، ${interval.df} آزادی کے درجے)۔`
        : "80% پیش گوئی وقفہ نہیں دکھایا گیا: اسے درست حساب کرنے کے لیے نمونہ تاریخ کافی نہیں۔",
    },
    insights,
    insightsUr,
    capacity: { exists: false, note: "No capacity or staffing figure exists in the code, so no capacity line is drawn." },
    totals: {
      applications: panelA.totals.applications,
      approvals: panelA.totals.approvals,
      forecastPeak: forecastValues.length ? Math.max(...forecastValues) : 0,
      historyAverage: historyAvg,
    },
    caption: "Simulated sample data. Application counts are demo records; the forecast is fitted to simulated history.",
  };
}

/** CSV built from the same trends object the cards/chart/table read. */
export function trendsToCsv(trends, range = 12) {
  const rows = [["panel", "week", "submitted", "approved", "simulated_history", "forecast", "interval_lower_80", "interval_upper_80"]];
  for (const w of sliceRange(trends.panelA.weeks, range)) {
    rows.push(["Requests (sample records)", `Week of ${w.label} (${w.weekStart})`, w.applications, w.approvals, "", "", "", ""]);
  }
  for (const h of trends.panelB.history) {
    rows.push(["Workload forecast (simulated history)", h.label, "", "", h.value, "", "", ""]);
  }
  for (const f of trends.panelB.forecast) {
    rows.push(["Workload forecast (simulated history)", f.label, "", "", "", f.value, f.lower ?? "", f.upper ?? ""]);
  }
  return rows.map((r) => r.map((c) => (/[",\n]/.test(String(c)) ? `"${String(c).replace(/"/g, '""')}"` : c)).join(",")).join("\n") + "\n";
}
