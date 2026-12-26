"use client";

import { useEffect, useMemo, useRef, useState } from "react";
// @ts-ignore - plain .mjs module, unit-tested directly by scripts/test-trends.mjs
import { monotonePath } from "@/lib/trends.mjs";

export interface TrendWeek {
  weekStart: string;
  label: string;
  applications: number | null;
  approvals: number | null;
  forecast: number | null;
  isForecast: boolean;
}

type SeriesKey = "applications" | "approvals" | "forecast";

const SERIES: { key: SeriesKey; colour: string; dashed?: boolean }[] = [
  { key: "applications", colour: "#6d28d9" },
  { key: "approvals", colour: "#0e7c86" },
  { key: "forecast", colour: "#d97706", dashed: true },
];

const TEXT = {
  en: {
    applications: "Applications submitted",
    approvals: "Approvals",
    forecast: "Workload forecast",
    weekOf: "Week of",
    forecastWeek: "Forecast week of",
    viewTable: "View as table",
    hideTable: "Hide table",
    week: "Week",
    totalSubmitted: "Applications submitted (all weeks shown)",
    totalApprovals: "Approvals recorded (all weeks shown)",
    forecastPeak: "Forecast peak (applications/week)",
    hint: "Hover, tap, or use the arrow keys to read exact values. Click a legend item to show or hide a line.",
  },
  ur: {
    applications: "جمع شدہ درخواستیں",
    approvals: "منظوریاں",
    forecast: "کام کے بوجھ کی پیش گوئی",
    weekOf: "ہفتہ از",
    forecastWeek: "پیش گوئی کا ہفتہ از",
    viewTable: "جدول دیکھیں",
    hideTable: "جدول چھپائیں",
    week: "ہفتہ",
    totalSubmitted: "جمع شدہ درخواستیں (تمام دکھائے گئے ہفتے)",
    totalApprovals: "ریکارڈ شدہ منظوریاں (تمام دکھائے گئے ہفتے)",
    forecastPeak: "پیش گوئی کی بلند ترین سطح (درخواستیں/ہفتہ)",
    hint: "درست قدریں پڑھنے کے لیے ہوور کریں، ٹیپ کریں یا تیر کے بٹن استعمال کریں۔ لائن دکھانے یا چھپانے کے لیے لیجنڈ پر کلک کریں۔",
  },
} as const;

const W = 720;
const H = 320;
const PAD = { left: 46, right: 18, top: 18, bottom: 40 };

