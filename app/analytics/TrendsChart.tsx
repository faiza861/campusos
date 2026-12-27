"use client";

import { useEffect, useMemo, useRef, useState } from "react";
// @ts-ignore - plain .mjs module, unit-tested directly by scripts/test-trends.mjs
import { monotonePath, niceTicks, sliceRange, trendsToCsv } from "@/lib/trends.mjs";
import type { AdminTrends } from "@/lib/trends";

const TEXT = {
  en: {
    insight: "What this means",
    insightNote: "Rule-based summary, built from the chart numbers — no AI text.",
    peak: "Peak",
    today: "Today",
    panelA: "Requests (sample records)",
    panelB: "Workload forecast (simulated history)",
    submitted: "Submitted",
    approved: "Approved",
    history: "Simulated history",
    forecast: "Forecast (simulated)",
    weekOf: "Week of",
    weeks: "weeks",
    viewTable: "View as table",
    hideTable: "Hide table",
    downloadCsv: "Download CSV",
    empty: "No requests in this period",
    historyWord: "HISTORY",
    forecastWord: "FORECAST",
    totalSubmitted: "Submitted in selected range",
    totalApproved: "Approved in selected range",
    forecastPeak: "Forecast peak (simulated, /week)",
    hint: "Hover, tap, or Tab to a chart and use Left/Right, Home/End, Escape. Legend buttons show or hide a line.",
    tableCaptionA: "Requests per week (sample records, Asia/Karachi, Monday-start weeks)",
    tableCaptionB: "Simulated history and forecast with 80% prediction interval",
    week: "Week",
    interval: "80% interval",
  },
  ur: {
    insight: "اس کا مطلب",
    insightNote: "اعداد سے بنے اصولوں پر مبنی خلاصہ — AI متن نہیں۔",
    peak: "بلند ترین",
    today: "آج",
    panelA: "درخواستیں (نمونہ ریکارڈ)",
    panelB: "کام کے بوجھ کی پیش گوئی (نمونہ تاریخ)",
    submitted: "جمع شدہ",
    approved: "منظور شدہ",
    history: "نمونہ تاریخ",
    forecast: "پیش گوئی (نمونہ)",
    weekOf: "ہفتہ از",
    weeks: "ہفتے",
    viewTable: "جدول دیکھیں",
    hideTable: "جدول چھپائیں",
    downloadCsv: "CSV ڈاؤن لوڈ کریں",
    empty: "اس عرصے میں کوئی درخواست نہیں",
    historyWord: "تاریخ",
    forecastWord: "پیش گوئی",
    totalSubmitted: "منتخب عرصے میں جمع شدہ",
    totalApproved: "منتخب عرصے میں منظور شدہ",
    forecastPeak: "پیش گوئی کی بلند ترین سطح (نمونہ، فی ہفتہ)",
    hint: "ہوور کریں، ٹیپ کریں، یا چارٹ پر Tab کر کے Left/Right، Home/End، Escape استعمال کریں۔",
    tableCaptionA: "فی ہفتہ درخواستیں (نمونہ ریکارڈ)",
    tableCaptionB: "نمونہ تاریخ اور پیش گوئی، 80% وقفے کے ساتھ",
    week: "ہفتہ",
    interval: "80% وقفہ",
  },
} as const;

type Pt = { i: number; value: number };
type SeriesDef = {
  key: string; label: string; endLabel: string; colour: string; dashed?: boolean; dotted?: boolean;
  shape: "circle" | "square" | "diamond"; points: Pt[];
};


function Marker({ shape, cx, cy, colour, active }: { shape: string; cx: number; cy: number; colour: string; active: boolean }) {
  const r = active ? 6 : 4;
  if (shape === "square") return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} style={{ fill: colour }} stroke="var(--surface)" strokeWidth="2" />;
  if (shape === "diamond") return <path d={`M ${cx} ${cy - r - 1} L ${cx + r + 1} ${cy} L ${cx} ${cy + r + 1} L ${cx - r - 1} ${cy} Z`} style={{ fill: colour }} stroke="var(--surface)" strokeWidth="2" />;
  return <circle cx={cx} cy={cy} r={r} style={{ fill: colour }} stroke="var(--surface)" strokeWidth="2" />;
}

