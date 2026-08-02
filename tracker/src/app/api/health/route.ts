import { NextResponse } from "next/server";

import { owClient } from "@/lib/ow/client";

/** Liveness + upstream connectivity probe (used by Railway healthcheck). */
export async function GET() {
  const result: { app: string; openWearables: string; detail?: string } = {
    app: "ok",
    openWearables: "unknown",
  };
  try {
    await owClient.ping();
    result.openWearables = "ok";
  } catch (err) {
    result.openWearables = "error";
    result.detail = err instanceof Error ? err.message : String(err);
  }
  return NextResponse.json(result, { status: result.app === "ok" ? 200 : 503 });
}
