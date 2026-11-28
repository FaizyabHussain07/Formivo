// @vitest-environment node
/**
 * Account bootstrap: race-safe workspace creation and the onboarding starter form.
 *
 * The brief requires that a brand-new workspace gets exactly one "My First Form",
 * that retrying or racing sign-ins never duplicates workspaces or forms, and that
 * existing accounts are left untouched.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { PGlite } from "@electric-sql/pglite";

import { asServiceRole, createTestDatabase, createUser, selectAll } from "./harness";

let db: PGlite;

type BootstrapResult = {
  ok: boolean;
  workspace_id: string;
  workspace_created: boolean;
  starter_form_id: string | null;
};

async function initialize(
  userId: string,
  email: string,
  workspaceName?: string,
): Promise<BootstrapResult> {
  return asServiceRole(db, async () => {
    const result = await db.query<{ account: BootstrapResult }>(
      `select public.api_initialize_developer_account($1, $2, null, $3) as account`,
      [userId, email, workspaceName ?? null],
    );
    const account = result.rows[0]?.account;
    if (!account) throw new Error("bootstrap returned no result");
    return account;
  });
}

async function counts(userId: string) {
  return asServiceRole(db, async () => {
    const workspaces = await db.query<{ id: string; tour_completed_at: string | null }>(
      `select id, tour_completed_at from public.workspaces where owner_user_id = $1`,
      [userId],
    );
    const forms = await selectAll<{ id: string; name: string }>(
      db,
      `select f.id, f.name
         from public.forms f
         join public.workspaces w on w.id = f.workspace_id
        where w.owner_user_id = $1
        order by f.created_at`,
      [userId],
    );
    return { workspaces: workspaces.rows, forms };
  });
}

beforeAll(async () => {
  db = await createTestDatabase();
});

afterAll(async () => {
  await db?.close();
});

describe("account bootstrap", () => {
  it("creates one workspace and exactly one starter form for a new user", async () => {
    const userId = await createUser(db, "starter@example.test");
    const result = await initialize(userId, "starter@example.test");

    expect(result.ok).toBe(true);
    expect(result.workspace_created).toBe(true);
    expect(result.starter_form_id).toBeTruthy();

    const { workspaces, forms } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(workspaces[0]!.tour_completed_at).toBeNull();
    expect(forms).toHaveLength(1);
    expect(forms[0]!.name).toBe("My First Form");
    expect(forms[0]!.id).toBe(result.starter_form_id);
  });

  it("records the starter form creation in the audit log", async () => {
    const userId = await createUser(db, "audit@example.test");
    const result = await initialize(userId, "audit@example.test");

    const logs = await asServiceRole(db, () =>
      selectAll<{ action: string; metadata: { name?: string; source?: string } }>(
        db,
        `select action, metadata from public.audit_logs
          where actor_user_id = $1 and target_id = $2`,
        [userId, result.starter_form_id],
      ),
    );

    expect(logs).toHaveLength(1);
    expect(logs[0]!.action).toBe("form.created");
    expect(logs[0]!.metadata.name).toBe("My First Form");
    expect(logs[0]!.metadata.source).toBe("onboarding");
  });

  it("is idempotent: a second bootstrap adds no workspace or form", async () => {
    const userId = await createUser(db, "repeat@example.test");
    const first = await initialize(userId, "repeat@example.test");
    const second = await initialize(userId, "repeat@example.test");

    expect(second.workspace_created).toBe(false);
    expect(second.starter_form_id).toBeNull();
    expect(second.workspace_id).toBe(first.workspace_id);

    const { workspaces, forms } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(forms).toHaveLength(1);
  });

  it("stays safe when sign-ins race", async () => {
    const userId = await createUser(db, "race@example.test");
    const results = await Promise.all([
      initialize(userId, "race@example.test"),
      initialize(userId, "race@example.test"),
      initialize(userId, "race@example.test"),
    ]);

    expect(results.filter((r) => r.workspace_created)).toHaveLength(1);
    expect(new Set(results.map((r) => r.workspace_id)).size).toBe(1);
    expect(results.filter((r) => r.starter_form_id)).toHaveLength(1);

    const { workspaces, forms } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(forms).toHaveLength(1);
  });

  it("does not add a starter form to an existing workspace", async () => {
    const userId = await createUser(db, "existing@example.test");
    const workspaceId = await asServiceRole(db, async () => {
      const result = await db.query<{ id: string }>(
        `insert into public.workspaces (owner_user_id, name, slug)
         values ($1, 'Existing workspace', $2)
         returning id`,
        [userId, `existing-${userId.slice(0, 6)}`],
      );
      return result.rows[0]!.id;
    });

    const result = await initialize(userId, "existing@example.test");
    expect(result.workspace_created).toBe(false);
    expect(result.starter_form_id).toBeNull();
    expect(result.workspace_id).toBe(workspaceId);

    const { workspaces, forms } = await counts(userId);
    expect(workspaces).toHaveLength(1);
    expect(forms).toHaveLength(0);
  });

  it("does not touch an existing workspace's forms", async () => {
    const userId = await createUser(db, "hasform@example.test");
    const first = await initialize(userId, "hasform@example.test");
    await asServiceRole(db, () =>
      db.query(`insert into public.forms (workspace_id, name) values ($1, 'Mine')`, [
        first.workspace_id,
      ]),
    );

    const second = await initialize(userId, "hasform@example.test");
    expect(second.workspace_created).toBe(false);
    expect(second.starter_form_id).toBeNull();

    const { forms } = await counts(userId);
    expect(forms.map((f) => f.name)).toEqual(["My First Form", "Mine"]);
  });
});
