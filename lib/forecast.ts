// Deterministic linear regression from scratch (no ML dependency).
export function linearRegression(xs: number[], ys: number[]) {
  const n = xs.length; if (n < 2) return { slope: 0, intercept: ys[0] ?? 0, r2: 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0; for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const slope = den === 0 ? 0 : num / den, intercept = my - slope * mx;
  let ssTot = 0, ssRes = 0; for (let i = 0; i < n; i++) { ssTot += (ys[i] - my) ** 2; ssRes += (ys[i] - (slope * xs[i] + intercept)) ** 2; }
  return { slope, intercept, r2: ssTot === 0 ? 0 : 1 - ssRes / ssTot };
}
export function forecastNext(history: number[], steps = 4) {
  const xs = history.map((_, i) => i + 1);
  const { slope, intercept, r2 } = linearRegression(xs, history);
  const forecast = Array.from({ length: steps }, (_, k) => Math.max(0, Math.round(slope * (history.length + k + 1) + intercept)));
  return { forecast, slope, intercept, r2 };
}
