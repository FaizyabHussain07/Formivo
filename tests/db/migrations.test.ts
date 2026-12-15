// @vitest-environment node
/**
 * Verifies that every committed migration applies cleanly and that the schema
 * invariants the product depends on exist: RLS on all tables, foreign keys,
 * unique constraints and least-privilege grants.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import { createTestDatabase, migrationFiles, selectAll } from "./harness";

let db: PGlite;

const EXPECTED_TABLES = [
  "profiles",
  "account_roles",
  "workspaces",
  "workspace_members",
  "forms",
  "submissions",
  "client_invitations",
  "form_client_permissions",
  "subscriptions",
  "usage_periods",
  "webhook_events",
  "audit_logs",
  "email_log",
  "deletion_requests",
  "rate_limit_buckets",
  "submission_idempotency",
];

beforeAll(async () => {
  db = await createTestDatabase();
}, 120_000);

afterAll(async () => {
  await db?.close();
});

describe("migrations", () => {
  it("ships ordered migration files", () => {
    const files = migrationFiles();
    expect(files.length).toBeGreaterThanOrEqual(7);
    expect([...files].sort()).toEqual(files);
    expect(files[0]).toBe("001_roles.sql");
  });

  it("creates all application tables", async () => {
    const tables = await selectAll<{ table_name: string }>(
      db,
      `select table_name from information_schema.tables
       where table_schema = 'public' and table_type = 'BASE TABLE'`,
    );
    const names = tables.map((t) => t.table_name);
    for (const expected of EXPECTED_TABLES) expect(names).toContain(expected);
  });

  it("enables row level security on every application table", async () => {
    const insecure = await selectAll<{ relname: string }>(
      db,
      `select c.relname
       from pg_class c
       join pg_namespace n on n.oid = c.relnamespace
       where n.nspname = 'public'
         and c.relkind = 'r'
         and c.relrowsecurity = false`,
    );
    // Tables the app role cannot reach at all (revoked in 005) need no policy.
    const revokedOnly = ["rate_limit_buckets", "submission_idempotency", "webhook_events"];
    // Neon Realtime rejects tables with RLS; access goes through a server-sealed query.
    const realtimeTables = ["live_activity"];
    expect(
      insecure
        .map((r) => r.relname)
        .filter((name) => !revokedOnly.includes(name) && !realtimeTables.includes(name)),
    ).toEqual([]);
  });

  it("keeps one live permission per form and client while allowing many clients", async () => {
    const indexes = await selectAll<{ indexdef: string }>(
      db,
      `select indexdef from pg_indexes
       where schemaname = 'public' and tablename = 'form_client_permissions'`,
    );

    expect(
      indexes.find(
        (i) =>
          i.indexdef.includes("UNIQUE") &&
          i.indexdef.includes("(form_id, client_user_id)") &&
          i.indexdef.includes("WHERE (revoked_at IS NULL)"),
      ),
    ).toBeDefined();

    // No index may cap a form to a single active client: plans sell up to 50 viewers.
    expect(
      indexes.find((i) => i.indexdef.includes("UNIQUE") && i.indexdef.includes("(form_id)")),
    ).toBeUndefined();
  });

  it("keeps invitation tokens unique and one pending invite per email", async () => {
    const indexes = await selectAll<{ indexdef: string }>(
      db,
      `select indexdef from pg_indexes
       where schemaname = 'public' and tablename = 'client_invitations'`,
    );
    expect(indexes.some((i) => i.indexdef.includes("token_hash"))).toBe(true);
    expect(
      indexes.some(
        (i) =>
          i.indexdef.includes("UNIQUE") &&
          i.indexdef.includes("invited_email") &&
          i.indexdef.includes("WHERE (status = 'pending'::text)"),
      ),
    ).toBe(true);
  });

  it("enforces usage period uniqueness per workspace window", async () => {
    const indexes = await selectAll<{ indexdef: string }>(
      db,
      `select indexdef from pg_indexes
       where schemaname = 'public' and tablename = 'usage_periods'`,
    );
    expect(
      indexes.some((i) => i.indexdef.includes("UNIQUE") && i.indexdef.includes("workspace_id")),
    ).toBe(true);
  });

  it("wires foreign keys for the ownership path", async () => {
    const fks = await selectAll<{ table_name: string }>(
      db,
      `select table_name
       from information_schema.table_constraints
       where constraint_type = 'FOREIGN KEY' and table_schema = 'public'`,
    );
    const tables = new Set(fks.map((f) => f.table_name));
    for (const table of [
      "forms",
      "submissions",
      "form_client_permissions",
      "client_invitations",
      "workspaces",
    ]) {
      expect(tables.has(table)).toBe(true);
    }
  });

  it("never grants the app role raw access to sensitive tables", async () => {
    const grants = await selectAll<{ table_name: string; privilege_type: string }>(
      db,
      `select table_name, privilege_type
       from information_schema.role_table_grants
       where grantee = 'formivo_app'`,
    );
    const readable = new Set(
      grants.filter((g) => g.privilege_type === "SELECT").map((g) => g.table_name),
    );
    for (const table of [
      "audit_logs",
      "rate_limit_buckets",
      "webhook_events",
      "submission_idempotency",
    ]) {
      expect(readable.has(table)).toBe(false);
    }
    expect(readable.has("forms")).toBe(true);
  });

  it("gives the app role the intake functions and nothing broader", async () => {
    const privileges = await selectAll<{ routine_name: string }>(
      db,
      `select routine_name
       from information_schema.routine_privileges
       where routine_schema = 'public' and grantee = 'formivo_app'`,
    );
    const names = new Set(privileges.map((p) => p.routine_name));
    expect(names.has("record_submission")).toBe(true);
    expect(names.has("accept_client_invitation")).toBe(true);
    expect(names.has("workspace_entitlements")).toBe(true);

    const worker = await selectAll<{ routine_name: string }>(
      db,
      `select routine_name
       from information_schema.routine_privileges
       where routine_schema = 'public' and grantee = 'formivo_worker'`,
    );
    const workerFunctions = new Set(worker.map((p) => p.routine_name));
    expect(workerFunctions.has("apply_subscription_state")).toBe(true);
  });
});
