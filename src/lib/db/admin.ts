import "server-only";

import { Client } from "pg";

import { DATABASE_CONNECTION_ERROR } from "./pool";

/**
 * Owner connection for the internal admin dashboard only.
 *
 * This bypasses Row Level Security, so every caller must be behind the admin
 * session check. It is never imported by tenant code and never by the browser.
 * The URL is the DIRECT endpoint: admin reads are few and not latency critical.
 *
 * Each query opens and closes its own connection, because Cloudflare Workers
 * cannot reuse a pooled socket across requests.
 */
export function isAdminDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function adminQuery<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("The admin database is not configured.");

  const client = new Client({
    connectionString,
    connectionTimeoutMillis: 10_000,
    query_timeout: 15_000,
    statement_timeout: 15_000,
    application_name: "formivo-admin",
  });
  client.on("error", (error) => {
    console.error("[formivo] admin database client error", error.message);
  });
  try {
    await client.connect();
  } catch (error) {
    console.error(
      "[formivo] admin database connect failed",
      error instanceof Error ? error.message : error,
    );
    await client.end().catch(() => undefined);
    throw new Error(DATABASE_CONNECTION_ERROR, { cause: error });
  }
  try {
    const result = await client.query<T>(sql, params as never[]);
    return result.rows;
  } finally {
    await client.end().catch(() => undefined);
  }
}

export async function adminOne<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await adminQuery<T>(sql, params);
  return rows[0] ?? null;
}
