import { NextResponse } from "next/server";
import { z } from "zod";

import { deleteCalorieEntry, listCalorieEntries, upsertCalorieEntry } from "@/lib/db/repo";
import { config } from "@/lib/config";

const NO_DB = { error: "Database not configured in this deployment; entries can't be saved." };

const upsertSchema = z.object({
  day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  calories: z.number().finite().min(0).max(20000),
  proteinG: z.number().finite().min(0).max(2000).nullish(),
  carbsG: z.number().finite().min(0).max(2000).nullish(),
  fatG: z.number().finite().min(0).max(2000).nullish(),
  note: z.string().max(500).nullish(),
});

export async function GET(req: Request) {
  const url = new URL(req.url);
  const end = url.searchParams.get("end") ?? new Date().toISOString().slice(0, 10);
  const start =
    url.searchParams.get("start") ??
    new Date(Date.now() - 30 * 86_400_000).toISOString().slice(0, 10);
  return NextResponse.json({ entries: await listCalorieEntries(start, end) });
}

export async function POST(req: Request) {
  if (!config.db.configured()) return NextResponse.json(NO_DB, { status: 503 });
  const parsed = upsertSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues }, { status: 400 });
  }
  const entry = await upsertCalorieEntry(parsed.data);
  return NextResponse.json({ entry });
}

export async function DELETE(req: Request) {
  if (!config.db.configured()) return NextResponse.json(NO_DB, { status: 503 });
  const day = new URL(req.url).searchParams.get("day");
  if (!day) return NextResponse.json({ error: "day required" }, { status: 400 });
  await deleteCalorieEntry(day);
  return NextResponse.json({ ok: true });
}
