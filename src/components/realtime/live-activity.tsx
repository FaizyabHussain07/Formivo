"use client";

import { createRealtimeClient, type SealedLiveQuery } from "@neon/realtime/client";
// @neon/realtime-react ships no "use client" directive: import it only from client modules.
import { RealtimeProvider, useLiveQuery } from "@neon/realtime-react";
import { useCallback, useState, useTransition, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { LiveActivityRow } from "@/lib/realtime/activity";

/** One client per page. It connects on the first subscribe and closes after the last. */
export function RealtimeRoot({ url, children }: { url: string; children: ReactNode }) {
  const [client] = useState(() => createRealtimeClient({ url }));
  return <RealtimeProvider client={client}>{children}</RealtimeProvider>;
}

function formatTime(value: Date | string): string {
  const date = value instanceof Date ? value : new Date(value);
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function LiveActivity({
  initialRows,
  sealedQuery,
  add,
}: {
  initialRows: LiveActivityRow[];
  sealedQuery: SealedLiveQuery<LiveActivityRow>;
  add: (formData: FormData) => Promise<void>;
}) {
  // Keep the first sealed query: a server re-render sends a new object for the same
  // query, and useLiveQuery would restart on it. Renewals go through refreshQuery.
  const [query] = useState(sealedQuery);
  const refreshQuery = useCallback(async () => {
    const response = await fetch("/api/live/activity", { method: "POST", cache: "no-store" });
    if (!response.ok) throw new Error(`Could not renew the live query (${response.status}).`);
    return (await response.json()) as SealedLiveQuery<LiveActivityRow>;
  }, []);

  const { data, status, error } = useLiveQuery(query, { initialData: initialRows, refreshQuery });
  const [pending, startTransition] = useTransition();

  const rows = data ?? initialRows;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center gap-2 text-xs text-foreground-muted">
        <span
          className={`size-2 rounded-full ${
            status === "live" ? "bg-success" : status === "error" ? "bg-error" : "bg-border-strong"
          }`}
          aria-hidden
        />
        <span>
          {status === "live"
            ? "Live. New rows appear here without a refresh."
            : status === "error"
              ? "Live updates stopped. Reload the page to reconnect."
              : "Connecting to live updates…"}
        </span>
      </div>

      {status === "error" ? (
        <p role="alert" className="text-sm text-error">
          {error?.message ?? "The live connection failed."}
        </p>
      ) : null}

      <form
        action={(formData) => {
          const body = String(formData.get("body") ?? "").trim();
          if (!body) return;
          startTransition(async () => {
            await add(formData);
          });
        }}
        className="flex gap-2"
      >
        <Input name="body" placeholder="Add an activity note" maxLength={280} required />
        <Button type="submit" loading={pending} loadingText="Saving…">
          Add note
        </Button>
      </form>

      {rows.length === 0 ? (
        <p className="text-sm text-foreground-muted">No activity yet. Add the first note.</p>
      ) : (
        <ul className="flex flex-col divide-y divide-border rounded-lg border border-border">
          {rows.map((row) => (
            <li key={row.id} className="flex items-baseline justify-between gap-4 px-4 py-3">
              <span className="text-sm text-foreground">{row.body}</span>
              <span className="shrink-0 font-mono text-xs text-foreground-muted">
                {formatTime(row.created_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
