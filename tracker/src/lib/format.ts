import { METRICS, type MetricKey } from "@/lib/analytics/metrics";

export function fmt(value: number, precision = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "—";
  return value.toLocaleString(undefined, {
    minimumFractionDigits: precision,
    maximumFractionDigits: precision,
  });
}

export function fmtMetric(key: MetricKey, value: number): string {
  const def = METRICS[key];
  return `${fmt(value, def.precision)} ${def.unit}`;
}

export function fmtSigned(value: number, precision = 0): string {
  if (Number.isNaN(value)) return "—";
  const s = fmt(Math.abs(value), precision);
  return value > 0 ? `+${s}` : value < 0 ? `−${s}` : s;
}

export function fmtPercent(value: number): string {
  if (Number.isNaN(value)) return "—";
  return `${value > 0 ? "+" : value < 0 ? "−" : ""}${Math.abs(value).toFixed(1)}%`;
}

export function fmtDateShort(iso: string): string {
  const d = new Date(iso.length <= 10 ? iso + "T00:00:00Z" : iso);
  return d.toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone: "UTC" });
}

/**
 * Whether a change in a metric is "good", given its direction. Returns
 * "good" | "bad" | "neutral" for colouring deltas.
 */
export function changeSentiment(key: MetricKey, delta: number): "good" | "bad" | "neutral" {
  if (Number.isNaN(delta) || delta === 0) return "neutral";
  const dir = METRICS[key].direction;
  if (dir === "higher_better") return delta > 0 ? "good" : "bad";
  if (dir === "lower_better") return delta < 0 ? "good" : "bad";
  return "neutral"; // target metrics: direction depends on the target, handled elsewhere
}
