// Workload forecasting from scratch (no ML dependency), unit-tested
// directly by scripts/test.mjs.
//
// Two methods are compared honestly on held-back simulated weeks:
//  1. Straight line: ordinary least-squares trend only.
//  2. Period-aware: the same trend plus a shrunk (half-strength) average
//     residual offset for the week's period (Admission / Registration /
//     Exam / Regular-normal), estimated from the training weeks only.
// The period-aware method is adopted ONLY if it clearly beats the straight
// line on the held-back weeks (MAE at least 10% lower AND RMSE lower).
// Otherwise the straight line stays and both errors are reported.
//
// Period labels come from the seeded SIMULATED history. Future weeks are
// assumed to repeat that simulated 12-week period cycle — a documented
// simulation assumption, not a claim about any real university calendar.

export function linearRegression(xs, ys) {
  const n = xs.length;
  if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, r2: 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den === 0 ? 0 : num / den;
  const intercept = my - slope * mx;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) {
    ssTot += (ys[i] - my) ** 2;
    ssRes += (ys[i] - (slope * xs[i] + intercept)) ** 2;
  }
  return { slope, intercept, r2: ssTot === 0 ? 0 : 1 - ssRes / ssTot };
}

export function forecastNext(history, steps = 4) {
  const xs = history.map((_, i) => i + 1);
  const { slope, intercept, r2 } = linearRegression(xs, history);
  const forecast = Array.from({ length: steps }, (_, k) =>
    Math.max(0, Math.round(slope * (history.length + k + 1) + intercept)));
  return { forecast, slope, intercept, r2 };
}

const round2 = (v) => Math.round(v * 100) / 100;

// Shrunk period offsets: half the mean residual per period, so a period
// seen only twice cannot dominate the forecast. Periods never seen in the
// training weeks get offset 0 (no invented effect).
export function periodOffsets(history, slope, intercept, shrink = 0.5) {
  const residuals = new Map();
  history.forEach((h, i) => {
    const r = h.applications - (slope * (i + 1) + intercept);
    residuals.set(h.period, [...(residuals.get(h.period) || []), r]);
  });
  const offsets = {};
  for (const [period, values] of residuals) {
    offsets[period] = round2((values.reduce((s, v) => s + v, 0) / values.length) * shrink);
  }
  return offsets;
}

// Assumed period for a future week: the seeded simulated cycle repeats.
export function assumedPeriod(history, weekIndex) {
  if (!history.length) return "Regular";
  return history[(weekIndex - 1) % history.length].period;
}

function predict(history, weekIndex, period, method) {
  const xs = history.map((_, i) => i + 1);
  const { slope, intercept } = linearRegression(xs, history.map((h) => h.applications));
  const trend = slope * weekIndex + intercept;
  if (method !== "period-aware") return trend;
  const offsets = periodOffsets(history, slope, intercept);
  return trend + (offsets[period] ?? 0);
}

// Backtest: train on all but the last `holdout` simulated weeks, predict
// the held-back weeks with both methods, report MAE and RMSE for each.
export function backtestForecast(history, holdout = 4) {
  const n = history.length;
  const cut = Math.max(2, n - holdout);
  const train = history.slice(0, cut);
  const held = history.slice(cut);
  const errors = { "straight-line": [], "period-aware": [] };
  const rows = held.map((h, k) => {
    const weekIndex = cut + k + 1;
    const line = predict(train, weekIndex, h.period, "straight-line");
    const periodAware = predict(train, weekIndex, h.period, "period-aware");
    errors["straight-line"].push(Math.abs(h.applications - line));
    errors["period-aware"].push(Math.abs(h.applications - periodAware));
    return {
      weekIndex,
      period: h.period,
      actual: h.applications,
      straightLine: round2(line),
      periodAware: round2(periodAware),
    };
  });
  const summarise = (errs) => ({
    mae: errs.length ? round2(errs.reduce((s, v) => s + v, 0) / errs.length) : null,
    rmse: errs.length ? round2(Math.sqrt(errs.reduce((s, v) => s + v * v, 0) / errs.length)) : null,
  });
  const straightLine = summarise(errors["straight-line"]);
  const periodAware = summarise(errors["period-aware"]);
  // Adopt the period-aware method only on a clear win, not noise.
  const adoptPeriodAware =
    straightLine.mae !== null && periodAware.mae !== null &&
    periodAware.mae <= straightLine.mae * 0.9 &&
    periodAware.rmse < straightLine.rmse;
  return {
    holdoutWeeks: held.length,
    trainWeeks: train.length,
    rows,
    straightLine,
    periodAware,
    adoptPeriodAware,
    chosenMethod: adoptPeriodAware ? "period-aware" : "straight-line",
    decision:
      straightLine.mae === null
        ? "Not enough simulated history to backtest, so the straight-line trend is kept."
        : adoptPeriodAware
          ? `Period-aware forecasting clearly beat the straight line on the ${held.length} held-back simulated weeks (MAE ${periodAware.mae} vs ${straightLine.mae}), so it is used.`
          : `Period-aware forecasting did not clearly beat the straight line on the ${held.length} held-back simulated weeks (MAE ${periodAware.mae} vs ${straightLine.mae}; RMSE ${periodAware.rmse} vs ${straightLine.rmse}), so the straight-line trend is kept.`,
  };
}

