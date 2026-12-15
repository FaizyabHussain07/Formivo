import "server-only";

import { createRealtime, rawSql } from "@neon/realtime/server";

import { withTenant } from "@/lib/db/tenant";
import { getServerEnv } from "@/lib/env/server";

/**
 * Live activity feed for one workspace.
 *
 * The query is built here, on the server, from the workspace id in the session.
 * `seal()` signs it with `NEON_REALTIME_SECRET`, so the browser receives a token
 * that it can subscribe to but cannot read or change. A different workspace id
 * means a different sealed query, and the browser cannot ask for one.
 */

export type LiveActivityRow = {
  id: string;
  body: string;
  created_at: Date | string;
};

let realtime: ReturnType<typeof createRealtime> | undefined;

function databaseName(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return new URL(url).pathname.replace(/^\//, "") || "neondb";
}

function getRealtime() {
  const secret = getServerEnv().NEON_REALTIME_SECRET;
  if (!secret) throw new Error("NEON_REALTIME_SECRET is not set.");
  return (realtime ??= createRealtime({ secret, db: databaseName() }));
}

function activityQuery(workspaceId: string) {
  return rawSql<LiveActivityRow>(
    `SELECT id, body, created_at
       FROM public.live_activity
      WHERE workspace_id = $1::uuid
      ORDER BY created_at DESC, id DESC
      LIMIT 20`,
    [workspaceId],
  );
}

export function sealActivity(workspaceId: string) {
  return getRealtime().seal({ query: activityQuery(workspaceId) });
}

/** The first rows, so the page renders without a loading flash. */
export async function loadActivity(
  userId: string,
  workspaceId: string,
): Promise<{ rows: LiveActivityRow[] }> {
  const rows = await withTenant(userId, async (client) => {
    const result = await client.query<LiveActivityRow>(
      `SELECT id, body, created_at
         FROM public.live_activity
        WHERE workspace_id = $1
        ORDER BY created_at DESC, id DESC
        LIMIT 20`,
      [workspaceId],
    );
    return result.rows;
  });
  return { rows };
}

export async function addActivity(
  userId: string,
  workspaceId: string,
  body: string,
): Promise<void> {
  await withTenant(userId, async (client) => {
    await client.query("insert into public.live_activity (workspace_id, body) values ($1, $2)", [
      workspaceId,
      body,
    ]);
  });
}
