import "server-only";

import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

import { config } from "@/lib/config";
import * as schema from "./schema";

/**
 * Lazily-initialised Drizzle client. The pool is only created on first use, not
 * at import time — otherwise `next build`'s page-data collection would try to
 * read DATABASE_URL and fail before any request is served. Reused across hot
 * reloads / invocations.
 */
const globalForDb = globalThis as unknown as {
  __trackerPool?: Pool;
  __trackerDb?: NodePgDatabase<typeof schema>;
};

export function getDb(): NodePgDatabase<typeof schema> {
  if (globalForDb.__trackerDb) return globalForDb.__trackerDb;

  const pool =
    globalForDb.__trackerPool ??
    new Pool({
      connectionString: config.db.url(),
      max: 5,
      // Railway's private-network Postgres needs no TLS (default off). Set
      // DATABASE_SSL=true for managed instances that require it (e.g. Neon).
      ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
    });

  const database = drizzle(pool, { schema });
  if (process.env.NODE_ENV !== "production") {
    globalForDb.__trackerPool = pool;
    globalForDb.__trackerDb = database;
  }
  return database;
}

export { schema };
