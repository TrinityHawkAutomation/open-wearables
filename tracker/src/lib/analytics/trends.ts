import type { DailyPoint } from "./metrics";

export interface SeriesStats {
  count: number;
  latest: DailyPoint | null;
  mean: number;
  min: number;
  max: number;
  /** simple sum, useful for cumulative metrics like steps */
  sum: number;
}

export function stats(series: DailyPoint[]): SeriesStats {
  if (series.length === 0) {
    return { count: 0, latest: null, mean: NaN, min: NaN, max: NaN, sum: 0 };
  }
  let sum = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const p of series) {
    sum += p.value;
    if (p.value < min) min = p.value;
    if (p.value > max) max = p.value;
  }
  return {
    count: series.length,
    latest: series[series.length - 1],
    mean: sum / series.length,
    min,
    max,
    sum,
  };
}

/** Trailing simple moving average aligned to each point. */
export function movingAverage(series: DailyPoint[], window: number): DailyPoint[] {
  if (window <= 1) return series;
  const out: DailyPoint[] = [];
  for (let i = 0; i < series.length; i++) {
    const from = Math.max(0, i - window + 1);
    let sum = 0;
    for (let j = from; j <= i; j++) sum += series[j].value;
    out.push({ date: series[i].date, value: sum / (i - from + 1) });
  }
  return out;
}

/** Mean of the last `n` points (or all, if fewer). */
export function trailingMean(series: DailyPoint[], n: number): number {
  if (series.length === 0) return NaN;
  const slice = series.slice(-n);
  return slice.reduce((s, p) => s + p.value, 0) / slice.length;
}

export interface PeriodComparison {
  current: number;
  previous: number;
  absoluteChange: number;
  percentChange: number;
}

/**
 * Compare the mean of the most recent `window` days to the `window` days before
 * that. Returns NaN-filled result when there isn't enough data.
 */
export function periodOverPeriod(series: DailyPoint[], window: number): PeriodComparison {
  const current = trailingMean(series, window);
  const previousSlice = series.slice(-2 * window, -window);
  const previous = previousSlice.length
    ? previousSlice.reduce((s, p) => s + p.value, 0) / previousSlice.length
    : NaN;
  const absoluteChange = current - previous;
  const percentChange = previous ? (absoluteChange / previous) * 100 : NaN;
  return { current, previous, absoluteChange, percentChange };
}
