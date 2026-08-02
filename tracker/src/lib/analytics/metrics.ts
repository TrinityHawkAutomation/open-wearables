import type {
  ActivitySummary,
  RecoverySummary,
  SleepSummary,
  TimeSeriesSample,
} from "@/lib/ow/types";

/** A single day's value for one metric. `date` is YYYY-MM-DD (local day). */
export interface DailyPoint {
  date: string;
  value: number;
}

export type MetricDirection = "higher_better" | "lower_better" | "target";

export type MetricKey =
  | "steps"
  | "active_calories_kcal"
  | "total_calories_kcal"
  | "distance_km"
  | "active_minutes"
  | "resting_heart_rate_bpm"
  | "hrv_sdnn_ms"
  | "sleep_hours"
  | "sleep_efficiency_percent"
  | "weight_kg"
  | "calories_in_kcal"
  | "energy_balance_kcal";

export interface MetricDef {
  key: MetricKey;
  label: string;
  unit: string;
  direction: MetricDirection;
  /** decimals to show */
  precision: number;
  /** whether a "reach X by date" style goal makes sense (a level to converge on) */
  supportsTargetDate: boolean;
  /** short helper describing what "good" means */
  hint?: string;
}

export const METRICS: Record<MetricKey, MetricDef> = {
  steps: {
    key: "steps",
    label: "Steps",
    unit: "steps",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: false,
    hint: "Daily movement volume",
  },
  active_calories_kcal: {
    key: "active_calories_kcal",
    label: "Active energy",
    unit: "kcal",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: false,
  },
  total_calories_kcal: {
    key: "total_calories_kcal",
    label: "Total energy out",
    unit: "kcal",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: false,
  },
  distance_km: {
    key: "distance_km",
    label: "Distance",
    unit: "km",
    direction: "higher_better",
    precision: 2,
    supportsTargetDate: false,
  },
  active_minutes: {
    key: "active_minutes",
    label: "Active minutes",
    unit: "min",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: false,
  },
  resting_heart_rate_bpm: {
    key: "resting_heart_rate_bpm",
    label: "Resting HR",
    unit: "bpm",
    direction: "lower_better",
    precision: 0,
    supportsTargetDate: true,
    hint: "Lower usually means better recovery/fitness",
  },
  hrv_sdnn_ms: {
    key: "hrv_sdnn_ms",
    label: "HRV (SDNN)",
    unit: "ms",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: true,
  },
  sleep_hours: {
    key: "sleep_hours",
    label: "Sleep",
    unit: "h",
    direction: "target",
    precision: 1,
    supportsTargetDate: false,
    hint: "Aim for your target band, not endless more",
  },
  sleep_efficiency_percent: {
    key: "sleep_efficiency_percent",
    label: "Sleep efficiency",
    unit: "%",
    direction: "higher_better",
    precision: 0,
    supportsTargetDate: false,
  },
  weight_kg: {
    key: "weight_kg",
    label: "Weight",
    unit: "kg",
    direction: "target",
    precision: 1,
    supportsTargetDate: true,
    hint: "Trend toward your target by a chosen date",
  },
  calories_in_kcal: {
    key: "calories_in_kcal",
    label: "Calories in",
    unit: "kcal",
    direction: "target",
    precision: 0,
    supportsTargetDate: false,
    hint: "Logged manually (not synced from Apple Health)",
  },
  energy_balance_kcal: {
    key: "energy_balance_kcal",
    label: "Energy balance",
    unit: "kcal",
    direction: "target",
    precision: 0,
    supportsTargetDate: false,
    hint: "Calories in minus total energy out (needs both)",
  },
};

export const METRIC_ORDER: MetricKey[] = [
  "weight_kg",
  "steps",
  "active_calories_kcal",
  "total_calories_kcal",
  "calories_in_kcal",
  "energy_balance_kcal",
  "distance_km",
  "active_minutes",
  "sleep_hours",
  "sleep_efficiency_percent",
  "resting_heart_rate_bpm",
  "hrv_sdnn_ms",
];

