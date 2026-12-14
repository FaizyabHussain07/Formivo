import "server-only";

import { Pool } from "pg";

/**
 * Owner connection for the internal admin dashboard only.
 *
 * This bypasses Row Level Security, so every caller must be behind the admin
 * session check. It is never imported by tenant code and never by the browser.
 * The URL is the DIRECT endpoint: admin reads are few and not latency critical.
 */
const GLOBAL_KEY = "__formivo_admin_pool__";
type GlobalWithPool = typeof globalThis & { [GLOBAL_KEY]?: Pool };

export function getAdminPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) return null;

  const store = globalThis as GlobalWithPool;
  if (store[GLOBAL_KEY]) return store[GLOBAL_KEY];

  const pool = new Pool({
    connectionString,
    max: 2,
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    application_name: "formivo-admin",
  });
  pool.on("error", (error) => {
    console.error("[formivo] admin database client error", error.message);
  });
  store[GLOBAL_KEY] = pool;
  return pool;
}

export function isAdminDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export async function adminQuery<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  const pool = getAdminPool();
  if (!pool) throw new Error("The admin database is not configured.");
  const result = await pool.query<T>(sql, params as never[]);
  return result.rows;
}

export async function adminOne<T extends object>(
  sql: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await adminQuery<T>(sql, params);
  return rows[0] ?? null;
}
