/**
 * Minimal single-user auth for a self-hosted personal app. When APP_PASSWORD is
 * unset the gate is disabled (local dev). When set, a correct password mints an
 * HMAC-signed session cookie. Uses Web Crypto so it runs in both the Edge
 * middleware and Node route handlers.
 */

export const SESSION_COOKIE = "ht_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

function secret(): string {
  return process.env.SESSION_SECRET || "insecure-dev-secret-change-me";
}

export function authEnabled(): boolean {
  return Boolean(process.env.APP_PASSWORD);
}

function toBase64Url(bytes: ArrayBuffer | Uint8Array): string {
  const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  let str = "";
  for (const b of arr) str += String.fromCharCode(b);
  return btoa(str).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

async function hmac(message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret()),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message));
  return toBase64Url(sig);
}

/** Create a signed session token valid for SESSION_TTL_SECONDS. */
export async function createSessionToken(): Promise<string> {
  const expires = Math.floor(Date.now() / 1000) + SESSION_TTL_SECONDS;
  const payload = `v1.${expires}`;
  const sig = await hmac(payload);
  return `${payload}.${sig}`;
}

export async function verifySessionToken(token: string | undefined): Promise<boolean> {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3) return false;
  const [version, expiresStr, sig] = parts;
  const payload = `${version}.${expiresStr}`;
  const expected = await hmac(payload);
  if (sig !== expected) return false;
  const expires = Number(expiresStr);
  if (!Number.isFinite(expires) || expires < Math.floor(Date.now() / 1000)) return false;
  return true;
}

/** Constant-time-ish password comparison. */
export function passwordMatches(input: string): boolean {
  const expected = process.env.APP_PASSWORD || "";
  if (expected.length !== input.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ input.charCodeAt(i);
  return diff === 0;
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  path: "/",
  maxAge: SESSION_TTL_SECONDS,
  secure: process.env.NODE_ENV === "production",
};
