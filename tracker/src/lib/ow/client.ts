import "server-only";

import { config } from "@/lib/config";
import type {
  ActivitySummary,
  BodySummary,
  PaginatedResponse,
  RecoverySummary,
  SleepSummary,
  TimeSeriesSample,
} from "./types";

const API_KEY_HEADER = "X-Open-Wearables-API-Key";

export class OpenWearablesError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly detail?: unknown,
  ) {
    super(message);
    this.name = "OpenWearablesError";
  }
}

interface RequestOptions {
  method?: string;
  query?: Record<string, string | number | undefined | (string | number)[]>;
  body?: unknown;
  /** Cache TTL in seconds for GET requests (Next fetch cache). 0 = no cache. */
  revalidate?: number;
}

function buildUrl(path: string, query?: RequestOptions["query"]): string {
  const url = new URL(config.ow.apiUrl + path);
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value === undefined) continue;
      if (Array.isArray(value)) {
        for (const v of value) url.searchParams.append(key, String(v));
      } else {
        url.searchParams.set(key, String(value));
      }
    }
  }
  return url.toString();
}

async function request<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = "GET", query, body, revalidate = 60 } = options;
  const url = buildUrl(path, query);

  const res = await fetch(url, {
    method,
    headers: {
      [API_KEY_HEADER]: config.ow.apiKey(),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    next: revalidate > 0 ? { revalidate } : undefined,
    cache: revalidate > 0 ? undefined : "no-store",
  });

  if (!res.ok) {
    let detail: unknown;
    try {
      detail = await res.json();
    } catch {
      detail = await res.text().catch(() => undefined);
    }
    throw new OpenWearablesError(
      `Open Wearables API ${method} ${path} failed (${res.status})`,
      res.status,
      detail,
    );
  }

  return (await res.json()) as T;
}

/**
 * Follow cursor pagination until exhausted (or a page cap is hit) and return
 * the flattened list. Daily summaries over a few months stay well within a few
 * hundred rows, so a modest cap protects against runaway loops.
 */
async function paginate<T>(
  path: string,
  query: RequestOptions["query"],
  { maxPages = 25, revalidate = 60 }: { maxPages?: number; revalidate?: number } = {},
): Promise<T[]> {
  const items: T[] = [];
  let cursor: string | undefined;
  for (let page = 0; page < maxPages; page++) {
    const res = await request<PaginatedResponse<T>>(path, {
      query: { ...query, cursor },
      revalidate,
    });
    items.push(...res.data);
    if (!res.pagination?.has_more || !res.pagination?.next_cursor) break;
    cursor = res.pagination.next_cursor;
  }
  return items;
}

function isoDate(d: Date): string {
  return d.toISOString();
}

export const owClient = {
  async activitySummaries(start: Date, end: Date, userId = config.ow.userId()): Promise<ActivitySummary[]> {
    return paginate<ActivitySummary>(`/api/v1/users/${userId}/summaries/activity`, {
      start_date: isoDate(start),
      end_date: isoDate(end),
      limit: 400,
      sort_order: "asc",
    });
  },

  async sleepSummaries(start: Date, end: Date, userId = config.ow.userId()): Promise<SleepSummary[]> {
    return paginate<SleepSummary>(`/api/v1/users/${userId}/summaries/sleep`, {
      start_date: isoDate(start),
      end_date: isoDate(end),
      limit: 100,
    });
  },

  async recoverySummaries(start: Date, end: Date, userId = config.ow.userId()): Promise<RecoverySummary[]> {
    return paginate<RecoverySummary>(`/api/v1/users/${userId}/summaries/recovery`, {
      start_date: isoDate(start),
      end_date: isoDate(end),
      limit: 100,
    });
  },

  async bodySummary(userId = config.ow.userId()): Promise<BodySummary | null> {
    return request<BodySummary | null>(`/api/v1/users/${userId}/summaries/body`, { revalidate: 60 });
  },

  async timeseries(
    types: string[],
    start: Date,
    end: Date,
    resolution: "raw" | "1min" | "5min" | "15min" | "1hour" = "1hour",
    userId = config.ow.userId(),
  ): Promise<TimeSeriesSample[]> {
    return paginate<TimeSeriesSample>(`/api/v1/users/${userId}/timeseries`, {
      start_time: isoDate(start),
      end_time: isoDate(end),
      types,
      resolution,
      limit: 100,
    });
  },

  /** Lightweight connectivity/credentials check used by the health route. */
  async ping(userId = config.ow.userId()): Promise<boolean> {
    const now = new Date();
    const start = new Date(now.getTime() - 24 * 3600 * 1000);
    await request<PaginatedResponse<ActivitySummary>>(`/api/v1/users/${userId}/summaries/activity`, {
      query: { start_date: isoDate(start), end_date: isoDate(now), limit: 1 },
      revalidate: 0,
    });
    return true;
  },
};
