"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type State = { kind: "idle" } | { kind: "busy" } | { kind: "ok"; taskId?: string } | { kind: "err"; msg: string };

export function UploadPanel() {
  const router = useRouter();
  const [state, setState] = useState<State>({ kind: "idle" });

  async function onFile(file: File) {
    setState({ kind: "busy" });
    const body = new FormData();
    body.append("file", file);
    try {
      const res = await fetch("/api/import", { method: "POST", body });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json?.detail?.detail || json?.error || `Upload failed (${res.status})`);
      setState({ kind: "ok", taskId: json.task_id });
      // Give the worker a moment, then refresh server data.
      setTimeout(() => router.refresh(), 3000);
    } catch (e) {
      setState({ kind: "err", msg: e instanceof Error ? e.message : "Upload failed" });
    }
  }

  return (
    <div className="rounded-lg border border-dashed border-border bg-surface-2 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Import Apple Health export</p>
          <p className="mt-0.5 text-xs text-text-muted">
            iOS Health app → your profile → Export All Health Data → unzip → upload <code>export.xml</code>.
          </p>
        </div>
        <label className="cursor-pointer rounded-lg bg-accent px-3 py-2 text-sm font-medium text-background hover:opacity-90">
          {state.kind === "busy" ? "Uploading…" : "Choose file"}
          <input
            type="file"
            accept=".xml,text/xml,application/xml"
            className="hidden"
            disabled={state.kind === "busy"}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void onFile(f);
            }}
          />
        </label>
      </div>
      {state.kind === "ok" && (
        <p className="mt-2 text-xs text-good">
          Queued for processing{state.taskId ? ` (task ${state.taskId.slice(0, 8)}…)` : ""}. Data will
          appear once the worker finishes.
        </p>
      )}
      {state.kind === "err" && <p className="mt-2 text-xs text-bad">{state.msg}</p>}
    </div>
  );
}
