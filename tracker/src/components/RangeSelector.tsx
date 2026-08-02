"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const RANGES = [
  { days: 7, label: "7d" },
  { days: 30, label: "30d" },
  { days: 90, label: "90d" },
  { days: 180, label: "6m" },
];

export function RangeSelector({ current }: { current: number }) {
  const pathname = usePathname();
  const params = useSearchParams();

  return (
    <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-sm">
      {RANGES.map((r) => {
        const next = new URLSearchParams(params);
        next.set("days", String(r.days));
        const active = current === r.days;
        return (
          <Link
            key={r.days}
            href={`${pathname}?${next.toString()}`}
            className={`rounded-md px-3 py-1 transition-colors ${
              active ? "bg-surface-2 text-text" : "text-text-muted hover:text-text"
            }`}
          >
            {r.label}
          </Link>
        );
      })}
    </div>
  );
}
