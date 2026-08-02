import { loadDailySeries } from "@/lib/data";
import { getGoalMap } from "@/lib/db/repo";
import { METRICS, METRIC_ORDER, type MetricKey } from "@/lib/analytics/metrics";
import { forecast } from "@/lib/analytics/forecast";
import { assessGoal } from "@/lib/analytics/insights";
import { toChartData } from "@/lib/analytics/chartData";
import { fmt, fmtSigned } from "@/lib/format";
import { metricColor } from "@/lib/colors";
import { Card, EmptyState, Badge, Stat } from "@/components/ui";
import { MetricChart } from "@/components/MetricChart";

export const dynamic = "force-dynamic";

const HORIZON = 30;

const CONF_TONE = { high: "good", medium: "warn", low: "bad" } as const;

export default async function ForecastsPage() {
  const { series } = await loadDailySeries(90);
  const goals = await getGoalMap();

  const tracked = METRIC_ORDER.filter((k) => (series[k]?.length ?? 0) >= 3);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Forecasts &amp; projections</h1>
        <p className="text-sm text-text-muted">
          {HORIZON}-day projection from recent actuals (EWMA level + regression trend). Dashed line is the
          forecast; amber line is a goal target.
        </p>
      </div>

      {tracked.length === 0 && (
        <EmptyState
          title="Need at least 3 days of data to project"
          hint="Import more Apple Health history to unlock forecasts."
        />
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        {tracked.map((key: MetricKey) => {
          const def = METRICS[key];
          const data = series[key] ?? [];
          const fc = forecast(data, HORIZON);
          if (!fc) return null;
          const goalRow = goals[key];
          const insight = goalRow
            ? assessGoal(
                { metricKey: key, targetValue: goalRow.targetValue, targetDate: goalRow.targetDate },
                series,
              )
            : null;

          const perWeek = fc.slopePerDay * 7;
          return (
            <Card
              key={key}
              title={def.label}
              subtitle={`Projecting to ${fc.points[fc.points.length - 1]?.date ?? ""}`}
              action={<Badge tone={CONF_TONE[fc.confidence]}>{fc.confidence} confidence</Badge>}
            >
              <MetricChart
                data={toChartData(data, { horizonDays: HORIZON })}
                color={metricColor(key)}
                unit={def.unit}
                precision={def.precision}
                target={goalRow?.targetValue}
              />
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
                <Stat label="Now (EWMA)" value={`${fmt(fc.level, def.precision)}`} sub={def.unit} />
                <Stat
                  label="Weekly trend"
                  value={fmtSigned(perWeek, def.precision)}
                  sub={`${def.unit}/wk`}
                />
                <Stat
                  label={`In ${HORIZON}d`}
                  value={`${fmt(fc.projected, def.precision)}`}
                  sub={def.unit}
                />
              </div>
              {insight && insight.status !== "insufficient_data" && (
                <div className="mt-3 rounded-lg border border-border bg-surface-2 p-3">
                  <p className="text-sm font-medium">{insight.headline}</p>
                  <p className="mt-1 text-xs text-text-muted">{insight.detail}</p>
                </div>
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}