function LegendSwatch({ s }: { s: SeriesDef }) {
  return (
    <svg width="34" height="14" aria-hidden="true" focusable="false">
      <line x1="1" y1="7" x2="33" y2="7" style={{ stroke: s.colour }} strokeWidth="3" strokeLinecap="round"
        strokeDasharray={s.dashed ? "6 5" : s.dotted ? "1 5" : undefined} />
      <Marker shape={s.shape} cx={17} cy={7} colour={s.colour} active={false} />
    </svg>
  );
}

export default function TrendsChart({ trends, lang = "en" }: { trends: AdminTrends; lang?: "en" | "ur" }) {
  const t = TEXT[lang];
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [range, setRange] = useState(8);
  const [visible, setVisible] = useState<Record<string, boolean>>({ submitted: true, approved: true, history: true, forecast: true });
  const [selA, setSelA] = useState<number | null>(null);
  const [selB, setSelB] = useState<number | null>(null);
  const [pinned, setPinned] = useState<string | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [insightOpen, setInsightOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(false);
  const started = useRef(false);

  useEffect(() => {
    if (!wrapRef.current) return;
    const ro = new ResizeObserver((entries) => setWidth(Math.floor(entries[0].contentRect.width)));
    ro.observe(wrapRef.current);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setReducedMotion(true);
      setProgress(1);
      return;
    }
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / 800);
      setProgress(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const weeksA = useMemo(() => sliceRange(trends.panelA.weeks, range), [trends, range]);
  const rangeTotals = {
    submitted: weeksA.reduce((s: number, w: any) => s + (w.applications ?? 0), 0),
    approved: weeksA.reduce((s: number, w: any) => s + (w.approvals ?? 0), 0),
  };
  const emptyA = rangeTotals.submitted === 0 && rangeTotals.approved === 0;

  const toggle = (key: string, group: string[]) =>
    setVisible((v) => {
      const next = { ...v, [key]: !v[key] };
      return group.some((k) => next[k]) ? next : v;
    });

  const tooltipA = (i: number) => {
    const w = weeksA[i];
    return w ? `${t.weekOf} ${lang === "ur" ? w.labelUr : w.label}: ${w.applications} ${t.submitted.toLowerCase()}, ${w.approvals} ${t.approved.toLowerCase()}` : "";
  };
  const pointsB = useMemo(() => [
    ...trends.panelB.history.map((h) => ({ label: h.label, labelUr: h.labelUr, kind: "history" as const, value: h.value, lower: null as number | null, upper: null as number | null })),
    ...trends.panelB.forecast.map((f) => ({ label: f.label, labelUr: f.labelUr, kind: "forecast" as const, value: f.value, lower: f.lower, upper: f.upper })),
  ], [trends]);
  const tooltipB = (i: number) => {
    const p = pointsB[i];
    if (!p) return "";
    if (lang === "ur") {
      return p.kind === "history"
        ? `${p.labelUr} (نمونہ تاریخ): ${p.value} درخواستیں`
        : `${p.labelUr} (نمونہ): ${p.value} درخواستیں${p.lower !== null ? `، 80% وقفہ ${p.lower}–${p.upper}` : ""}`;
    }
    return p.kind === "history"
      ? `${p.label} (simulated history): ${p.value} requests`
      : `${p.label} (simulated): ${p.value} requests${p.lower !== null ? `, 80% interval ${p.lower}–${p.upper}` : ""}`;
  };

  const downloadCsv = () => {
    const blob = new Blob([trendsToCsv(trends, range)], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "campusos-admin-trends.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  const phone = width > 0 && width <= 420;
  const height = phone ? 260 : 300;

  function Panel({
    id, title, labels, series, selected, setSelected, tooltip, shadeFrom, regionWords, band, peak,
  }: {
    id: string; title: string; labels: string[]; series: SeriesDef[];
    selected: number | null; setSelected: (i: number | null) => void;
    tooltip: (i: number) => string; shadeFrom?: number;
    regionWords?: [string, string];
    band?: { i: number; lower: number; upper: number }[];
    peak?: { i: number; value: number };
  }) {
    const pad = { left: 40, right: phone ? 94 : 96, top: 16, bottom: regionWords ? 52 : 38 };
    const plotW = Math.max(60, width - pad.left - pad.right);
    const plotH = height - pad.top - pad.bottom;
    const n = labels.length;
    const rawMax = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.value)), ...(band ?? []).map((b) => b.upper));
    const ticks = niceTicks(rawMax);
    const maxValue = ticks[ticks.length - 1];
    const x = (i: number) => pad.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = (v: number) => pad.top + plotH - (v / maxValue) * plotH;
    const maxTicks = phone ? (width < 360 ? 2 : 5) : 8;
    const tickIdx = labels.map((_, i) => i).filter((i) => n <= maxTicks || i % Math.ceil(n / maxTicks) === 0 || i === n - 1);
    const shown = series.filter((s) => visible[s.key]);
    // Direct end labels, de-overlapped: right-edge labels keep >=18px apart.
    const endLabels = shown.map((s) => {
      const last = s.points[s.points.length - 1];
      const atJoin = shadeFrom !== undefined && last && last.i === shadeFrom;
      return { key: s.key, s, last, atJoin, ly: last ? y(last.value * progress) + 4 : 0 };
    }).filter((e) => e.last);
    const rightLabels = endLabels.filter((e) => !e.atJoin).sort((a, b) => a.ly - b.ly);
    for (let k = 1; k < rightLabels.length; k++) {
      if (rightLabels[k].ly - rightLabels[k - 1].ly < 18) rightLabels[k].ly = rightLabels[k - 1].ly + 18;
    }
    const maxLy = pad.top + plotH;
    for (let k = rightLabels.length - 1; k >= 0; k--) {
      rightLabels[k].ly = Math.min(rightLabels[k].ly, maxLy - (rightLabels.length - 1 - k) * 18);
      rightLabels[k].ly = Math.max(rightLabels[k].ly, pad.top + 12 + k * 18);
    }
    const tooltipRows = (i: number) => shown.flatMap((s) => {
      const pt = s.points.find((q) => q.i === i);
      return pt ? [{ s, value: pt.value }] : [];
    });
    const onKey = (e: React.KeyboardEvent) => {
      if (e.key === "Escape") { setSelected(null); setPinned(null); return; }
      if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
      e.preventDefault();
      const cur = selected ?? 0;
      setSelected(e.key === "Home" ? 0 : e.key === "End" ? n - 1 : Math.max(0, Math.min(n - 1, cur + (e.key === "ArrowRight" ? 1 : -1))));
      // Panel re-renders on selection; restore focus so repeated arrows keep working.
      requestAnimationFrame(() => document.querySelector<SVGSVGElement>(`svg[data-panel="${id}"]`)?.focus());
    };
    return (
      <div className="trends-panel">
        <h3>{title}</h3>
        <div className="trends-legend-row" role="group" aria-label={`${title} legend`}>
          {series.map((s) => (
            <button key={s.key} type="button" aria-pressed={visible[s.key]}
              onClick={() => toggle(s.key, series.map((x) => x.key))}
              className="trends-legend">
              <LegendSwatch s={s} />
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative mt-1" dir="ltr">
          {width === 0 ? (
            <div className="trends-skeleton" style={{ height }} aria-busy="true" aria-label="Loading chart" />
          ) : (
            <svg className="trends-chart-svg" width={width} height={height} role="img" tabIndex={0} onKeyDown={onKey}
              data-panel={id} data-reduced-motion={reducedMotion ? "true" : "false"}
              aria-label={`${title}. ${labels.map((_, i) => tooltip(i)).join(". ")}`}
              onMouseLeave={() => { if (pinned !== id) setSelected(null); }}>
              {shadeFrom !== undefined && (
                <rect className="trends-shade" x={x(shadeFrom)} y={pad.top} width={Math.max(0, x(n - 1) - x(shadeFrom))} height={plotH} />
              )}
              {ticks.map((tick) => (
                <g key={tick}>
                  <line className={tick === 0 ? "trends-baseline" : "trends-grid"} x1={pad.left} x2={pad.left + plotW} y1={y(tick)} y2={y(tick)} />
                  <text className="trends-axis-text" x={pad.left - 8} y={y(tick) + 4} fontSize="12" textAnchor="end">{tick}</text>
                </g>
              ))}
              {tickIdx.map((i) => (
                <text className="trends-axis-text" key={i} x={x(i)} y={height - (regionWords ? 30 : 12)} fontSize="12" textAnchor="middle">{labels[i]}</text>
              ))}
              {regionWords && shadeFrom !== undefined && (
                <>
                  <text x={(pad.left + x(shadeFrom)) / 2} y={height - 10} fontSize="12" textAnchor="middle" className="trends-axis-text" fontWeight="700">{regionWords[0]}</text>
                  <text x={(x(shadeFrom) + x(n - 1)) / 2} y={height - 10} fontSize="12" textAnchor="middle" className="trends-axis-text" fontWeight="700">{regionWords[1]}</text>
                </>
              )}
              {band && band.length > 1 && visible.forecast && (
                <path
                  d={`${monotonePath(band.map((b) => ({ x: x(b.i), y: y(b.upper * progress) })))} ${[...band].reverse().map((b) => `L ${x(b.i)} ${y(b.lower * progress)}`).join(" ")} Z`}
                  className="trends-band" />
              )}
              {shadeFrom !== undefined && (
                <g aria-hidden="true">
                  <line className="trends-today" x1={x(shadeFrom)} x2={x(shadeFrom)} y1={pad.top} y2={pad.top + plotH} />
                  <text className="trends-axis-text" x={x(shadeFrom)} y={pad.top - 4} fontSize="12" fontWeight="700" textAnchor="middle">{t.today}</text>
                </g>
              )}
              {selected !== null && (
                <line className="trends-crosshair" x1={x(selected)} x2={x(selected)} y1={pad.top} y2={pad.top + plotH} />
              )}
              {shown.map((s) => {
                const pts = s.points.map((p) => ({ x: x(p.i), y: y(p.value * progress), i: p.i, value: p.value }));
                if (!pts.length) return null;
                const last = pts[pts.length - 1];
                const el = endLabels.find((e) => e.key === s.key);
                const selPt = selected !== null ? pts.find((q) => q.i === selected) : undefined;
                return (
                  <g key={s.key}>
                    <path d={monotonePath(pts)} fill="none" style={{ stroke: s.colour }} strokeWidth="3.5" strokeLinecap="round"
                      strokeDasharray={s.dashed ? "7 6" : s.dotted ? "1 6" : undefined} />
                    {selPt && <circle cx={selPt.x} cy={selPt.y} r="12" style={{ fill: s.colour }} opacity="0.18" aria-hidden="true" />}
                    {pts.map((p) => <Marker key={p.i} shape={s.shape} cx={p.x} cy={p.y} colour={s.colour} active={selected === p.i} />)}
                    {el && (el.atJoin
                      ? <text className="trends-end-label" x={last.x - 10} y={last.y - 16} fontSize="12" fontWeight="700" textAnchor="end" style={{ fill: s.colour }}>{s.endLabel} {last.value}</text>
                      : <text className="trends-end-label" x={last.x + 10} y={el.ly} fontSize="12" fontWeight="700" style={{ fill: s.colour }}>{s.endLabel} {last.value}</text>)}
                  </g>
                );
              })}
              {peak && visible.forecast && (
                <g aria-hidden="true">
                  <circle cx={x(peak.i)} cy={y(peak.value * progress)} r="12" style={{ fill: "var(--trends-amber)" }} opacity="0.18" />
                  <text className="trends-end-label" x={x(peak.i) - 8} y={Math.max(12, y(peak.value * progress) - 16)}
                    fontSize="12" fontWeight="700" textAnchor="end" style={{ fill: "var(--trends-amber)" }}>{t.peak} {peak.value}</text>
                </g>
              )}
              {labels.map((_, i) => (
                <rect key={i} x={x(i) - plotW / Math.max(1, n) / 2} y={pad.top}
                  width={Math.max(44, plotW / Math.max(1, n))} height={plotH} fill="transparent"
                  onMouseEnter={() => setSelected(i)}
                  onClick={() => { setSelected(i); setPinned(id); }}>
                  <title>{tooltip(i)}</title>
                </rect>
              ))}
            </svg>
          )}
          {selected !== null && !phone && (
            <div className="trends-tooltip"
              style={{
                left: `${(x(selected) / Math.max(1, width)) * 100}%`,
                transform: `translateX(${x(selected) < width * 0.25 ? "8px" : x(selected) > width * 0.72 ? "calc(-100% - 8px)" : "-50%"})`,
              }}
              dir="auto">
              <p className="trends-tooltip-title">{labels[selected]}</p>
              {tooltipRows(selected).map(({ s, value }) => (
                <p key={s.key} className="trends-tooltip-row">
                  <LegendSwatch s={s} /><span>{s.label}</span><b>{value}</b>
                </p>
              ))}
              <p className="sr-only">{tooltip(selected)}</p>
            </div>
          )}
        </div>
        {selected !== null && phone && (
          <div className="trends-phone-tip" role="status" dir="auto">
            <p className="trends-tooltip-title">{labels[selected]}</p>
            {tooltipRows(selected).map(({ s, value }) => (
              <p key={s.key} className="trends-tooltip-row">
                <LegendSwatch s={s} /><span>{s.label}</span><b>{value}</b>
              </p>
            ))}
            <p className="sr-only">{tooltip(selected)}</p>
          </div>
        )}
        <p className="sr-only" role="status" aria-live="polite" dir="auto">{selected !== null ? tooltip(selected) : ""}</p>
      </div>
    );
  }

  const seriesA: SeriesDef[] = [
    { key: "submitted", label: t.submitted, endLabel: t.submitted, colour: "var(--trends-violet)", shape: "circle", points: weeksA.map((w: any, i: number) => ({ i, value: w.applications ?? 0 })) },
    { key: "approved", label: t.approved, endLabel: t.approved, colour: "var(--trends-cyan)", dotted: true, shape: "square", points: weeksA.map((w: any, i: number) => ({ i, value: w.approvals ?? 0 })) },
  ];
  const histN = trends.panelB.history.length;
  const seriesB: SeriesDef[] = [
    { key: "history", label: t.history, endLabel: lang === "ur" ? "تاریخ" : "History", colour: "var(--trends-violet)", shape: "circle", points: trends.panelB.history.map((h, i) => ({ i, value: h.value })) },
    {
      key: "forecast", label: t.forecast, endLabel: lang === "ur" ? "پیش گوئی" : "Forecast", colour: "var(--trends-amber)", dashed: true, shape: "diamond",
      points: [
        ...(histN ? [{ i: histN - 1, value: trends.panelB.history[histN - 1].value }] : []),
        ...trends.panelB.forecast.map((f, k) => ({ i: histN + k, value: f.value })),
      ],
    },
  ];
  const band = trends.panelB.forecast
    .map((f, k) => (f.lower !== null && f.upper !== null ? { i: histN + k, lower: f.lower, upper: f.upper } : null))
    .filter(Boolean) as { i: number; lower: number; upper: number }[];
  const bandWithJoin = histN && band.length
    ? [{ i: histN - 1, lower: trends.panelB.history[histN - 1].value, upper: trends.panelB.history[histN - 1].value }, ...band]
    : band;

  const insightCards = (
    <>
      <div className="trends-insight">
        <h3 className="flex items-center gap-2">
          <svg width="24" height="24" aria-hidden="true" focusable="false" fill="none"
            stroke="var(--trends-violet)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" /><path d="M7 15l4-5 3 3 5-7" />
          </svg>
          {t.insight}
        </h3>
        <p className="faint mt-1 text-xs" dir="auto">{t.insightNote}</p>
        <ul className="mt-2 list-disc space-y-1 ps-5 text-sm leading-relaxed">
          {(lang === "ur" ? trends.insightsUr : trends.insights).map((s) => <li key={s} dir="auto">{s}</li>)}
        </ul>
      </div>
      <div className="trends-kpis">
        {[[String(rangeTotals.submitted), t.totalSubmitted], [String(rangeTotals.approved), t.totalApproved], [String(trends.totals.forecastPeak), t.forecastPeak]].map(([v, l]) => (
          <div key={l} className="trends-kpi"><p className="trends-kpi-value">{v}</p><p className="trends-kpi-label" dir="auto">{l}</p></div>
        ))}
      </div>
    </>
  );

  return (
    <div ref={wrapRef}>
      {!phone && insightCards}
      <div className="trends-controls">
        <div className="trends-seg" role="group" aria-label="Range">
          {[4, 8, 12].map((r) => (
            <button key={r} type="button" aria-pressed={range === r} onClick={() => { setRange(r); setSelA(null); }}>
              {r} {t.weeks}
            </button>
          ))}
        </div>
        <div className="trends-seg" role="group" aria-label="Table and download">
          <button type="button" aria-expanded={showTable} aria-pressed={showTable} onClick={() => setShowTable((v) => !v)}>
            {showTable ? t.hideTable : t.viewTable}
          </button>
          <button type="button" onClick={downloadCsv}>{t.downloadCsv}</button>
        </div>
      </div>
      <p className="faint mt-2 text-xs" dir="auto">{t.hint}</p>

      {emptyA ? (
        <div className="trends-empty" role="status">
          <svg className="mx-auto" width="24" height="24" aria-hidden="true" focusable="false" fill="none"
            stroke="var(--trends-violet)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 3v18h18" /><path d="M7 15l4-5 3 3 5-7" opacity="0.45" />
          </svg>
          <h3 className="mt-2 text-base font-semibold">{t.panelA}</h3>
          <p className="muted mt-1 text-sm">{t.empty}</p>
        </div>
      ) : (
        <Panel id="panel-a" title={t.panelA} labels={weeksA.map((w: any) => (lang === "ur" ? w.labelUr : w.label))} series={seriesA}
          selected={selA} setSelected={setSelA} tooltip={tooltipA} />
      )}

      <Panel id="panel-b" title={t.panelB}
        labels={pointsB.map((p, i) => (lang === "ur" ? (phone ? (p.kind === "history" ? `ہ${i + 1}` : `پ${i - histN + 1}`) : (p.kind === "history" ? `ہفتہ ${i + 1}` : `پیش گوئی ${i - histN + 1}`)) : (p.kind === "history" ? `W${i + 1}` : `F${i - histN + 1}`)))}
        series={seriesB} selected={selB} setSelected={setSelB} tooltip={tooltipB}
        shadeFrom={histN - 1} regionWords={[t.historyWord, t.forecastWord]} band={bandWithJoin}
        peak={trends.panelB.forecast.length ? { i: histN + trends.panelB.forecast.indexOf(trends.panelB.forecast.reduce((a, b) => (b.value > a.value ? b : a))), value: trends.totals.forecastPeak } : undefined} />
      <p className="faint mt-1 text-xs" dir="auto">{lang === "ur"
        ? `${trends.panelB.methodTextUr} ${trends.panelB.intervalNoteUr} ${trends.panelB.backtest.sentenceUr}`
        : `${trends.panelB.methodText} ${trends.panelB.intervalNote} ${trends.panelB.backtest.sentence}`}</p>

      {phone && (
        <div className="mt-3">
          <button type="button" aria-expanded={insightOpen} onClick={() => setInsightOpen((v) => !v)}
            className="btn-secondary min-h-[44px] w-full justify-between">
            <span dir="auto">{t.insight}</span><span aria-hidden="true">{insightOpen ? "▴" : "▾"}</span>
          </button>
          {insightOpen && <div className="mt-2">{insightCards}</div>}
        </div>
      )}

      {showTable && (
        <div className="mt-3 space-y-4">
          <div className="table-scroll overflow-x-auto" tabIndex={0}>
            <table className="tbl min-w-[420px]">
              <caption className="py-2 text-start font-semibold" dir="auto">{t.tableCaptionA}</caption>
              <thead><tr><th scope="col">{t.week}</th><th scope="col">{t.submitted}</th><th scope="col">{t.approved}</th></tr></thead>
              <tbody>
                {weeksA.map((w: any) => (
                  <tr key={w.weekStart}><th scope="row" dir="auto">{t.weekOf} {lang === "ur" ? w.labelUr : w.label}</th><td>{w.applications}</td><td>{w.approvals}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="table-scroll overflow-x-auto" tabIndex={0}>
            <table className="tbl min-w-[420px]">
              <caption className="py-2 text-start font-semibold" dir="auto">{t.tableCaptionB}</caption>
              <thead><tr><th scope="col">{t.week}</th><th scope="col">{t.history}</th><th scope="col">{t.forecast}</th><th scope="col">{t.interval}</th></tr></thead>
              <tbody>
                {pointsB.map((p) => (
                  <tr key={p.label}><th scope="row" dir="auto">{lang === "ur" ? p.labelUr : p.label}</th>
                    <td>{p.kind === "history" ? p.value : "—"}</td>
                    <td>{p.kind === "forecast" ? p.value : "—"}</td>
                    <td>{p.lower !== null ? `${p.lower}–${p.upper}` : "—"}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