export default function TrendsChart({
  weeks,
  totals,
  lang = "en",
}: {
  weeks: TrendWeek[];
  totals: { applications: number; approvals: number; forecastPeak: number };
  lang?: "en" | "ur";
}) {
  const t = TEXT[lang];
  const [visible, setVisible] = useState<Record<SeriesKey, boolean>>({
    applications: true,
    approvals: true,
    forecast: true,
  });
  const [selected, setSelected] = useState<number | null>(null);
  const [showTable, setShowTable] = useState(false);
  const [progress, setProgress] = useState(0);
  const started = useRef(false);

  // Lines grow from 0 to their exact final values once, on first view,
  // in under a second. Reduced motion: final chart at once.
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setProgress(1);
      return;
    }
    const start = performance.now();
    const duration = 800;
    let raf = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - start) / duration);
      setProgress(1 - Math.pow(1 - p, 3));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);

  const maxValue = useMemo(() => {
    const values = weeks.flatMap((w) => [w.applications ?? 0, w.approvals ?? 0, w.forecast ?? 0]);
    const raw = Math.max(1, ...values);
    const step = raw <= 10 ? 2 : raw <= 25 ? 5 : raw <= 60 ? 10 : 20;
    return Math.ceil(raw / step) * step;
  }, [weeks]);

  const plotW = W - PAD.left - PAD.right;
  const plotH = H - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (weeks.length <= 1 ? plotW / 2 : (i / (weeks.length - 1)) * plotW);
  const y = (v: number) => PAD.top + plotH - (v / maxValue) * plotH;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map((f) => Math.round(maxValue * f));

  const pointsFor = (key: SeriesKey) => {
    const pts: { x: number; y: number; i: number; value: number }[] = [];
    weeks.forEach((w, i) => {
      const value = w[key];
      if (value !== null && value !== undefined) pts.push({ x: x(i), y: y(value * progress), i, value });
    });
    // The dashed forecast continues from the last actual applications point.
    if (key === "forecast" && pts.length) {
      const lastActual = [...weeks].reverse().findIndex((w) => !w.isForecast);
      if (lastActual >= 0) {
        const i = weeks.length - 1 - lastActual;
        const base = weeks[i].applications ?? 0;
        pts.unshift({ x: x(i), y: y(base * progress), i, value: base });
      }
    }
    return pts;
  };

  const toggle = (key: SeriesKey) => {
    setVisible((v) => {
      const next = { ...v, [key]: !v[key] };
      // At least one line must stay visible.
      return Object.values(next).some(Boolean) ? next : v;
    });
  };

  const tooltipText = (i: number) => {
    const w = weeks[i];
    if (w.isForecast) return `${t.forecastWeek} ${w.label}: ${w.forecast} ${t.applications.toLowerCase()}`;
    return `${t.weekOf} ${w.label}: ${w.applications} ${t.applications.toLowerCase()}, ${w.approvals} ${t.approvals.toLowerCase()}`;
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    e.preventDefault();
    setSelected((s) => {
      const current = s ?? 0;
      const next = e.key === "ArrowRight" ? current + 1 : current - 1;
      return Math.max(0, Math.min(weeks.length - 1, next));
    });
  };

  const summary: [string, string][] = [
    [String(totals.applications), t.totalSubmitted],
    [String(totals.approvals), t.totalApprovals],
    [String(totals.forecastPeak), t.forecastPeak],
  ];

  return (
    <div>
      <div className="mb-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summary.map(([value, label]) => (
          <div key={label} className="stat">
            <p className="h-page">{value}</p>
            <p className="faint text-xs">{label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Chart legend">
        {SERIES.map((s) => (
          <button
            key={s.key}
            type="button"
            onClick={() => toggle(s.key)}
            aria-pressed={visible[s.key]}
            className="btn-secondary min-h-[44px]"
            style={{ opacity: visible[s.key] ? 1 : 0.45 }}
          >
            <span
              aria-hidden="true"
              className="inline-block h-0 w-6 border-t-[3px]"
              style={{ borderColor: s.colour, borderTopStyle: s.dashed ? "dashed" : "solid" }}
            />
            {t[s.key]}
          </button>
        ))}
        <button
          type="button"
          onClick={() => setShowTable((v) => !v)}
          aria-expanded={showTable}
          className="btn-secondary min-h-[44px]"
        >
          {showTable ? t.hideTable : t.viewTable}
        </button>
      </div>
      <p className="faint mt-2 text-xs">{t.hint}</p>

      {/* Chart keeps a left-to-right time axis in both languages; labels
          around it follow the interface language and direction. */}
      <div className="relative mt-2" dir="ltr">
        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="chart w-full"
          role="img"
          aria-label={`${t.applications}, ${t.approvals}, ${t.forecast}. ${weeks.map((_, i) => tooltipText(i)).join(". ")}`}
          tabIndex={0}
          onKeyDown={onKeyDown}
          onMouseLeave={() => setSelected(null)}
        >
          {ticks.map((tick) => (
            <g key={tick}>
              <line
                x1={PAD.left}
                x2={W - PAD.right}
                y1={y(tick)}
                y2={y(tick)}
                stroke="var(--border-strong)"
                strokeDasharray="4 4"
                strokeWidth="1"
              />
              <text x={PAD.left - 8} y={y(tick) + 4} fontSize="12" textAnchor="end">
                {tick}
              </text>
            </g>
          ))}
          {weeks.map((w, i) => (
            <text key={w.weekStart} x={x(i)} y={H - 14} fontSize="12" textAnchor="middle">
              {w.label}
            </text>
          ))}
          {SERIES.filter((s) => visible[s.key]).map((s) => {
            const pts = pointsFor(s.key);
            if (!pts.length) return null;
            const line = monotonePath(pts);
            const area = `${line} L ${pts[pts.length - 1].x} ${y(0)} L ${pts[0].x} ${y(0)} Z`;
            return (
              <g key={s.key}>
                <path d={area} fill={s.colour} opacity="0.12" />
                <path
                  d={line}
                  fill="none"
                  stroke={s.colour}
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray={s.dashed ? "7 6" : undefined}
                />
                {pts.map((p) => (
                  <circle
                    key={`${s.key}-${p.i}`}
                    cx={p.x}
                    cy={p.y}
                    r={selected === p.i ? 6 : 4}
                    fill={s.colour}
                    stroke="var(--surface)"
                    strokeWidth="2"
                  />
                ))}
              </g>
            );
          })}
          {weeks.map((w, i) => (
            <rect
              key={`hit-${w.weekStart}`}
              x={x(i) - plotW / Math.max(1, weeks.length) / 2}
              y={PAD.top}
              width={plotW / Math.max(1, weeks.length)}
              height={plotH}
              fill="transparent"
              onMouseEnter={() => setSelected(i)}
              onClick={() => setSelected(i)}
            >
              <title>{tooltipText(i)}</title>
            </rect>
          ))}
        </svg>
        {selected !== null && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 rounded-lg px-3 py-2 text-sm shadow-md"
            style={{
              left: `${Math.max(12, Math.min(88, (x(selected) / W) * 100))}%`,
              top: 0,
              background: "var(--surface)",
              color: "var(--text)",
              border: "1px solid var(--border-strong)",
            }}
            dir={lang === "ur" ? "rtl" : "ltr"}
          >
            {tooltipText(selected)}
          </div>
        )}
      </div>
      <p className="sr-only" role="status" aria-live="polite">
        {selected !== null ? tooltipText(selected) : ""}
      </p>

      {showTable && (
        <div className="mt-3 overflow-x-auto">
          <table className="tbl min-w-[420px]">
            <thead>
              <tr>
                <th>{t.week}</th>
                <th>{t.applications}</th>
                <th>{t.approvals}</th>
                <th>{t.forecast}</th>
              </tr>
            </thead>
            <tbody>
              {weeks.map((w) => (
                <tr key={w.weekStart}>
                  <td>
                    {w.isForecast ? `${t.forecastWeek} ${w.label}` : `${t.weekOf} ${w.label}`}
                  </td>
                  <td>{w.applications ?? "—"}</td>
                  <td>{w.approvals ?? "—"}</td>
                  <td>{w.forecast ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
