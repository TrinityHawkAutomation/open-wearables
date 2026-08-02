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

  const [activity, sleep, recovery, weight, caloriesIn] = await Promise.all([
    owClient.activitySummaries(range.start, range.end).catch(() => []),
    owClient.sleepSummaries(range.start, range.end).catch(() => []),
    owClient.recoverySummaries(range.start, range.end).catch(() => []),
    owClient.timeseries(["weight"], range.start, range.end, "1hour").catch(() => []),
    calorieDailyPoints(isoDay(range.start), isoDay(range.end)).catch(() => []),
  ]);

  const raw: RawBundle = { activity, sleep, recovery, weight, caloriesIn };
  return { series: buildDailySeries(raw), range };
}
