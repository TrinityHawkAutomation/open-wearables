import { METRICS, type DailySeries, type MetricKey } from "./metrics";
import { projectToTarget, type TargetProjection } from "./forecast";
import { periodOverPeriod, trailingMean } from "./trends";

export interface GoalInput {
  metricKey: string;
  targetValue: number;
  targetDate?: string | null;
}

export type GoalStatus = "on_track" | "at_risk" | "off_track" | "achieved" | "insufficient_data";

export interface GoalInsight {
  metricKey: MetricKey;
  label: string;
  unit: string;
  precision: number;
  target: number;
  targetDate?: string | null;
  current: number;
  recent7dMean: number;
  weekOverWeekPercent: number;
  status: GoalStatus;
  projection: TargetProjection | null;
  /** human-readable "what to do" line, deterministic (no LLM) */
  headline: string;
  detail: string;
}

function isMetricKey(k: string): k is MetricKey {
  return k in METRICS;
}

/** Round to a sensible number of decimals for display in text. */
function r(v: number, p = 1): string {
  if (!Number.isFinite(v)) return "—";
  return v.toLocaleString(undefined, { maximumFractionDigits: p });
}

/**
 * Turn a goal + its metric series into a deterministic assessment: status, the
 * required daily pace to get back on target, and a plain-English headline. This
 * is the ground truth the Claude narrative is asked to phrase nicely — the
 * numbers never come from the model.
 */
export function assessGoal(goal: GoalInput, series: DailySeries): GoalInsight | null {
  if (!isMetricKey(goal.metricKey)) return null;
  const def = METRICS[goal.metricKey];
  const data = series[goal.metricKey] ?? [];

  const recent7dMean = trailingMean(data, 7);
  const wow = periodOverPeriod(data, 7).percentChange;
  const projection = projectToTarget(data, goal.targetValue, goal.targetDate ?? undefined);
  const current = projection?.current ?? recent7dMean;

  if (!projection || data.length < 3) {
    return {
      metricKey: goal.metricKey,
      label: def.label,
      unit: def.unit,
      precision: def.precision,
      target: goal.targetValue,
      targetDate: goal.targetDate,
      current,
      recent7dMean,
      weekOverWeekPercent: wow,
      status: "insufficient_data",
      projection,
      headline: "Not enough data yet",
      detail: "Log or sync a few more days and this goal will start projecting.",
    };
  }

  const { status, headline, detail } = classify(def.key, goal, projection);
  return {
    metricKey: goal.metricKey,
    label: def.label,
    unit: def.unit,
    precision: def.precision,
    target: goal.targetValue,
    targetDate: goal.targetDate,
    current,
    recent7dMean,
    weekOverWeekPercent: wow,
    status,
    projection,
    headline,
    detail,
  };
}

function classify(
  key: MetricKey,
  goal: GoalInput,
  p: TargetProjection,
): { status: GoalStatus; headline: string; detail: string } {
  const def = METRICS[key];
  const unit = def.unit;
  const dir = def.direction;

  // "Achieved" tolerance: within 1% of target (or 0.3 absolute for small units).
  const tol = Math.max(Math.abs(goal.targetValue) * 0.01, 0.3);
  const gapNow = p.current - goal.targetValue;
  const achieved =
    dir === "higher_better"
      ? p.current >= goal.targetValue - tol
      : dir === "lower_better"
        ? p.current <= goal.targetValue + tol
        : Math.abs(gapNow) <= tol;

  if (achieved) {
    return {
      status: "achieved",
      headline: `On target — holding at ${r(p.current, def.precision)} ${unit}`,
      detail: "Keep doing what you're doing; you're at or past the target.",
    };
  }

  // Dated goal: compare required pace to current pace. "Reaching" a target is
  // judged by the direction implied by (target − current), not the metric's
  // nominal direction — for weight, a trajectory that crosses/overshoots a
  // lower target has still hit it.
  if (p.targetDate && p.requiredRatePerDay !== undefined) {
    const projected = p.projectedOnDate ?? NaN;
    const req = p.requiredRatePerDay;
    const cur = p.currentRatePerDay;
    const needToRise = goal.targetValue > p.current;
    const rp = ratePrecision(def.precision);

    const willHit = needToRise ? projected >= goal.targetValue - tol : projected <= goal.targetValue + tol;

    if (willHit) {
      return {
        status: "on_track",
        headline: `On track for ${r(goal.targetValue, def.precision)} ${unit} by ${p.targetDate}`,
        detail: `At the current pace (${signed(cur, rp)} ${unit}/day) you'd reach about ${r(
          projected,
          def.precision,
        )} ${unit} by then.`,
      };
    }

    const perWeek = req * 7;
    // How far off the projection lands, in the direction that matters.
    const shortfall = Math.abs(projected - goal.targetValue);
    const status: GoalStatus = Math.abs(req - cur) > Math.abs(cur) * 2 + 1e-6 ? "off_track" : "at_risk";
    return {
      status,
      headline: `Shift to ${signed(perWeek, ratePrecision(def.precision - 1))} ${unit}/week (${signed(
        req,
        rp,
      )} ${unit}/day)`,
      detail: `Current pace projects to ${r(projected, def.precision)} ${unit} — about ${r(
        shortfall,
        def.precision,
      )} ${unit} off target. You're trending ${signed(cur, rp)} ${unit}/day now; you need ${signed(
        req,
        rp,
      )} ${unit}/day to land on ${r(goal.targetValue, def.precision)} by ${p.targetDate}.`,
    };
  }

  // Undated goal: use ETA / direction.
  const movingRightWay = p.onTrack;
  if (movingRightWay && p.etaDays !== undefined) {
    return {
      status: "on_track",
      headline: `Trending toward target — ~${p.etaDays} days at current pace`,
      detail: `Now ${r(p.current, def.precision)} ${unit}, target ${r(goal.targetValue, def.precision)} ${unit}.`,
    };
  }

  const gapText = `${r(Math.abs(gapNow), def.precision)} ${unit} ${
    dir === "lower_better" ? "above" : "below"
  } target`;
  return {
    status: movingRightWay ? "at_risk" : "off_track",
    headline: movingRightWay ? "Moving the right way, slowly" : `Off target — ${gapText}`,
    detail:
      dir === "higher_better"
        ? `Raise your daily ${def.label.toLowerCase()} to close the gap of ${gapText}.`
        : dir === "lower_better"
          ? `Bring your ${def.label.toLowerCase()} down to close the gap of ${gapText}.`
          : `Steer ${def.label.toLowerCase()} toward ${r(goal.targetValue, def.precision)} ${unit}.`,
  };
}

function signed(v: number, p = 1): string {
  if (!Number.isFinite(v)) return "—";
  const s = v.toLocaleString(undefined, { maximumFractionDigits: Math.max(0, p) });
  return v > 0 ? `+${s}` : s;
}

/**
 * Daily rates are often much smaller than the metric's display precision (e.g.
 * −0.05 kg/day when weight shows 1 dp). Give rates a couple of extra decimals so
 * they don't collapse to "-0".
 */
function ratePrecision(base: number): number {
  return Math.max(base + 1, 2);
}
