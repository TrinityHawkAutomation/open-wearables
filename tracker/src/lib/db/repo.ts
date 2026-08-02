import "server-only";

import { asc, eq, gte, lte, and } from "drizzle-orm";

import { getDb } from "./index";
import { calorieEntries, goals, type CalorieEntry, type Goal } from "./schema";
import { config } from "@/lib/config";
import type { DailyPoint } from "@/lib/analytics/metrics";

/** Thrown by write operations when no database is configured. */
export class DbNotConfiguredError extends Error {
  constructor() {
    super("Database not configured (DATABASE_URL is unset); persistence is disabled.");
    this.name = "DbNotConfiguredError";
  }
}

function requireDb() {
  if (!config.db.configured()) throw new DbNotConfiguredError();
}

export async function listGoals(): Promise<Goal[]> {
  if (!config.db.configured()) return [];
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
  requireDb();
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
  requireDb();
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
  requireDb();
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
  requireDb();
  await getDb().delete(calorieEntries).where(eq(calorieEntries.day, day));
}

export async function listCalorieEntries(start: string, end: string): Promise<CalorieEntry[]> {
  if (!config.db.configured()) return [];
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
