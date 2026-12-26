// @ts-ignore - plain .mjs module, unit-tested directly by scripts/test-trends.mjs
import { pktWeekStart as pktWeekStartJs, buildWeeklyTrends as buildWeeklyTrendsJs, monotonePath as monotonePathJs } from "./trends.mjs";

export interface TrendWeek {
  weekStart: string;
  label: string;
  applications: number | null;
  approvals: number | null;
  forecast: number | null;
  isForecast: boolean;
}

export interface WeeklyTrends {
  weeks: TrendWeek[];
  totals: {
    applications: number;
    approvals: number;
    forecastPeak: number;
    forecastWeeks: number;
    actualWeeks: number;
  };
}

export const pktWeekStart: (date: Date | string) => string | null = pktWeekStartJs;
export const buildWeeklyTrends: (input: {
  submittedAt?: (Date | string)[];
  approvedAt?: (Date | string)[];
  forecast?: number[];
  now?: Date | string;
}) => WeeklyTrends = buildWeeklyTrendsJs as unknown as (input: {
  submittedAt?: (Date | string)[];
  approvedAt?: (Date | string)[];
  forecast?: number[];
  now?: Date | string;
}) => WeeklyTrends;
export const monotonePath: (points: { x: number; y: number }[]) => string = monotonePathJs;
