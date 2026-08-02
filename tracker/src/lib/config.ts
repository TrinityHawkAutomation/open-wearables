import "server-only";

/**
 * Central, server-only access to configuration. Importing this from a client
 * component will fail the build (the "server-only" guard), which keeps the API
 * key and Anthropic key out of the browser bundle.
 */

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`Missing required environment variable: ${name}`);
  }
  return value;
}

function optional(name: string, fallback: string): string {
  return process.env[name] || fallback;
}

export const config = {
  ow: {
    apiUrl: optional("OPEN_WEARABLES_API_URL", "http://localhost:8000").replace(/\/$/, ""),
    apiKey: () => required("OPEN_WEARABLES_API_KEY"),
    userId: () => required("OPEN_WEARABLES_USER_ID"),
  },
  db: {
    url: () => required("DATABASE_URL"),
    // When unset, goals & calorie logging are disabled but the read-only
    // analytics (summaries, trends, forecasts) still work.
    configured: () => Boolean(process.env.DATABASE_URL),
  },
  coaching: {
    apiKey: () => process.env.ANTHROPIC_API_KEY || "",
    model: optional("COACHING_MODEL", "claude-sonnet-5"),
    enabled: () => Boolean(process.env.ANTHROPIC_API_KEY),
  },
  auth: {
    password: () => process.env.APP_PASSWORD || "",
    sessionSecret: optional("SESSION_SECRET", "insecure-dev-secret-change-me"),
    enabled: () => Boolean(process.env.APP_PASSWORD),
  },
  timezone: optional("APP_TIMEZONE", "UTC"),
} as const;
