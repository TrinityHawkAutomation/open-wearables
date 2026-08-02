"use client";

import { useState } from "react";

import { Card, Badge, EmptyState } from "@/components/ui";

interface Insight {
  metricKey: string;
  label: string;
  unit: string;
  precision: number;
  target: number;
  current: number;
  status: string;
  headline: string;
  detail: string;
}

interface CoachingResponse {
  coaching: { source: "claude" | "deterministic"; narrative: string; model?: string };
  insights: Insight[];
}

const STATUS_TONE: Record<string, "good" | "warn" | "bad" | "neutral" | "accent"> = {
  achieved: "good",
  on_track: "good",
  at_risk: "warn",
  off_track: "bad",
  insufficient_data: "neutral",
};

export default function CoachingPage() {
  const [data, setData] = useState<CoachingResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function run() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/coaching", { method: "POST" });
      if (!res.ok) throw new Error(`Request failed (${res.status})`);
      setData((await res.json()) as CoachingResponse);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Failed to generate coaching");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold">Coaching</h1>
          <p className="text-sm text-text-muted">
            Gap-to-target analysis and the exact daily pace to get back on track, written up for you.
          </p>
        </div>
        <button
          onClick={run}
          disabled={loading}
          className="rounded-lg bg-accent px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {loading ? "Analysing…" : data ? "Refresh" : "Generate coaching"}
        </button>
      </div>

      {error && <p className="text-sm text-bad">{error}</p>}

      {!data && !loading && (
        <EmptyState
          title="No coaching yet"
          hint="Set some targets on the Goals page, then generate your update."
        />
      )}

      {data && (
        <>
          <Card
            title="Your update"
            action={
              <Badge tone={data.coaching.source === "claude" ? "accent" : "neutral"}>
                {data.coaching.source === "claude" ? data.coaching.model ?? "claude" : "rule-based"}
              </Badge>
            }
          >
            <div className="whitespace-pre-wrap text-sm leading-relaxed text-text">
              {data.coaching.narrative}
            </div>
          </Card>

          {data.insights.length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {data.insights.map((i) => (
                <div key={i.metricKey} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium">{i.label}</span>
                    <Badge tone={STATUS_TONE[i.status] ?? "neutral"}>{i.status.replace(/_/g, " ")}</Badge>
                  </div>
                  <p className="mt-1 text-sm">{i.headline}</p>
                  <p className="mt-1 text-xs text-text-muted">{i.detail}</p>
                  <p className="mt-2 text-xs text-text-muted">
                    now {fmt(i.current, i.precision)} {i.unit} · target {fmt(i.target, i.precision)} {i.unit}
                  </p>
                </div>
              ))}
            </div>
          )}
          <p className="text-xs text-text-muted">
            General wellbeing guidance from your own data — not medical advice.
          </p>
        </>
      )}
    </div>
  );
}

function fmt(v: number, p: number): string {
  if (v === null || v === undefined || Number.isNaN(v)) return "—";
  return v.toLocaleString(undefined, { maximumFractionDigits: p });
}
