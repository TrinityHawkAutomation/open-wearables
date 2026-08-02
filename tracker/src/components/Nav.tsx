"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/", label: "Dashboard" },
  { href: "/trends", label: "Trends" },
  { href: "/forecasts", label: "Forecasts" },
  { href: "/goals", label: "Goals" },
  { href: "/coaching", label: "Coaching" },
];

export function Nav() {
  const pathname = usePathname();
  if (pathname === "/login") return null;

  return (
    <header className="sticky top-0 z-10 -mx-4 mb-6 border-b border-border bg-background/85 px-4 py-3 backdrop-blur">
      <div className="flex items-center justify-between gap-4">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          <span className="text-accent">◐</span>
          <span>Health Tracker</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-1 text-sm">
          {LINKS.map((l) => {
            const active = l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`rounded-md px-3 py-1.5 transition-colors ${
                  active ? "bg-surface-2 text-text" : "text-text-muted hover:bg-surface hover:text-text"
                }`}
              >
                {l.label}
              </Link>
            );
          })}
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="ml-1 rounded-md px-3 py-1.5 text-text-muted transition-colors hover:bg-surface hover:text-text"
            >
              Sign out
            </button>
          </form>
        </nav>
      </div>
    </header>
  );
}
