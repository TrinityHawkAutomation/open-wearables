import { loadDailySeries } from "@/lib/data";
import { getGoalMap } from "@/lib/db/repo";
import { METRICS, METRIC_ORDER, type MetricKey } from "@/lib/analytics/metrics";
import { periodOverPeriod, stats } from "@/lib/analytics/trends";
import { toChartData } from "@/lib/analytics/chartData";
import { fmt, fmtPercent, fmtSigned, changeSentiment } from "@/lib/format";
import { metricColor } from "@/lib/colors";
import { Card, EmptyState, Badge } from "@/components/ui";
import { MetricChart } from "@/components/MetricChart";
import { RangeSelector } from "@/components/RangeSelector";

export const dynamic = "force-dynamic";

const ALLOWED_DAYS = new Set([7, 30, 90, 180]);

export default async function TrendsPage({
  searchParams,
}: {
  searchParams: Promise<{ days?: string }>;
}) {
  const { days: daysParam } = await searchParams;
  const days = ALLOWED_DAYS.has(Number(daysParam)) ? Number(daysParam) : 30;
  const compareWindow = days <= 14 ? 3 : days <= 45 ? 7 : 14;

  const { series } = await loadDailySeries(days);
  const goals = await getGoalMap();

  const tracked = METRIC_ORDER.filter((k) => (series[k]?.length ?? 0) >= 2);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Trends</h1>
          <p className="text-sm text-text-muted">
            Rolling 7-day average over the raw daily values, with period-over-period change.
          </p>
        </div>
        <RangeSelector current={days} />
      </div>

      {tracked.length === 0 && (
        <EmptyState title="Not enough data in this range" hint="Try a longer range or import more history." />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {tracked.map((key: MetricKey) => {
          const def = METRICS[key];
          const data = series[key] ?? [];
          const s = stats(data);
          const wow = periodOverPeriod(data, compareWindow);
          const goal = goals[key];
          const sentiment =
            def.direction === "target" ? "neutral" : changeSentiment(key, wow.absoluteChange);
          return (
            <Card
              key={key}
              title={
                <span className="flex items-center gap-2">
                  {def.label}
                  <span className="text-xs font-normal text-text-muted">
                    {def.unit} · avg {fmt(s.mean, def.precision)}
                  </span>
                </span>
              }
              action={
                Number.isNaN(wow.percentChange) ? (
                  <Badge>new</Badge>
                ) : (
                  <Badge tone={sentiment === "good" ? "good" : sentiment === "bad" ? "bad" : "neutral"}>
                    {fmtSigned(wow.absoluteChange, def.precision)} ({fmtPercent(wow.percentChange)})
                  </Badge>
                )
              }
            >
              <MetricChart
                data={toChartData(data)}
                color={metricColor(key)}
                unit={def.unit}
                precision={def.precision}
                target={goal?.targetValue}
              />
              <div className="mt-2 flex gap-4 text-xs text-text-muted">
                <span>min {fmt(s.min, def.precision)}</span>
                <span>max {fmt(s.max, def.precision)}</span>
                <span>latest {fmt(s.latest?.value ?? NaN, def.precision)}</span>
              </div>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