function localDay(iso: string): string {
  // Timestamps from the API are ISO; the summary `date` fields are already YYYY-MM-DD.
  return iso.length >= 10 ? iso.slice(0, 10) : iso;
}

/** Collapse multiple same-day samples to one point (mean), sorted ascending. */
function toDaily(pairs: Array<[string, number]>): DailyPoint[] {
  const buckets = new Map<string, { sum: number; n: number }>();
  for (const [date, value] of pairs) {
    if (value === null || value === undefined || Number.isNaN(value)) continue;
    const b = buckets.get(date) ?? { sum: 0, n: 0 };
    b.sum += value;
    b.n += 1;
    buckets.set(date, b);
  }
  return [...buckets.entries()]
    .map(([date, { sum, n }]) => ({ date, value: sum / n }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface RawBundle {
  activity: ActivitySummary[];
  sleep: SleepSummary[];
  recovery: RecoverySummary[];
  weight: TimeSeriesSample[];
  restingHr: TimeSeriesSample[];
  hrv: TimeSeriesSample[];
  caloriesIn: DailyPoint[];
}

export type DailySeries = Partial<Record<MetricKey, DailyPoint[]>>;

/**
 * Build per-metric daily series from the raw API + local data. Pure function:
 * everything needed is passed in, nothing is fetched here.
 */
export function buildDailySeries(raw: RawBundle): DailySeries {
  const series: DailySeries = {};

  series.steps = toDaily(raw.activity.map((a) => [a.date, num(a.steps)]));
  series.active_calories_kcal = toDaily(raw.activity.map((a) => [a.date, num(a.active_calories_kcal)]));
  series.total_calories_kcal = toDaily(raw.activity.map((a) => [a.date, num(a.total_calories_kcal)]));
  series.distance_km = toDaily(raw.activity.map((a) => [a.date, div(a.distance_meters, 1000)]));
  series.active_minutes = toDaily(raw.activity.map((a) => [a.date, num(a.active_minutes)]));

  // Prefer timeseries (populated for Apple Health); fall back to the recovery
  // summary for providers that only expose these there.
  const rhrFromTs = toDaily(raw.restingHr.map((r) => [localDay(r.timestamp), r.value]));
  series.resting_heart_rate_bpm = rhrFromTs.length
    ? rhrFromTs
    : toDaily(raw.recovery.map((r) => [r.date, num(r.resting_heart_rate_bpm)]));
  const hrvFromTs = toDaily(raw.hrv.map((r) => [localDay(r.timestamp), r.value]));
  series.hrv_sdnn_ms = hrvFromTs.length
    ? hrvFromTs
    : toDaily(raw.recovery.map((r) => [r.date, num(r.avg_hrv_sdnn_ms)]));

  series.sleep_hours = toDaily(raw.sleep.map((s) => [s.date, div(s.duration_minutes, 60)]));
  series.sleep_efficiency_percent = toDaily(raw.sleep.map((s) => [s.date, num(s.efficiency_percent)]));

  series.weight_kg = toDaily(raw.weight.map((w) => [localDay(w.timestamp), w.value]));

  series.calories_in_kcal = [...raw.caloriesIn].sort((a, b) => a.date.localeCompare(b.date));

  // Energy balance = calories in − total energy out, only on days we have both.
  const outByDay = new Map(series.total_calories_kcal.map((p) => [p.date, p.value]));
  series.energy_balance_kcal = raw.caloriesIn
    .filter((p) => outByDay.has(p.date))
    .map((p) => ({ date: p.date, value: p.value - (outByDay.get(p.date) as number) }))
    .sort((a, b) => a.date.localeCompare(b.date));

  // Drop empty series so callers can treat "no data" uniformly.
  for (const key of Object.keys(series) as MetricKey[]) {
    if (!series[key] || series[key]!.length === 0) delete series[key];
  }
  return series;
}

function num(v: number | null | undefined): number {
  return v === null || v === undefined ? NaN : v;
}

function div(v: number | null | undefined, by: number): number {
  return v === null || v === undefined ? NaN : v / by;
}
