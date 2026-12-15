import "server-only";

import type { Client } from "pg";

import { connectDatabase } from "./pool";

/**
 * THE ONLY WAY to read or write tenant data.
 *
 * Opens a transaction, sets `app.user_id` with `set_config(..., true)`, runs the
 * callback, and commits. The setting is transaction-scoped, so PgBouncer cannot
 * hand a connection to another request with our user id still on it.
 *
 * Never use a plain `SET` or `set_config(..., false)`: on a pooled connection the
 * value survives the release and the next request inherits it. `spike/tests/rls.mjs`
 * shows that leak on purpose.
 *
 * A request with no context sees zero rows. Policies fail closed.
 */
export async function withTenant<T>(
  userId: string,
  fn: (client: Client) => Promise<T>,
): Promise<T> {
  const client = await connectDatabase();
  try {
    await client.query("begin");
    await client.query("select set_config('app.user_id', $1, true)", [userId]);
    const result = await fn(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback").catch(() => undefined);
    throw error;
  } finally {
    await client.end().catch(() => undefined);
  }
}

/**
 * For the narrow paths that have no user: public intake, rate limits, invitation
 * lookup and acceptance, billing webhooks. Only SECURITY DEFINER functions are
 * reachable this way; the app role has no table grants that work without context.
 */
export async function withoutContext<T>(fn: (client: Client) => Promise<T>): Promise<T> {
  const client = await connectDatabase();
  try {
    return await fn(client);
  } finally {
    await client.end().catch(() => undefined);
  }
}

/** Small helper: run one statement in a tenant transaction and return rows. */
export async function tenantQuery<T extends object>(
  userId: string,
  sql: string,
  params: unknown[] = [],
): Promise<T[]> {
  return withTenant(userId, async (client) => {
    const result = await client.query<T>(sql, params as never[]);
    return result.rows;
  });
}
