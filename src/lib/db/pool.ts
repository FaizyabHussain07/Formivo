import "server-only";

import { Pool } from "pg";

/**
 * One pool for the whole process. The connection string is the POOLED endpoint
 * (PgBouncer, transaction mode). Never run DDL through it: migrations use the
 * direct endpoint from `db/migrate.mjs`.
 *
 * The app role is `formivo_app`: no ownership, no BYPASSRLS. Every tenant query
 * must run inside `withTenant`, which sets the request user for the transaction.
 */
let pool: Pool | undefined;

const GLOBAL_KEY = "__formivo_pool__";

type GlobalWithPool = typeof globalThis & { [GLOBAL_KEY]?: Pool };

export function getPool(): Pool {
  const store = globalThis as GlobalWithPool;
  if (store[GLOBAL_KEY]) return store[GLOBAL_KEY];

  const connectionString = process.env.DATABASE_URL_POOLED;
  if (!connectionString) {
    throw new Error("DATABASE_URL_POOLED is not set. The database is not configured.");
  }

  pool = new Pool({
    connectionString,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 10_000,
    application_name: "formivo",
  });

  // A pool error must not take the process down: the next query reconnects.
  pool.on("error", (error) => {
    console.error("[formivo] idle database client error", error.message);
  });

  store[GLOBAL_KEY] = pool;
  return pool;
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL_POOLED);
}
