import { loadDailySeries } from "@/lib/data";
import { getGoalMap } from "@/lib/db/repo";
import { METRICS, METRIC_ORDER, type MetricKey } from "@/lib/analytics/metrics";
import { periodOverPeriod, stats } from "@/lib/analytics/trends";
import { toChartData } from "@/lib/analytics/chartData";
import { fmt, fmtPercent, changeSentiment } from "@/lib/format";
import { metricColor } from "@/lib/colors";
import { Card, Stat, EmptyState, Badge } from "@/components/ui";
import { MetricChart } from "@/components/MetricChart";
import { UploadPanel } from "@/components/UploadPanel";

export const dynamic = "force-dynamic";

// Metrics worth surfacing as headline cards on the dashboard.
const HEADLINE: MetricKey[] = [
  "weight_kg",
  "steps",
  "active_calories_kcal",
  "sleep_hours",
  "resting_heart_rate_bpm",
  "hrv_sdnn_ms",
];

export default async function DashboardPage() {
  const { series } = await loadDailySeries(30);
  const goals = await getGoalMap();
  const hasAnyData = Object.keys(series).length > 0;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div>
          <h1 className="text-xl font-semibold">Daily summary</h1>
          <p className="text-sm text-text-muted">Latest values and 7-day change from your Apple Health data.</p>
        </div>
      </div>

      {!hasAnyData && (
        <EmptyState
          title="No health data yet"
          hint="Import an Apple Health export below, or check the connection to your Open Wearables instance."
        />
      )}

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {HEADLINE.map((key) => {
          const data = series[key] ?? [];
          const s = stats(data);
          const wow = periodOverPeriod(data, 7);
          const def = METRICS[key];
          const latest = s.latest?.value ?? NaN;
          const sentiment =
            def.direction === "target" ? "neutral" : changeSentiment(key, wow.absoluteChange);
          return (
            <Stat
              key={key}
              label={def.label}
              value={Number.isNaN(latest) ? "—" : `${fmt(latest, def.precision)}`}
              sub={
                Number.isNaN(wow.percentChange)
                  ? def.unit
                  : `${fmtPercent(wow.percentChange)} vs prev wk`
              }
              tone={sentiment}
            />
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {HEADLINE.filter((k) => (series[k]?.length ?? 0) >= 2)
          .slice(0, 2)
          .map((key) => {
            const def = METRICS[key];
            const goal = goals[key];
            return (
              <Card
                key={key}
                title={def.label}
                subtitle={`Last 30 days${def.hint ? ` · ${def.hint}` : ""}`}
                action={goal ? <Badge tone="accent">target {fmt(goal.targetValue, def.precision)}</Badge> : null}
              >
                <MetricChart
                  data={toChartData(series[key] ?? [])}
                  color={metricColor(key)}
                  unit={def.unit}
                  precision={def.precision}
                  target={goal?.targetValue}
                />
              </Card>
            );
          })}
      </div>

      <Card title="Data freshness" subtitle="Manual export keeps this current — re-import periodically.">
        <UploadPanel />
      </Card>

      <p className="text-xs text-text-muted">
        Tracking {Object.keys(series).length} of {METRIC_ORDER.length} possible metrics. Calories-in and
        macros are entered on the Goals page (Apple Health does not sync nutrition through this platform).
      </p>
    </div>
  );
}