const PERIOD_PLAIN = {
  Admission: "admission period",
  Registration: "registration period",
  Exam: "exam period",
  Regular: "normal (Regular)",
};

// Full forecast with the backtest decision applied and one plain sentence
// explaining each forecast week.
export function forecastWorkload(history, steps = 4) {
  const values = history.map((h) => h.applications);
  const xs = values.map((_, i) => i + 1);
  const { slope, intercept, r2 } = linearRegression(xs, values);
  const offsets = periodOffsets(history, slope, intercept);
  const backtest = backtestForecast(history, 4);
  const method = backtest.chosenMethod;
  const forecast = Array.from({ length: steps }, (_, k) => {
    const weekIndex = history.length + k + 1;
    const period = assumedPeriod(history, weekIndex);
    const trendValue = slope * weekIndex + intercept;
    const offset = method === "period-aware" ? (offsets[period] ?? 0) : 0;
    const applications = Math.max(0, Math.round(trendValue + offset));
    const trendText = `the straight-line trend (${slope >= 0 ? "+" : ""}${round2(slope)} applications/week) gives ${Math.max(0, Math.round(trendValue))}`;
    const explanation =
      method === "period-aware"
        ? `Forecast week ${k + 1} is assumed to be a ${PERIOD_PLAIN[period] || period} week in the simulated cycle: ${trendText}, and the ${period} period effect (${offset >= 0 ? "+" : ""}${offset}) brings it to ${applications}.`
        : `Forecast week ${k + 1} is assumed to be a ${PERIOD_PLAIN[period] || period} week in the simulated cycle: ${trendText}, and no period adjustment is applied because it did not clearly beat the trend in backtesting.`;
    return { weekOffset: k + 1, weekIndex, period, applications, trendApplications: Math.max(0, Math.round(trendValue)), periodOffset: offset, explanation };
  });
  return {
    forecast,
    slope,
    intercept,
    r2,
    method,
    periodOffsets: offsets,
    backtest,
    periodAssumption:
      "Future weeks are assumed to repeat the seeded simulated 12-week period cycle (Admission / Registration / Exam / Regular-normal). This is a simulation assumption, not a real university calendar.",
  };
}

// Demand level and overcrowding risk derived from the SAME ratio
// (forecast peak vs simulated-history average, and vs history peak), so
// they can never disagree: "Regular demand" only occurs with Low risk,
// "High demand" only with High risk.
export function demandAndRisk(peak, historyAverage, historyPeak) {
  const ratio = historyAverage > 0 ? peak / historyAverage : 1;
  if (peak > historyPeak || ratio >= 1.4) return { demandLevel: "High demand", risk: "High", ratio: round2(ratio) };
  if (ratio >= 1.15) return { demandLevel: "Moderate demand", risk: "Moderate", ratio: round2(ratio) };
  return { demandLevel: "Regular demand", risk: "Low", ratio: round2(ratio) };
}
