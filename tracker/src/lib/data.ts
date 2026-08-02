import "server-only";

import { owClient } from "@/lib/ow/client";
import { calorieDailyPoints } from "@/lib/db/repo";
import { buildDailySeries, type DailySeries, type RawBundle } from "@/lib/analytics/metrics";

export interface DateRange {
  start: Date;
  end: Date;
}

export function rangeForDays(days: number): DateRange {
  const end = new Date();
  const start = new Date(end.getTime() - days * 86_400_000);
  return { start, end };
}

function isoDay(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/**
 * Load everything needed for the analytics layer over the last `days`.
 * Tolerant by design: a failure fetching one source (e.g. no weight data yet)
 * degrades to an empty series rather than blanking the whole dashboard.
 */
export async function loadDailySeries(days: number): Promise<{ series: DailySeries; range: DateRange }> {
  const range = rangeForDays(days);

  // Weight, resting HR and HRV are exposed as timeseries. For Apple Health the
  // recovery-summary endpoint is empty (only recovery-scoring providers like
  // Whoop/Oura populate it), so we source these from timeseries and keep the
  // recovery summary as a fallback.
  const [activity, sleep, recovery, vitals, caloriesIn] = await Promise.all([
    owClient.activitySummaries(range.start, range.end).catch(() => []),
    owClient.sleepSummaries(range.start, range.end).catch(() => []),
    owClient.recoverySummaries(range.start, range.end).catch(() => []),
    owClient
      .timeseries(["weight", "resting_heart_rate", "heart_rate_variability_sdnn"], range.start, range.end, "1hour")
      .catch(() => []),
    calorieDailyPoints(isoDay(range.start), isoDay(range.end)).catch(() => []),
  ]);

  const byType = (t: string) => vitals.filter((s) => s.type === t);
  const raw: RawBundle = {
    activity,
    sleep,
    recovery,
    weight: byType("weight"),
    restingHr: byType("resting_heart_rate"),
    hrv: byType("heart_rate_variability_sdnn"),
    caloriesIn,
  };
  return { series: buildDailySeries(raw), range };
}
