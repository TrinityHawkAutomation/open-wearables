import type { ChartSeries } from "@/components/MetricChart";
import type { DailyPoint } from "./metrics";
import { movingAverage } from "./trends";
import { forecast } from "./forecast";

/**
 * Assemble a chart-ready series: actuals + trailing average, optionally with a
 * forecast tail appended. The forecast's first point is stitched to the last
 * actual so the dashed line connects visually.
 */
export function toChartData(
  series: DailyPoint[],
  { avgWindow = 7, horizonDays = 0 }: { avgWindow?: number; horizonDays?: number } = {},
): ChartSeries[] {
  const avg = movingAverage(series, avgWindow);
  const avgByDate = new Map(avg.map((p) => [p.date, p.value]));

  const rows: ChartSeries[] = series.map((p) => ({
    date: p.date,
    actual: round(p.value),
    average: round(avgByDate.get(p.date) ?? NaN),
    forecast: null,
  }));

  if (horizonDays > 0 && series.length >= 3) {
    const fc = forecast(series, horizonDays);
    if (fc) {
      // Anchor the dashed forecast to the last actual point.
      if (rows.length) rows[rows.length - 1].forecast = rows[rows.length - 1].actual ?? null;
      for (const p of fc.points) {
        rows.push({ date: p.date, actual: null, average: null, forecast: round(p.value) });
      }
    }
  }
  return rows;
}

function round(v: number): number | null {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  return Math.round(v * 100) / 100;
}
