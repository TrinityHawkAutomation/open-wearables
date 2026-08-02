import { pgSchema, text, timestamp, doublePrecision, date, uuid } from "drizzle-orm/pg-core";

// Everything this app owns lives in a dedicated schema so it never collides
// with the Open Wearables platform tables (they can share one Postgres). The
// name is fixed: drizzle-kit bakes it into the generated migration SQL, so it
// cannot be varied at runtime without regenerating migrations.
export const TRACKER_SCHEMA = "tracker";
export const tracker = pgSchema(TRACKER_SCHEMA);

/**
 * A goal/target for one metric. `targetDate` is optional — for "reach X by a
 * date" goals (weight) it's set; for standing daily goals (steps) it's null.
 */
export const goals = tracker.table("goals", {
  id: uuid("id").primaryKey().defaultRandom(),
  metricKey: text("metric_key").notNull().unique(),
  targetValue: doublePrecision("target_value").notNull(),
  targetDate: date("target_date"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Manually logged nutrition for a day. Apple Health / MyFitnessPal calories-in
 * are not synced by the platform, so the user enters them here.
 */
export const calorieEntries = tracker.table("calorie_entries", {
  id: uuid("id").primaryKey().defaultRandom(),
  day: date("day").notNull().unique(),
  calories: doublePrecision("calories").notNull(),
  proteinG: doublePrecision("protein_g"),
  carbsG: doublePrecision("carbs_g"),
  fatG: doublePrecision("fat_g"),
  note: text("note"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Goal = typeof goals.$inferSelect;
export type NewGoal = typeof goals.$inferInsert;
export type CalorieEntry = typeof calorieEntries.$inferSelect;
export type NewCalorieEntry = typeof calorieEntries.$inferInsert;
