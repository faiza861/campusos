// @ts-ignore - plain .mjs module, unit-tested directly by scripts/test-trends.mjs
import { pktWeekStart as pktWeekStartJs, buildWeeklyTrends as buildWeeklyTrendsJs, buildAdminTrends as buildAdminTrendsJs, monotonePath as monotonePathJs } from "./trends.mjs";

export interface TrendWeek {
  weekStart: string;
  label: string;
  labelUr: string;
  applications: number | null;
  approvals: number | null;
  forecast: number | null;
  isForecast: boolean;
}

export interface AdminTrends {
  panelA: {
    weeks: TrendWeek[];
    totals: { applications: number; approvals: number };
  };
  panelB: {
    history: { index: number; label: string; labelUr: string; value: number; period: string }[];
    forecast: { index: number; label: string; labelUr: string; value: number; period: string; lower: number | null; upper: number | null }[];
    historyAverage: number;
    interval: { level: number; df: number; tCritical: number; residualStdError: number; slope: number; intercept: number; formula: string } | null;
    intervalNote: string;
    intervalNoteUr: string;
    backtest: { holdoutWeeks: number; trainWeeks: number; mae: number | null; rmse: number | null; sentence: string; sentenceUr: string };
    method: string;
    methodText: string;
    methodTextUr: string;
  };
  insights: string[];
  insightsUr: string[];
  capacity: { exists: boolean; note: string };
  totals: { applications: number; approvals: number; forecastPeak: number; historyAverage: number };
  caption: string;
}

export const pktWeekStart: (date: Date | string) => string | null = pktWeekStartJs;
export const buildWeeklyTrends: (input: {
  submittedAt?: (Date | string)[];
  approvedAt?: (Date | string)[];
  forecast?: number[];
  now?: Date | string;
}) => { weeks: TrendWeek[]; totals: Record<string, number> } = buildWeeklyTrendsJs as never;
export const buildAdminTrends: (input: {
  submittedAt?: (Date | string)[];
  approvedAt?: (Date | string)[];
  history?: { applications: number; period: string; weekLabel?: string }[];
  now?: Date | string;
}) => AdminTrends = buildAdminTrendsJs as never;
export const monotonePath: (points: { x: number; y: number }[]) => string = monotonePathJs;
