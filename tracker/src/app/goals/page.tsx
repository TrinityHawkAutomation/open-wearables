"use client";

import { useEffect, useState } from "react";

import { METRICS, METRIC_ORDER, type MetricKey } from "@/lib/analytics/metrics";
import { Card } from "@/components/ui";

interface Goal {
  metricKey: string;
  targetValue: number;
  targetDate: string | null;
  note: string | null;
}

interface CalorieEntry {
  day: string;
  calories: number;
  proteinG: number | null;
  carbsG: number | null;
  fatG: number | null;
}

const GOAL_METRICS = METRIC_ORDER.filter((k) => k !== "energy_balance_kcal");

export default function GoalsPage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold">Goals &amp; nutrition</h1>
        <p className="text-sm text-text-muted">
          Set targets to drive forecasts and coaching. Log calories/macros here — Apple Health does not sync
          nutrition through the platform.
        </p>
      </div>
      <GoalsManager />
      <CalorieLogger />
    </div>
  );
}

function GoalsManager() {
  const [goals, setGoals] = useState<Record<string, Goal>>({});
  const [metric, setMetric] = useState<MetricKey>("weight_kg");
  const [value, setValue] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await fetch("/api/goals");
    const json = await res.json();
    setGoals(Object.fromEntries((json.goals as Goal[]).map((g) => [g.metricKey, g])));
  }
  useEffect(() => {
    void refresh();
  }, []);

  const def = METRICS[metric];

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (value === "") return;
    setSaving(true);
    await fetch("/api/goals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        metricKey: metric,
        targetValue: Number(value),
        targetDate: def.supportsTargetDate && date ? date : null,
      }),
    });
    setValue("");
    setDate("");
    setSaving(false);
    await refresh();
  }

  async function remove(metricKey: string) {
    await fetch(`/api/goals?metricKey=${metricKey}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <Card title="Targets" subtitle="One target per metric. Dated targets (weight, RHR, HRV) drive pace maths.">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <label className="text-xs text-text-muted">
          Metric
          <select
            value={metric}
            onChange={(e) => setMetric(e.target.value as MetricKey)}
            className="mt-1 block rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-text"
          >
            {GOAL_METRICS.map((k) => (
              <option key={k} value={k}>
                {METRICS[k].label} ({METRICS[k].unit})
              </option>
            ))}
          </select>
        </label>
        <label className="text-xs text-text-muted">
          Target ({def.unit})
          <input
            type="number"
            step="any"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="mt-1 block w-28 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"
          />
        </label>
        {def.supportsTargetDate && (
          <label className="text-xs text-text-muted">
            By date (optional)
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 block rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"
            />
          </label>
        )}
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save target"}
        </button>
      </form>

      <div className="mt-4 divide-y divide-border">
        {Object.keys(goals).length === 0 && <p className="text-sm text-text-muted">No targets set yet.</p>}
        {GOAL_METRICS.filter((k) => goals[k]).map((k) => {
          const g = goals[k];
          const d = METRICS[k];
          return (
            <div key={k} className="flex items-center justify-between py-2 text-sm">
              <span>
                <span className="font-medium">{d.label}</span>{" "}
                <span className="text-text-muted">
                  → {g.targetValue} {d.unit}
                  {g.targetDate ? ` by ${g.targetDate}` : ""}
                </span>
              </span>
              <button onClick={() => remove(k)} className="text-xs text-bad hover:underline">
                Remove
              </button>
            </div>
          );
        })}
      </div>
    </Card>
  );
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

function CalorieLogger() {
  const [entries, setEntries] = useState<CalorieEntry[]>([]);
  const [day, setDay] = useState(todayISO());
  const [calories, setCalories] = useState("");
  const [protein, setProtein] = useState("");
  const [carbs, setCarbs] = useState("");
  const [fat, setFat] = useState("");
  const [saving, setSaving] = useState(false);

  async function refresh() {
    const res = await fetch("/api/calories");
    const json = await res.json();
    setEntries(json.entries as CalorieEntry[]);
  }
  useEffect(() => {
    void refresh();
  }, []);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (calories === "") return;
    setSaving(true);
    await fetch("/api/calories", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        day,
        calories: Number(calories),
        proteinG: protein ? Number(protein) : null,
        carbsG: carbs ? Number(carbs) : null,
        fatG: fat ? Number(fat) : null,
      }),
    });
    setCalories("");
    setProtein("");
    setCarbs("");
    setFat("");
    setSaving(false);
    await refresh();
  }

  async function remove(d: string) {
    await fetch(`/api/calories?day=${d}`, { method: "DELETE" });
    await refresh();
  }

  return (
    <Card title="Log calories &amp; macros" subtitle="Daily totals (e.g. from MyFitnessPal). One entry per day.">
      <form onSubmit={save} className="flex flex-wrap items-end gap-3">
        <Field label="Day">
          <input
            type="date"
            value={day}
            onChange={(e) => setDay(e.target.value)}
            className="mt-1 block rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"
          />
        </Field>
        <Field label="Calories (kcal)">
          <NumInput value={calories} onChange={setCalories} width="w-28" />
        </Field>
        <Field label="Protein (g)">
          <NumInput value={protein} onChange={setProtein} />
        </Field>
        <Field label="Carbs (g)">
          <NumInput value={carbs} onChange={setCarbs} />
        </Field>
        <Field label="Fat (g)">
          <NumInput value={fat} onChange={setFat} />
        </Field>
        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {saving ? "Saving…" : "Log day"}
        </button>
      </form>

      <div className="mt-4 divide-y divide-border">
        {entries.length === 0 && <p className="text-sm text-text-muted">No entries in the last 30 days.</p>}
        {[...entries].reverse().map((e) => (
          <div key={e.day} className="flex items-center justify-between py-2 text-sm">
            <span>
              <span className="font-medium">{e.day}</span>{" "}
              <span className="text-text-muted">
                {e.calories} kcal
                {e.proteinG != null ? ` · P${e.proteinG}` : ""}
                {e.carbsG != null ? ` · C${e.carbsG}` : ""}
                {e.fatG != null ? ` · F${e.fatG}` : ""}
              </span>
            </span>
            <button onClick={() => remove(e.day)} className="text-xs text-bad hover:underline">
              Remove
            </button>
          </div>
        ))}
      </div>
    </Card>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="text-xs text-text-muted">
      {label}
      {children}
    </label>
  );
}

function NumInput({
  value,
  onChange,
  width = "w-20",
}: {
  value: string;
  onChange: (v: string) => void;
  width?: string;
}) {
  return (
    <input
      type="number"
      step="any"
      min="0"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className={`mt-1 block ${width} rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm`}
    />
  );
}
