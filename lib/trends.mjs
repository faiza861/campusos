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
