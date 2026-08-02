import type { DailyPoint } from "./metrics";

/**
 * Deterministic, explainable forecasting. Two ingredients:
 *  - ordinary least-squares linear regression over day-index → value, to get a
 *    trend (slope per day) and confidence (R²);
 *  - exponentially weighted moving average (EWMA) for a "recent level" that is
 *    less sensitive to old data than a plain mean.
 *
 * The forecast blends the EWMA level with the regression trend, which behaves
 * sensibly for both flat-but-noisy metrics (steps) and drifting ones (weight).
 */

export interface LinearFit {
  slopePerDay: number;
  intercept: number; // value at dayIndex 0 (first point)
  r2: number;
  firstDate: string;
  lastDate: string;
  n: number;
}

function dayIndex(dateISO: string, epochISO: string): number {
  const a = Date.parse(dateISO + "T00:00:00Z");
  const b = Date.parse(epochISO + "T00:00:00Z");
  return Math.round((a - b) / 86_400_000);
}

export function linearFit(series: DailyPoint[]): LinearFit | null {
  const clean = series.filter((p) => Number.isFinite(p.value));
  if (clean.length < 3) return null;

  const epoch = clean[0].date;
  const xs = clean.map((p) => dayIndex(p.date, epoch));
  const ys = clean.map((p) => p.value);
  const n = clean.length;

  const meanX = xs.reduce((a, b) => a + b, 0) / n;
  const meanY = ys.reduce((a, b) => a + b, 0) / n;

  let sxx = 0;
  let sxy = 0;
  let syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - meanX;
    const dy = ys[i] - meanY;
    sxx += dx * dx;
    sxy += dx * dy;
    syy += dy * dy;
  }
  if (sxx === 0) return null;

  const slope = sxy / sxx;
  const intercept = meanY - slope * meanX;
  const r2 = syy === 0 ? 1 : (sxy * sxy) / (sxx * syy);

  return {
    slopePerDay: slope,
    intercept,
    r2,
    firstDate: clean[0].date,
    lastDate: clean[clean.length - 1].date,
    n,
  };
}

/** EWMA "current level" using span-based smoothing (like pandas ewm(span)). */
export function ewma(series: DailyPoint[], span = 7): number {
  const clean = series.filter((p) => Number.isFinite(p.value));
  if (clean.length === 0) return NaN;
  const alpha = 2 / (span + 1);
  let level = clean[0].value;
  for (let i = 1; i < clean.length; i++) {
    level = alpha * clean[i].value + (1 - alpha) * level;
  }
  return level;
}

export interface ForecastPoint {
  date: string;
  value: number;
}

export interface Forecast {
  fit: LinearFit;
  /** blended current level the forecast starts from */
  level: number;
  slopePerDay: number;
  horizonDays: number;
  points: ForecastPoint[];
  /** value at the end of the horizon */
  projected: number;
  confidence: "low" | "medium" | "high";
}

function addDays(dateISO: string, days: number): string {
  const d = new Date(Date.parse(dateISO + "T00:00:00Z"));
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function confidenceFrom(fit: LinearFit): "low" | "medium" | "high" {
  if (fit.n >= 21 && fit.r2 >= 0.5) return "high";
  if (fit.n >= 10 && fit.r2 >= 0.2) return "medium";
  return "low";
}

/**
 * Project forward `horizonDays` from the last observed day. Uses the EWMA level
 * as the anchor (so we start from "where we actually are") and the regression
 * slope as the drift.
 */
export function forecast(series: DailyPoint[], horizonDays = 30): Forecast | null {
  const fit = linearFit(series);
  if (!fit) return null;

  const level = ewma(series, 7);
  const start = fit.lastDate;
  const points: ForecastPoint[] = [];
  for (let d = 1; d <= horizonDays; d++) {
    points.push({ date: addDays(start, d), value: level + fit.slopePerDay * d });
  }
  return {
    fit,
    level,
    slopePerDay: fit.slopePerDay,
    horizonDays,
    points,
    projected: level + fit.slopePerDay * horizonDays,
    confidence: confidenceFrom(fit),
  };
}

export interface TargetProjection {
  target: number;
  /** current blended level */
  current: number;
  /** current daily rate of change (from regression) */
  currentRatePerDay: number;
  /** are we currently moving toward the target? */
  onTrack: boolean;
  /** projected value on the target date, at the current rate */
  projectedOnDate?: number;
  /** gap between projection and target on that date */
  gapOnDate?: number;
  /** daily rate required from now to hit target exactly on the target date */
  requiredRatePerDay?: number;
  /** how much the daily rate must change vs current */
  rateAdjustmentPerDay?: number;
  /** if no date given: projected calendar days to reach target at current rate */
  etaDays?: number;
  targetDate?: string;
}

/**
 * Given a target level (and optionally a date to hit it by), compute what the
 * current trajectory implies and what pace is required to get back on target.
 */
export function projectToTarget(
  series: DailyPoint[],
  target: number,
  targetDate?: string,
): TargetProjection | null {
  const fit = linearFit(series);
  if (!fit) return null;
  const current = ewma(series, 7);
  const rate = fit.slopePerDay;
  const needsToRise = target > current;
  const onTrack = Math.abs(target - current) < 1e-9 ? true : needsToRise ? rate > 0 : rate < 0;

  if (targetDate) {
    const days = Math.max(1, dayIndex(targetDate, fit.lastDate));
    const projectedOnDate = current + rate * days;
    const requiredRatePerDay = (target - current) / days;
    return {
      target,
      current,
      currentRatePerDay: rate,
      onTrack,
      projectedOnDate,
      gapOnDate: projectedOnDate - target,
      requiredRatePerDay,
      rateAdjustmentPerDay: requiredRatePerDay - rate,
      targetDate,
    };
  }

  // No date: estimate ETA at current rate (if moving the right way).
  let etaDays: number | undefined;
  if (Math.abs(rate) > 1e-9 && onTrack) {
    etaDays = Math.max(0, Math.round((target - current) / rate));
  }
  return {
    target,
    current,
    currentRatePerDay: rate,
    onTrack,
    etaDays,
  };
}
