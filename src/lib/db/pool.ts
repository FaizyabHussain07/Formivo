import "server-only";

import { Client } from "pg";

/**
 * Database connections.
 *
 * Cloudflare Workers cannot keep a pooled socket open across requests: a
 * connection reused by another request fails. So every unit of work opens one
 * short-lived connection, runs, and closes it. The connection string is the
 * Neon pooled endpoint (PgBouncer, transaction mode), so connecting is cheap.
 * Never run DDL through it: migrations use the direct endpoint from
 * `db/migrate.mjs`.
 *
 * The app role is `formivo_app`: no ownership, no BYPASSRLS. Every tenant query
 * must run inside `withTenant`, which sets the request user for the transaction.
 */
function databaseUrl(): string {
  const connectionString = process.env.DATABASE_URL_POOLED;
  if (!connectionString) {
    throw new Error("DATABASE_URL_POOLED is not set. The database is not configured.");
  }
  return connectionString;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL_POOLED);
}

/** Opens one connection for the caller. The caller must close it with `end()`. */
export async function connectDatabase(): Promise<Client> {
  const client = new Client({
    connectionString: databaseUrl(),
    connectionTimeoutMillis: 10_000,
    application_name: "formivo",
  });
  client.on("error", (error) => {
    console.error("[formivo] database client error", error.message);
  });
  await client.connect();
  return client;
}
