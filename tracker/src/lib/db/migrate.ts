/**
 * Standalone migration runner: `pnpm db:migrate`.
 * Ensures the tracker schema exists, then applies generated SQL migrations.
 */
import { drizzle } from "drizzle-orm/node-postgres";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { Pool } from "pg";

async function main() {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is required to run migrations");
  const schemaName = process.env.TRACKER_DB_SCHEMA ?? "tracker";

  const pool = new Pool({
    connectionString: url,
    ssl: process.env.DATABASE_SSL === "true" ? { rejectUnauthorized: false } : false,
  });
  const db = drizzle(pool);

  await db.execute(sql.raw(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`));
  await migrate(db, { migrationsFolder: "./drizzle", migrationsSchema: schemaName });

  await pool.end();
  console.log(`Migrations applied to schema "${schemaName}".`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
