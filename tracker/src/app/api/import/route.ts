import { NextResponse } from "next/server";

import { config } from "@/lib/config";

// Apple Health exports can be large; allow a long-running forward.
export const maxDuration = 60;

/**
 * Accept an Apple Health `export.xml` from the browser and forward it to the
 * Open Wearables direct-import endpoint using the server-side API key. The
 * platform processes it asynchronously via Celery and returns a task id.
 */
export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Expected a file field named 'file'" }, { status: 400 });
  }

  const forward = new FormData();
  forward.append("file", file, file.name || "export.xml");

  const url = `${config.ow.apiUrl}/api/v1/users/${config.ow.userId()}/import/apple/xml/direct`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "X-Open-Wearables-API-Key": config.ow.apiKey() },
    body: forward,
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    return NextResponse.json(
      { error: "Upstream import failed", status: res.status, detail: body },
      { status: 502 },
    );
  }
  return NextResponse.json(body, { status: 202 });
}
