import { NextResponse } from "next/server";

import {
  SESSION_COOKIE,
  authEnabled,
  createSessionToken,
  passwordMatches,
  sessionCookieOptions,
} from "@/lib/auth";

export async function POST(req: Request) {
  if (!authEnabled()) {
    // Gate disabled: nothing to log in to.
    return NextResponse.json({ ok: true });
  }
  const { password } = (await req.json().catch(() => ({}))) as { password?: string };
  if (!password || !passwordMatches(password)) {
    return NextResponse.json({ error: "Invalid password" }, { status: 401 });
  }
  const token = await createSessionToken();
  const res = NextResponse.json({ ok: true });
  res.cookies.set(SESSION_COOKIE, token, sessionCookieOptions);
  return res;
}
