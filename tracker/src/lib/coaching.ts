import "server-only";

import Anthropic from "@anthropic-ai/sdk";

import { config } from "@/lib/config";
import type { GoalInsight } from "@/lib/analytics/insights";

export interface CoachingResult {
  source: "claude" | "deterministic";
  narrative: string;
  model?: string;
}

/** Compact, model-friendly view of the deterministic assessment. */
function toFacts(insights: GoalInsight[]) {
  return insights.map((i) => ({
    metric: i.label,
    unit: i.unit,
    target: round(i.target, i.precision),
    target_date: i.targetDate ?? null,
    current: round(i.current, i.precision),
    recent_7d_mean: round(i.recent7dMean, i.precision),
    week_over_week_pct: round(i.weekOverWeekPercent, 1),
    status: i.status,
    current_rate_per_day: round(i.projection?.currentRatePerDay ?? NaN, i.precision + 1),
    required_rate_per_day: round(i.projection?.requiredRatePerDay ?? NaN, i.precision + 1),
    projected_on_target_date: round(i.projection?.projectedOnDate ?? NaN, i.precision),
    computed_headline: i.headline,
  }));
}

function round(v: number, p: number): number | null {
  if (v === null || v === undefined || Number.isNaN(v)) return null;
  const f = Math.pow(10, Math.max(0, p));
  return Math.round(v * f) / f;
}

/** Deterministic fallback: stitch the computed headlines into prose. */
export function deterministicNarrative(insights: GoalInsight[]): string {
  if (insights.length === 0) {
    return "No goals set yet. Add a target on the Goals page and I'll tell you the exact daily pace to hit it.";
  }
  const lines = insights.map((i) => `• ${i.label}: ${i.headline}. ${i.detail}`);
  return `Here's where your goals stand:\n\n${lines.join("\n\n")}`;
}

const SYSTEM_PROMPT = `You are a concise, evidence-based health coach embedded in a personal analytics app.
You are given ONLY pre-computed statistics about the user's goals (current values, trends, and the
daily pace required to hit each target). Your job is to phrase guidance clearly and motivate action.

Hard rules:
- NEVER invent or recompute numbers. Only use the figures provided. If a figure is null, don't cite it.
- Be specific and actionable: name the metric, the gap, and the concrete daily/weekly change needed.
- Prioritise the goals most off-track. Keep it brief: a one-line summary, then one short bullet per goal.
- No medical diagnosis or treatment claims. This is general wellbeing guidance, not medical advice.
- Plain, warm, direct tone. No emojis, no hype. British English.`;

export async function generateCoaching(insights: GoalInsight[]): Promise<CoachingResult> {
  if (!config.coaching.enabled()) {
    return { source: "deterministic", narrative: deterministicNarrative(insights) };
  }

  try {
    const client = new Anthropic({ apiKey: config.coaching.apiKey() });
    const model = config.coaching.model;
    const msg = await client.messages.create({
      model,
      max_tokens: 700,
      system: SYSTEM_PROMPT,
      messages: [
        {
          role: "user",
          content: `Today's goal statistics (JSON):\n\n${JSON.stringify(
            toFacts(insights),
            null,
            2,
          )}\n\nWrite the coaching update.`,
        },
      ],
    });
    const narrative = msg.content
      .filter((b): b is Anthropic.TextBlock => b.type === "text")
      .map((b) => b.text)
      .join("\n")
      .trim();
    return { source: "claude", narrative: narrative || deterministicNarrative(insights), model };
  } catch {
    // Any API failure degrades gracefully to the deterministic write-up.
    return { source: "deterministic", narrative: deterministicNarrative(insights) };
  }
}
