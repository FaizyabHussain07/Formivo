// @vitest-environment node
/**
 * Local schema harness.
 *
 * Boots an embedded Postgres (PGlite), applies every migration in `db/migrations/`
 * with throwaway role passwords, and runs statements as `formivo_app` with a
 * tenant context so the real grants and RLS policies are exercised.
 *
 * Neon itself is not available to tests, so `neon_auth` is stubbed with the two
 * things the migrations touch: the schema name and its `user` table.
 */
import { PGlite } from "@electric-sql/pglite";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

const MIGRATIONS_DIR = path.resolve("db/migrations");
const APP_PASSWORD = "test-app-password";
const WORKER_PASSWORD = "test-worker-password";

const NEON_AUTH_SHIM_SQL = `
create schema if not exists neon_auth;
create table if not exists neon_auth."user" (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique,
  name       text,
  created_at timestamptz not null default now()
);
`;

export function migrationFiles(): string[] {
  return readdirSync(MIGRATIONS_DIR)
    .filter((name) => name.endsWith(".sql"))
    .sort();
}

function migrationSql(file: string): string {
  const raw = readFileSync(path.join(MIGRATIONS_DIR, file), "utf8");
  return (
    raw
      .replaceAll("__APP_PASSWORD__", APP_PASSWORD)
      .replaceAll("__WORKER_PASSWORD__", WORKER_PASSWORD)
      // PGlite has no pg_trgm; the trigram index is a production-only search optimisation.
      .replace(/create extension if not exists pg_trgm;/g, "")
      .replace(/create index submissions_search_trgm_idx[\s\S]*?;\n/, "")
  );
}

export async function createTestDatabase(): Promise<PGlite> {
  const db = new PGlite();
  await db.exec(NEON_AUTH_SHIM_SQL);

  for (const file of migrationFiles()) {
    try {
      await db.exec(migrationSql(file));
    } catch (error) {
      throw new Error(`Migration failed: ${file}\n${(error as Error).message}`, { cause: error });
    }
  }

  return db;
}

/** Creates an auth user exactly as Neon Managed Auth would (id + email only). */
export async function createUser(db: PGlite, email: string): Promise<string> {
  const result = await db.query<{ id: string }>(
    `insert into neon_auth."user" (email) values ($1) returning id`,
    [email],
  );
  const id = result.rows[0]?.id;
  if (!id) throw new Error(`could not create auth user ${email}`);
  return id;
}

/**
 * Runs statements as the unprivileged app role with a tenant context set.
 * The context is transaction-local, so it cannot leak into the next call. A
 * successful call commits, exactly like one request; a failing one rolls back.
 */
export async function asUser<T>(db: PGlite, userId: string, fn: () => Promise<T>): Promise<T> {
  return inTransaction(db, async () => {
    await db.query("set local role formivo_app");
    await db.query("select set_config('app.user_id', $1, true)", [userId]);
    return fn();
  });
}

/** Runs statements as the app role with no tenant context (public paths). */
export async function asAnonymous<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  return inTransaction(db, async () => {
    await db.query("set local role formivo_app");
    await db.query("select set_config('app.user_id', '', true)");
    return fn();
  });
}

async function inTransaction<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  await db.exec("begin");
  try {
    const result = await fn();
    await db.exec("commit");
    return result;
  } catch (error) {
    await db.exec("rollback").catch(() => {});
    throw error;
  }
}

/** Runs statements as the database owner: the trusted server-side path. */
export async function asOwner<T>(db: PGlite, fn: () => Promise<T>): Promise<T> {
  return fn();
}

export async function selectAll<T>(db: PGlite, sql: string, params: unknown[] = []): Promise<T[]> {
  const result = await db.query<T>(sql, params);
  return result.rows;
}

export async function expectErrorCode(
  promise: Promise<unknown> | (() => Promise<unknown>),
  code: string,
): Promise<void> {
  let error: unknown;
  try {
    await (typeof promise === "function" ? promise() : promise);
  } catch (caught) {
    error = caught;
  }
  if (!error) throw new Error(`expected error containing "${code}", but nothing failed`);
  const message = (error as Error).message ?? String(error);
  if (!message.toLowerCase().includes(code.toLowerCase())) {
    throw new Error(`expected error containing "${code}", got "${message}"`);
  }
}
