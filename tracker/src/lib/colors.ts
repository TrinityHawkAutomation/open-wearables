import type { MetricKey } from "@/lib/analytics/metrics";

export const METRIC_COLORS: Record<MetricKey, string> = {
  weight_kg: "#4cc9f0",
  steps: "#4ade80",
  active_calories_kcal: "#fbbf24",
  total_calories_kcal: "#f59e0b",
  calories_in_kcal: "#f472b6",
  energy_balance_kcal: "#a78bfa",
  distance_km: "#34d399",
  active_minutes: "#22d3ee",
  sleep_hours: "#818cf8",
  sleep_efficiency_percent: "#c084fc",
  resting_heart_rate_bpm: "#fb7185",
  hrv_sdnn_ms: "#2dd4bf",
};

export function metricColor(key: MetricKey): string {
  return METRIC_COLORS[key] ?? "#4cc9f0";
}
