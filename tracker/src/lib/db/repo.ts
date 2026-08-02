import "server-only";

import { asc, eq, gte, lte, and } from "drizzle-orm";

import { getDb } from "./index";
import { calorieEntries, goals, type CalorieEntry, type Goal } from "./schema";
import type { DailyPoint } from "@/lib/analytics/metrics";

export async function listGoals(): Promise<Goal[]> {
  return getDb().select().from(goals).orderBy(asc(goals.metricKey));
}

export async function getGoalMap(): Promise<Record<string, Goal>> {
  const rows = await listGoals();
  return Object.fromEntries(rows.map((g) => [g.metricKey, g]));
}

export async function upsertGoal(input: {
  metricKey: string;
  targetValue: number;
  targetDate?: string | null;
  note?: string | null;
}): Promise<Goal> {
  const [row] = await getDb()
    .insert(goals)
    .values({
      metricKey: input.metricKey,
      targetValue: input.targetValue,
      targetDate: input.targetDate ?? null,
      note: input.note ?? null,
    })
    .onConflictDoUpdate({
      target: goals.metricKey,
      set: {
        targetValue: input.targetValue,
        targetDate: input.targetDate ?? null,
        note: input.note ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function deleteGoal(metricKey: string): Promise<void> {
  await getDb().delete(goals).where(eq(goals.metricKey, metricKey));
}

export async function upsertCalorieEntry(input: {
  day: string;
  calories: number;
  proteinG?: number | null;
  carbsG?: number | null;
  fatG?: number | null;
  note?: string | null;
}): Promise<CalorieEntry> {
  const [row] = await getDb()
    .insert(calorieEntries)
    .values({
      day: input.day,
      calories: input.calories,
      proteinG: input.proteinG ?? null,
      carbsG: input.carbsG ?? null,
      fatG: input.fatG ?? null,
      note: input.note ?? null,
    })
    .onConflictDoUpdate({
      target: calorieEntries.day,
      set: {
        calories: input.calories,
        proteinG: input.proteinG ?? null,
        carbsG: input.carbsG ?? null,
        fatG: input.fatG ?? null,
        note: input.note ?? null,
        updatedAt: new Date(),
      },
    })
    .returning();
  return row;
}

export async function deleteCalorieEntry(day: string): Promise<void> {
  await getDb().delete(calorieEntries).where(eq(calorieEntries.day, day));
}

export async function listCalorieEntries(start: string, end: string): Promise<CalorieEntry[]> {
  return getDb()
    .select()
    .from(calorieEntries)
    .where(and(gte(calorieEntries.day, start), lte(calorieEntries.day, end)))
    .orderBy(asc(calorieEntries.day));
}

/** Calories-in as a DailyPoint series for the analytics layer. */
export async function calorieDailyPoints(start: string, end: string): Promise<DailyPoint[]> {
  const rows = await listCalorieEntries(start, end);
  return rows.map((r) => ({ date: r.day, value: r.calories }));
}
