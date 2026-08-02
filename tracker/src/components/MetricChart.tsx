"use client";

import {
  Area,
  ComposedChart,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

export interface ChartSeries {
  date: string;
  actual?: number | null;
  average?: number | null;
  forecast?: number | null;
}

export function MetricChart({
  data,
  color = "#4cc9f0",
  unit = "",
  target,
  height = 220,
  precision = 0,
}: {
  data: ChartSeries[];
  color?: string;
  unit?: string;
  target?: number;
  height?: number;
  precision?: number;
}) {
  const fmt = (v: number) =>
    v?.toLocaleString(undefined, { maximumFractionDigits: precision }) ?? "";

  return (
    <ResponsiveContainer width="100%" height={height}>
      <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
        <defs>
          <linearGradient id={`grad-${color}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity={0.28} />
            <stop offset="100%" stopColor={color} stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="date"
          tick={{ fill: "#8b9bab", fontSize: 11 }}
          tickFormatter={(d: string) =>
            new Date(d + "T00:00:00Z").toLocaleDateString(undefined, {
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })
          }
          minTickGap={28}
          axisLine={{ stroke: "#24313f" }}
          tickLine={false}
        />
        <YAxis
          tick={{ fill: "#8b9bab", fontSize: 11 }}
          width={44}
          axisLine={false}
          tickLine={false}
          domain={["auto", "auto"]}
          tickFormatter={fmt}
        />
        <Tooltip
          contentStyle={{
            background: "#131a22",
            border: "1px solid #24313f",
            borderRadius: 8,
            fontSize: 12,
          }}
          labelStyle={{ color: "#8b9bab" }}
          labelFormatter={(d: string) =>
            new Date(d + "T00:00:00Z").toLocaleDateString(undefined, {
              weekday: "short",
              day: "numeric",
              month: "short",
              timeZone: "UTC",
            })
          }
          formatter={(v: number, name: string) => [`${fmt(v)} ${unit}`.trim(), name]}
        />
        {target !== undefined && (
          <ReferenceLine
            y={target}
            stroke="#fbbf24"
            strokeDasharray="4 4"
            label={{ value: "target", fill: "#fbbf24", fontSize: 10, position: "right" }}
          />
        )}
        <Area
          type="monotone"
          dataKey="actual"
          name="Actual"
          stroke={color}
          strokeWidth={2}
          fill={`url(#grad-${color})`}
          connectNulls
          dot={false}
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="average"
          name="7-day avg"
          stroke="#e6edf3"
          strokeWidth={1.5}
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
        <Line
          type="monotone"
          dataKey="forecast"
          name="Forecast"
          stroke={color}
          strokeWidth={2}
          strokeDasharray="5 4"
          dot={false}
          connectNulls
          isAnimationActive={false}
        />
      </ComposedChart>
    </ResponsiveContainer>
  );
}
