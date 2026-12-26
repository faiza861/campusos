"use client";

import { useEffect, useMemo, useRef, useState } from "react";
// @ts-ignore - plain .mjs module, unit-tested directly by scripts/test-trends.mjs
import { monotonePath, niceTicks, sliceRange, trendsToCsv } from "@/lib/trends.mjs";
import type { AdminTrends } from "@/lib/trends";

const TEXT = {
  en: {
    insight: "What this means (rule-based, from the chart numbers)",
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
    insight: "اس کا مطلب (اعداد سے بنے اصولوں پر مبنی)",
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
  if (shape === "square") return <rect x={cx - r} y={cy - r} width={2 * r} height={2 * r} fill={colour} stroke="var(--surface)" strokeWidth="2" />;
  if (shape === "diamond") return <path d={`M ${cx} ${cy - r - 1} L ${cx + r + 1} ${cy} L ${cx} ${cy + r + 1} L ${cx - r - 1} ${cy} Z`} fill={colour} stroke="var(--surface)" strokeWidth="2" />;
  return <circle cx={cx} cy={cy} r={r} fill={colour} stroke="var(--surface)" strokeWidth="2" />;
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
    id, title, labels, series, selected, setSelected, tooltip, shadeFrom, regionWords, band,
  }: {
    id: string; title: string; labels: string[]; series: SeriesDef[];
    selected: number | null; setSelected: (i: number | null) => void;
    tooltip: (i: number) => string; shadeFrom?: number;
    regionWords?: [string, string];
    band?: { i: number; lower: number; upper: number }[];
  }) {
    const pad = { left: 40, right: phone ? 78 : 88, top: 16, bottom: regionWords ? 52 : 38 };
    const plotW = Math.max(60, width - pad.left - pad.right);
    const plotH = height - pad.top - pad.bottom;
    const n = labels.length;
    const rawMax = Math.max(1, ...series.flatMap((s) => s.points.map((p) => p.value)), ...(band ?? []).map((b) => b.upper));
    const ticks = niceTicks(rawMax);
    const maxValue = ticks[ticks.length - 1];
    const x = (i: number) => pad.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
    const y = (v: number) => pad.top + plotH - (v / maxValue) * plotH;
    const maxTicks = phone ? 5 : 8;
    const tickIdx = labels.map((_, i) => i).filter((i) => n <= maxTicks || i % Math.ceil(n / maxTicks) === 0 || i === n - 1);
    const shown = series.filter((s) => visible[s.key]);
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
      <div className="mt-4">
        <h3 className="text-base font-semibold">{title}</h3>
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label={`${title} legend`}>
          {series.map((s) => (
            <button key={s.key} type="button" aria-pressed={visible[s.key]}
              onClick={() => toggle(s.key, series.map((x) => x.key))}
              className="btn-secondary min-h-[44px]" style={{ opacity: visible[s.key] ? 1 : 0.45 }}>
              <span aria-hidden="true" className="inline-block h-0 w-6 border-t-[3px]"
                style={{ borderColor: s.colour, borderTopStyle: s.dashed ? "dashed" : s.dotted ? "dotted" : "solid" }} />
              {s.label}
            </button>
          ))}
        </div>
        <div className="relative mt-1" dir="ltr">
          {width === 0 ? (
            <div className="animate-pulse rounded-lg" style={{ height, background: "var(--surface-muted, #e5e7eb)" }} aria-busy="true" aria-label="Loading chart" />
          ) : (
            <svg width={width} height={height} role="img" tabIndex={0} onKeyDown={onKey}
              data-panel={id} data-reduced-motion={reducedMotion ? "true" : "false"}
              aria-label={`${title}. ${labels.map((_, i) => tooltip(i)).join(". ")}`}
              onMouseLeave={() => { if (pinned !== id) setSelected(null); }}>
              {shadeFrom !== undefined && (
                <rect x={x(shadeFrom)} y={pad.top} width={Math.max(0, x(n - 1) - x(shadeFrom))} height={plotH} fill="#d97706" opacity="0.08" />
              )}
              {ticks.map((tick) => (
                <g key={tick}>
                  <line x1={pad.left} x2={pad.left + plotW} y1={y(tick)} y2={y(tick)} stroke="var(--border-strong)" strokeDasharray="4 4" />
                  <text x={pad.left - 8} y={y(tick) + 4} fontSize="12" textAnchor="end" fill="var(--text)">{tick}</text>
                </g>
              ))}
              {tickIdx.map((i) => (
                <text key={i} x={x(i)} y={height - (regionWords ? 30 : 12)} fontSize="12" textAnchor="middle" fill="var(--text)">{labels[i]}</text>
              ))}
              {regionWords && shadeFrom !== undefined && (
                <>
                  <text x={(pad.left + x(shadeFrom)) / 2} y={height - 10} fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--text)">{regionWords[0]}</text>
                  <text x={(x(shadeFrom) + x(n - 1)) / 2} y={height - 10} fontSize="12" fontWeight="700" textAnchor="middle" fill="var(--text)">{regionWords[1]}</text>
                </>
              )}
              {band && band.length > 1 && visible.forecast && (
                <path
                  d={`${monotonePath(band.map((b) => ({ x: x(b.i), y: y(b.upper * progress) })))} ${[...band].reverse().map((b) => `L ${x(b.i)} ${y(b.lower * progress)}`).join(" ")} Z`}
                  fill="#d97706" opacity="0.16" />
              )}
              {selected !== null && (
                <line x1={x(selected)} x2={x(selected)} y1={pad.top} y2={pad.top + plotH} stroke="var(--border-strong)" strokeWidth="1.5" />
              )}
              {shown.map((s) => {
                const pts = s.points.map((p) => ({ x: x(p.i), y: y(p.value * progress), i: p.i, value: p.value }));
                if (!pts.length) return null;
                const last = pts[pts.length - 1];
                return (
                  <g key={s.key}>
                    <path d={monotonePath(pts)} fill="none" stroke={s.colour} strokeWidth="3" strokeLinecap="round"
                      strokeDasharray={s.dashed ? "7 6" : s.dotted ? "2 5" : undefined} />
                    {pts.map((p) => <Marker key={p.i} shape={s.shape} cx={p.x} cy={p.y} colour={s.colour} active={selected === p.i} />)}
                    {(phone || lang === "ur")
                      ? <text x={width - 2} y={Math.max(12, last.y - 10)} fontSize="12" fontWeight="700" textAnchor="end" fill={s.colour}>{s.endLabel} {last.value}</text>
                      : <text x={last.x + 10} y={last.y + 4} fontSize="12" fontWeight="700" fill={s.colour}>{s.endLabel} {last.value}</text>}
                  </g>
                );
              })}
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
            <div className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 rounded-lg px-3 py-2 text-sm shadow-md"
              style={{ left: `${Math.max(14, Math.min(86, (x(selected) / Math.max(1, width)) * 100))}%`, background: "var(--surface)", color: "var(--text)", border: "1px solid var(--border-strong)" }}
              dir="auto">
              {tooltip(selected)}
            </div>
          )}
        </div>
        {selected !== null && phone && (
          <div className="mt-2 rounded-lg px-3 py-3 text-sm" role="status" dir="auto"
            style={{ background: "var(--surface)", border: "1px solid var(--border-strong)" }}>
            {tooltip(selected)}
          </div>
        )}
        <p className="sr-only" role="status" aria-live="polite" dir="auto">{selected !== null ? tooltip(selected) : ""}</p>
      </div>
    );
  }

  const seriesA: SeriesDef[] = [
    { key: "submitted", label: t.submitted, endLabel: t.submitted, colour: "#6d28d9", shape: "circle", points: weeksA.map((w: any, i: number) => ({ i, value: w.applications ?? 0 })) },
    { key: "approved", label: t.approved, endLabel: t.approved, colour: "#0e7c86", dotted: true, shape: "square", points: weeksA.map((w: any, i: number) => ({ i, value: w.approvals ?? 0 })) },
  ];
  const histN = trends.panelB.history.length;
  const seriesB: SeriesDef[] = [
    { key: "history", label: t.history, endLabel: lang === "ur" ? "تاریخ" : "History", colour: "#6d28d9", shape: "circle", points: trends.panelB.history.map((h, i) => ({ i, value: h.value })) },
    {
      key: "forecast", label: t.forecast, endLabel: lang === "ur" ? "پیش گوئی" : "Forecast", colour: "#d97706", dashed: true, shape: "diamond",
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
      <div className="rounded-lg p-3" style={{ background: "var(--surface-muted, rgba(109,40,217,0.06))", border: "1px solid var(--border-strong)" }}>
        <h3 className="text-sm font-bold">{t.insight}</h3>
        <ul className="mt-1 list-disc space-y-1 ps-5 text-sm leading-relaxed">
          {(lang === "ur" ? trends.insightsUr : trends.insights).map((s) => <li key={s} dir="auto">{s}</li>)}
        </ul>
      </div>
      <div className="mb-1 mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {[[String(rangeTotals.submitted), t.totalSubmitted], [String(rangeTotals.approved), t.totalApproved], [String(trends.totals.forecastPeak), t.forecastPeak]].map(([v, l]) => (
          <div key={l} className="stat"><p className="h-page">{v}</p><p className="faint text-xs" dir="auto">{l}</p></div>
        ))}
      </div>
    </>
  );

  return (
    <div ref={wrapRef}>
      {!phone && insightCards}
      <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Range">
        {[4, 8, 12].map((r) => (
          <button key={r} type="button" aria-pressed={range === r} onClick={() => { setRange(r); setSelA(null); }}
            className="btn-secondary min-h-[44px]" style={{ opacity: range === r ? 1 : 0.6 }}>
            {r} {t.weeks}
          </button>
        ))}
        <button type="button" aria-expanded={showTable} onClick={() => setShowTable((v) => !v)} className="btn-secondary min-h-[44px]">
          {showTable ? t.hideTable : t.viewTable}
        </button>
        <button type="button" onClick={downloadCsv} className="btn-secondary min-h-[44px]">{t.downloadCsv}</button>
      </div>
      <p className="faint mt-2 text-xs" dir="auto">{t.hint}</p>

      {emptyA ? (
        <div className="mt-4 rounded-lg p-6 text-center" role="status" style={{ border: "1px dashed var(--border-strong)" }}>
          <h3 className="text-base font-semibold">{t.panelA}</h3>
          <p className="muted mt-1 text-sm">{t.empty}</p>
        </div>
      ) : (
        <Panel id="panel-a" title={t.panelA} labels={weeksA.map((w: any) => (lang === "ur" ? w.labelUr : w.label))} series={seriesA}
          selected={selA} setSelected={setSelA} tooltip={tooltipA} />
      )}

      <Panel id="panel-b" title={t.panelB}
        labels={pointsB.map((p, i) => (lang === "ur" ? (phone ? (p.kind === "history" ? `ہ${i + 1}` : `پ${i - histN + 1}`) : (p.kind === "history" ? `ہفتہ ${i + 1}` : `پیش گوئی ${i - histN + 1}`)) : (p.kind === "history" ? `W${i + 1}` : `F${i - histN + 1}`)))}
        series={seriesB} selected={selB} setSelected={setSelB} tooltip={tooltipB}
        shadeFrom={histN - 1} regionWords={[t.historyWord, t.forecastWord]} band={bandWithJoin} />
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
          <div className="overflow-x-auto">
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
          <div className="overflow-x-auto">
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
