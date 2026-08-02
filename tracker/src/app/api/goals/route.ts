import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteGoal, listGoals, upsertGoal } from "@/lib/db/repo";
import { METRICS, type MetricKey } from "@/lib/analytics/metrics";
import { config } from "@/lib/config";

const NO_DB = { error: "Database not configured in this deployment; goals can't be saved." };

const upsertSchema = z.object({
  metricKey: z.string().refine((k): k is MetricKey => k in METRICS, "Unknown metric"),
  targetValue: z.number().finite(),
  targetDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullish(),
  note: z.string().max(500).nullish(),
});

export async function GET() {
  return NextResponse.json({ goals: await listGoals() });
}

export async function POST(req: Request) {
  if (!config.db.configured()) return NextResponse.json(NO_DB, { status: 503 });
  const parsed = upsertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  const goal = await upsertGoal(parsed.data);
  return NextResponse.json({ goal });
}

export async function DELETE(req: Request) {
  if (!config.db.configured()) return NextResponse.json(NO_DB, { status: 503 });
  const url = new URL(req.url);
  const metricKey = url.searchParams.get("metricKey");
  if (!metricKey) return NextResponse.json({ error: "metricKey required" }, { status: 400 });
  await deleteGoal(metricKey);
  return NextResponse.json({ ok: true });
}
