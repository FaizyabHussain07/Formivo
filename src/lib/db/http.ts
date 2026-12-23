import "server-only";

import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

import { DATABASE_CONNECTION_ERROR } from "./pool";

/**
 * Single statements without tenant context over Neon's HTTPS SQL endpoint.
 *
 * `pg` opens a TCP+TLS connection for every call, and that handshake costs CPU
 * time in a Worker. The public intake path makes several context-less calls per
 * submission, so on the Workers Free plan (10 ms CPU) it could hit error 1102.
 * The HTTP driver uses `fetch`, which keeps the CPU cost of these calls close
 * to zero. Only single statements are allowed here: no session, no transaction,
 * no tenant context. Use `withTenant` / `withoutContext` for anything else.
 */

const QUERY_TIMEOUT_MS = 15_000;

let cached: { url: string; query: NeonQueryFunction<false, false> } | null = null;

function client(): NeonQueryFunction<false, false> {
  const url = process.env.DATABASE_URL_POOLED;
  if (!url) {
    throw new Error("DATABASE_URL_POOLED is not set. The database is not configured.");
  }
  if (cached?.url !== url) {
    cached = { url, query: neon(url) };
  }
  return cached.query;
}

function isPostgresError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    typeof (error as { code?: unknown }).code === "string"
  );
}

export async function publicQuery<T extends object>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const query = client();
  try {
    return (await query.query(text, params as never[], {
      fetchOptions: { signal: AbortSignal.timeout(QUERY_TIMEOUT_MS) },
    })) as T[];
  } catch (error) {
    // Database errors (RLS, function errors, constraint errors) keep their
    // message so `mapDatabaseError` can translate them.
    if (isPostgresError(error)) throw error;
    console.error(
      "[formivo] database request failed",
      error instanceof Error ? error.message : "unknown error",
    );
    throw new Error(DATABASE_CONNECTION_ERROR, { cause: error });
  }
}
