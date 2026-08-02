import { NextResponse } from "next/server";

import { loadDailySeries } from "@/lib/data";
import { listGoals } from "@/lib/db/repo";
import { assessGoal, type GoalInsight } from "@/lib/analytics/insights";
import { generateCoaching } from "@/lib/coaching";

export const maxDuration = 60;

export async function POST() {
  const [{ series }, goals] = await Promise.all([loadDailySeries(90), listGoals()]);

  const insights = goals
    .map((g) => assessGoal({ metricKey: g.metricKey, targetValue: g.targetValue, targetDate: g.targetDate }, series))
    .filter((i): i is GoalInsight => i !== null)
    // Most-off-track first so the model leads with what matters.
    .sort((a, b) => statusRank(b.status) - statusRank(a.status));

  const coaching = await generateCoaching(insights);
  return NextResponse.json({ coaching, insights });
}

function statusRank(s: GoalInsight["status"]): number {
  return { off_track: 4, at_risk: 3, insufficient_data: 1, on_track: 2, achieved: 0 }[s];
}
